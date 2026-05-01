# Auto Agent

Auto Agent is a local-first workflow builder for LLM agent systems. It gives you a visual canvas for designing multi-step agent pipelines, connecting agents in sequence or in parallel, running those workflows against an input, and inspecting each model call afterwards.

The project is intended for experimenting with agentic workflows without tying the application to one model vendor. Any provider that exposes an OpenAI-compatible chat completions API can be used, including OpenAI, OpenRouter, DeepSeek, MiniMax, and local Ollama.

## Features

- Visual workflow editor built with React Flow.
- Agent library with reusable prompts, roles, output schemas, and model settings.
- Provider management for OpenAI-compatible model endpoints.
- Workflow execution engine with graph validation, topological ordering, parallel branch execution, and merge/output handling.
- Run history with per-step inputs, prompts, outputs, raw model responses, duration, token usage, and errors.
- AI workflow architect that can generate a proposed workflow from an input description and desired output.
- Seeded templates for common workflows:
  - Insurance Campaign Generator
  - Blog Post Research Pipeline
  - Document Summarizer + Critic
- Local SQLite persistence with no external database required.

## Tech Stack

| Area | Technology |
| --- | --- |
| Backend | Python 3.12, FastAPI, SQLAlchemy, SQLite |
| Frontend | React 18, TypeScript, Vite, React Router, React Query |
| Workflow canvas | React Flow (`@xyflow/react`) |
| Styling | Tailwind CSS, local UI components |
| Model API | OpenAI Python SDK against OpenAI-compatible `/v1/chat/completions` endpoints |
| Dev runtime | Docker Compose or local Python/Node tooling |

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/                 # FastAPI route modules
│   │   ├── models/              # SQLAlchemy ORM models
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── execution/       # Workflow graph validation and execution
│   │   │   ├── providers/       # Model provider abstraction
│   │   │   ├── architect.py     # AI workflow generator
│   │   │   ├── secrets.py       # Local API-key obfuscation
│   │   │   └── seed.py          # Starter template seeding
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/          # Layout, UI, and workflow components
│   │   ├── lib/                 # API client and helpers
│   │   ├── pages/               # Route-level application screens
│   │   ├── types/               # Shared frontend API types
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml
└── README.md
```

## Quick Start

The fastest way to run the full application is Docker Compose:

```bash
docker compose up --build
```

This starts:

- Backend API: `http://localhost:8000`
- Frontend app: `http://localhost:5173`
- FastAPI health check: `http://localhost:8000/health`
- FastAPI docs: `http://localhost:8000/docs`

The frontend sends API calls to `/api`; Vite proxies those calls to the backend. In Docker, the proxy target is `http://backend:8000`.

## Local Development

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On startup, the backend creates the SQLite database automatically and seeds starter workflow templates. The default database path is:

```text
backend/app.db
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Configuration

Backend configuration is read from `backend/.env`. Copy the example file if you want to override defaults:

```bash
cp backend/.env.example backend/.env
```

Available settings:

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///backend/app.db` | SQLAlchemy database URL. |
| `OBFUSCATION_KEY` | `auto-agent-local-dev-key` | Key used to obfuscate stored API keys. This is not strong encryption. |
| `CORS_ORIGINS` | `["http://localhost:5173", "http://127.0.0.1:5173"]` | Allowed frontend origins. |
| `ARCHITECT_PROVIDER_ID` | unset | Optional provider ID used by the workflow architect. |
| `ARCHITECT_MODEL` | unset | Optional default model used by the workflow architect. |

Provider credentials are configured in the UI under Providers. API keys are stored locally in SQLite and obfuscated at rest. Treat this as a single-user local development tool, not as a secure secrets vault.

## Provider Setup

Create a provider from the Providers page, then assign that provider and model to your agents.

Common base URLs:

| Provider | Base URL |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |
| Ollama | `http://localhost:11434/v1` |

For Ollama, make sure the model is available locally before running a workflow:

```bash
ollama pull llama3.1
ollama serve
```

Then create an Ollama provider with base URL `http://localhost:11434/v1` and use the local model name on agents.

## How Workflows Run

Each workflow is a directed acyclic graph with:

- exactly one input node
- one or more agent nodes
- optional merge nodes
- exactly one output node

Before execution, the backend validates the graph for missing input/output nodes, cycles, unreachable nodes, and agent nodes without assigned agents.

Execution runs by topological levels. Independent agent nodes in the same level run concurrently, while non-agent nodes pass or merge data synchronously. Each run persists a step record with the prompt, input, output, raw model response, token usage, status, timing, and errors.

If an agent has an output schema configured, the backend attempts to parse the model response as JSON. Otherwise, the raw text response is used as the node output.

## API Overview

The backend exposes REST endpoints for the main application resources:

| Resource | Endpoints |
| --- | --- |
| Health | `GET /health` |
| Providers | `GET/POST /providers`, `GET/PATCH/DELETE /providers/{id}`, `POST /providers/{id}/test` |
| Agents | `GET/POST /agents`, `GET/PATCH/DELETE /agents/{id}`, `POST /agents/{id}/test` |
| Workflows | `GET/POST /workflows`, `GET/PATCH/DELETE /workflows/{id}`, `POST /workflows/{id}/run` |
| Architect | `POST /workflows/generate` |
| Runs | `GET /runs`, `GET /runs/{id}` |
| Templates | `GET /templates`, `GET /templates/{id}`, `POST /templates/{id}/create-workflow` |

Interactive API documentation is available at `http://localhost:8000/docs` when the backend is running.

## Testing

Backend tests use an isolated SQLite database and a fake model provider, so they do not call external model APIs.

```bash
cd backend
source .venv/bin/activate
pip install pytest
python -m pytest tests/ -v
```

Frontend type checking:

```bash
cd frontend
npm run typecheck
```

Frontend production build:

```bash
cd frontend
npm run build
```

## Docker Notes

- Backend source is bind-mounted into the container and runs with FastAPI reload enabled.
- Frontend source is bind-mounted into the container and runs with Vite hot reload enabled.
- Docker Compose enables polling-based file watching for reliable reloads on macOS.
- SQLite data persists in `backend/app.db` because the backend directory is bind-mounted.
- The frontend container keeps `node_modules` inside an anonymous container volume.

## Common Workflow

1. Start the app with Docker Compose or local dev commands.
2. Add a provider on the Providers page.
3. Create agents manually or instantiate a seeded template.
4. Build or edit the workflow on the canvas.
5. Run the workflow with an input payload.
6. Inspect the run detail page to review each step, prompt, output, model response, timing, and errors.

## Limitations

- Authentication and multi-user access control are not implemented.
- API key storage is local obfuscation, not production-grade encryption.
- SQLite is the default persistence layer and is best suited for local development.
- Workflow execution is synchronous from the API request perspective; long workflows may keep the request open.
- Model behavior depends on the configured provider and model support for OpenAI-compatible chat completions.
