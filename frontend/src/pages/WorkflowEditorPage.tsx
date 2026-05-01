import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import { ArrowLeft, Play, Save } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { NODE_TYPES, type CanvasNodeData } from "@/components/workflow/CanvasNode";
import { NodePalette } from "@/components/workflow/NodePalette";
import { NodeConfigPanel } from "@/components/workflow/NodeConfigPanel";
import type { NodeType, RunDetail, RunStep, WorkflowDetail } from "@/types/api";
import { prettyJson } from "@/lib/utils";

let _idCounter = 0;
const newKey = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${(_idCounter++).toString(36)}`;

interface AgentMap {
  [nodeKey: string]: string | null;
}

export function WorkflowEditorPage() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}

function Editor() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();

  const wfQ = useQuery({
    queryKey: ["workflow", id],
    queryFn: () => api.getWorkflow(id!),
    enabled: !!id,
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nodes, setNodes] = useState<Node<CanvasNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [agentByKey, setAgentByKey] = useState<AgentMap>({});
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunDetail | null>(null);

  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);

  // Hydrate from server
  useEffect(() => {
    if (!wfQ.data) return;
    const wf = wfQ.data;
    setName(wf.name);
    setDescription(wf.description || "");
    setNodes(wf.nodes.map(toReactFlowNode));
    setEdges(
      wf.edges.map((e, i) => ({
        id: e.id || `e_${i}`,
        source: e.sourceNodeKey,
        target: e.targetNodeKey,
        type: "default",
      })),
    );
    const map: AgentMap = {};
    wf.nodes.forEach((n) => {
      map[n.nodeKey] = n.agentId || null;
    });
    setAgentByKey(map);
  }, [wfQ.data]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds) as Node<CanvasNodeData>[]),
    [],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    [],
  );
  const onConnect = useCallback(
    (conn: Connection) =>
      setEdges((eds) => {
        if (!conn.source || !conn.target || conn.source === conn.target) return eds;
        const exists = eds.some((e) => e.source === conn.source && e.target === conn.target);
        if (exists) return eds;
        return addEdge({ ...conn, id: newKey("edge") }, eds);
      }),
    [],
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData("application/x-node-type") as NodeType | "";
      if (!type) return;
      if (!rfInstance || !reactFlowWrapper.current) return;
      const bounds = reactFlowWrapper.current.getBoundingClientRect();
      const position = rfInstance.screenToFlowPosition({
        x: e.clientX - bounds.left,
        y: e.clientY - bounds.top,
      });
      // Enforce single input/output
      if (type === "input" && nodes.some((n) => (n.data as CanvasNodeData).type === "input")) {
        toast("Workflow already has an input node", "error");
        return;
      }
      if (type === "output" && nodes.some((n) => (n.data as CanvasNodeData).type === "output")) {
        toast("Workflow already has an output node", "error");
        return;
      }
      const key = newKey(type);
      const labelMap: Record<NodeType, string> = {
        input: "Input",
        agent: "Agent",
        merge: "Merge",
        router: "Router",
        validator: "Validator",
        output: "Output",
      };
      const node: Node<CanvasNodeData> = {
        id: key,
        type: "canvas",
        position,
        data: { type, label: labelMap[type] },
      };
      setNodes((nds) => [...nds, node]);
      setAgentByKey((m) => ({ ...m, [key]: null }));
      setSelectedKey(key);
    },
    [rfInstance, nodes],
  );

  const selectedNode = nodes.find((n) => n.id === selectedKey) || null;

  const updateSelected = useCallback(
    (patch: Partial<CanvasNodeData> & { agentId?: string | null }) => {
      if (!selectedKey) return;
      const { agentId, ...rest } = patch;
      if (agentId !== undefined) {
        setAgentByKey((m) => ({ ...m, [selectedKey]: agentId }));
      }
      setNodes((nds) =>
        nds.map((n) =>
          n.id === selectedKey ? { ...n, data: { ...n.data, ...rest } } : n,
        ),
      );
    },
    [selectedKey],
  );

  const deleteSelected = useCallback(() => {
    if (!selectedKey) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedKey));
    setEdges((eds) => eds.filter((e) => e.source !== selectedKey && e.target !== selectedKey));
    setAgentByKey((m) => {
      const { [selectedKey]: _drop, ...rest } = m;
      return rest;
    });
    setSelectedKey(null);
  }, [selectedKey]);

  // Annotate nodes with missing-agent warning so the canvas can show it.
  const annotatedNodes = useMemo(
    () =>
      nodes.map((n) => {
        const data = n.data as CanvasNodeData;
        const isAgent = data.type === "agent";
        const isMissingAgent = isAgent && !agentByKey[n.id];
        if (data.isMissingAgent === isMissingAgent) return n;
        return { ...n, data: { ...data, isMissingAgent } };
      }),
    [nodes, agentByKey],
  );

  const save = async () => {
    if (!id) return;
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        nodes: nodes.map((n) => toApiNode(n, agentByKey)),
        edges: edges.map((e) => ({ sourceNodeKey: e.source, targetNodeKey: e.target })),
      };
      await api.updateWorkflow(id, payload);
      qc.invalidateQueries({ queryKey: ["workflow", id] });
      qc.invalidateQueries({ queryKey: ["workflows"] });
      toast("Workflow saved", "success");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const runWorkflow = async (input: unknown) => {
    if (!id) return;
    setRunning(true);
    setRunResult(null);
    // Mark running visually
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, status: "pending" as const, durationMs: null, hasError: false },
      })),
    );
    try {
      const result = await api.runWorkflow(id, input);
      setRunResult(result);
      qc.invalidateQueries({ queryKey: ["runs"] });
      annotateNodesFromRun(setNodes, result.steps);
      if (result.status === "completed") {
        toast("Run completed", "success");
      } else {
        toast(`Run ${result.status}`, "error");
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title={
          <input
            className="bg-transparent border-none outline-none text-lg font-semibold w-96"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Untitled workflow"
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <button onClick={() => nav("/workflows")} className="btn-ghost">
              <ArrowLeft size={14} />
              Back
            </button>
            <button onClick={save} disabled={saving} className="btn-secondary">
              <Save size={14} />
              {saving ? "Saving..." : "Save"}
            </button>
            <button onClick={() => setRunOpen(true)} className="btn-primary">
              <Play size={14} />
              Run
            </button>
          </div>
        }
      />
      <div className="flex-1 flex overflow-hidden">
        <aside className="w-56 shrink-0 border-r border-border bg-bg-panel p-3 overflow-auto">
          <NodePalette />
          <div className="mt-6">
            <div className="text-[10px] uppercase tracking-wider text-fg-dim mb-2">Description</div>
            <textarea
              className="textarea text-sm"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this workflow do?"
            />
          </div>
        </aside>

        <div ref={reactFlowWrapper} className="flex-1 relative" onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={annotatedNodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setRfInstance}
            onNodeClick={(_, node) => setSelectedKey(node.id)}
            onPaneClick={() => setSelectedKey(null)}
            fitView
            fitViewOptions={{ padding: 0.3 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={16} color="#1d2329" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              maskColor="rgba(11, 13, 16, 0.7)"
              nodeColor="#171b22"
              style={{ background: "#0b0d10", border: "1px solid #232830" }}
            />
          </ReactFlow>
        </div>

        <aside className="w-80 shrink-0 border-l border-border bg-bg-panel overflow-auto flex flex-col">
          <div className="border-b border-border px-4 py-2 text-xs uppercase tracking-wider text-fg-muted">
            Node Config
          </div>
          <NodeConfigPanel
            node={selectedNode}
            onChange={updateSelected}
            onDelete={deleteSelected}
            agentIdByNodeKey={agentByKey}
            nodeKey={selectedKey || ""}
          />
          {runResult && (
            <div className="border-t border-border">
              <div className="px-4 py-2 text-xs uppercase tracking-wider text-fg-muted flex items-center justify-between">
                <span>Last Run</span>
                <a href={`/runs/${runResult.id}`} className="text-accent text-[10px] normal-case">
                  Open run inspector →
                </a>
              </div>
              <div className="p-4 space-y-2">
                <div className="text-sm">
                  Status: <span className="font-mono">{runResult.status}</span>
                </div>
                {runResult.error && (
                  <pre className="text-xs text-danger whitespace-pre-wrap">{runResult.error}</pre>
                )}
                {runResult.finalOutput !== undefined && runResult.finalOutput !== null && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-fg-dim mb-1">Final output</div>
                    <pre className="text-xs font-mono bg-bg p-2 rounded border border-border max-h-72 overflow-auto whitespace-pre-wrap">
                      {prettyJson(runResult.finalOutput)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      <RunModal
        open={runOpen}
        running={running}
        onClose={() => !running && setRunOpen(false)}
        onSubmit={async (input) => {
          await runWorkflow(input);
          setRunOpen(false);
        }}
      />
    </div>
  );
}

function toReactFlowNode(n: WorkflowDetail["nodes"][number]): Node<CanvasNodeData> {
  return {
    id: n.nodeKey,
    type: "canvas",
    position: { x: n.position?.x ?? 0, y: n.position?.y ?? 0 },
    data: {
      type: n.type,
      label: n.label,
      agentName: undefined,
    },
  };
}

function toApiNode(n: Node<CanvasNodeData>, agentByKey: AgentMap) {
  return {
    nodeKey: n.id,
    type: (n.data as CanvasNodeData).type,
    label: (n.data as CanvasNodeData).label,
    agentId: agentByKey[n.id] || null,
    config: null,
    position: { x: n.position.x, y: n.position.y },
  };
}

function annotateNodesFromRun(
  setNodes: React.Dispatch<React.SetStateAction<Node<CanvasNodeData>[]>>,
  steps: RunStep[],
) {
  const byKey = new Map<string, RunStep>();
  for (const s of steps) byKey.set(s.nodeKey, s);
  setNodes((nds) =>
    nds.map((n) => {
      const s = byKey.get(n.id);
      if (!s) return n;
      return {
        ...n,
        data: {
          ...n.data,
          status: s.status,
          durationMs: s.durationMs ?? null,
          hasError: !!s.error,
        },
      };
    }),
  );
}

function RunModal({
  open,
  running,
  onClose,
  onSubmit,
}: {
  open: boolean;
  running: boolean;
  onClose: () => void;
  onSubmit: (input: unknown) => void;
}) {
  const [text, setText] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="Run Workflow" width="max-w-3xl">
      <div className="space-y-3">
        <div>
          <label className="label">Input (text or JSON)</label>
          <textarea
            className="textarea min-h-[180px]"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your campaign brief, document, or JSON payload..."
            disabled={running}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} disabled={running} className="btn-ghost">Cancel</button>
          <button
            onClick={() => {
              let input: unknown = text;
              try { input = JSON.parse(text); } catch { /* keep as string */ }
              onSubmit(input);
            }}
            disabled={running || !text.trim()}
            className="btn-primary"
          >
            <Play size={14} />
            {running ? "Running..." : "Run"}
          </button>
        </div>
        {running && (
          <p className="text-xs text-fg-dim">
            The run is synchronous. Larger workflows may take a minute or two.
          </p>
        )}
      </div>
    </Modal>
  );
}
