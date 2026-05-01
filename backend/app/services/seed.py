"""Seed starter templates into the DB on first run."""
from sqlalchemy.orm import Session

from app.models.template import Template


def _laid_out(nodes: list[dict], col_x: dict[int, float] | None = None) -> list[dict]:
    """Assign simple grid positions to nodes by their declared 'col' index."""
    cols: dict[int, list[dict]] = {}
    for n in nodes:
        cols.setdefault(n.get("_col", 0), []).append(n)
    out: list[dict] = []
    for col, items in sorted(cols.items()):
        for i, n in enumerate(items):
            x = col * 280
            y = i * 140 - (len(items) - 1) * 70
            out.append(
                {
                    "id": n["id"],
                    "type": n["type"],
                    "label": n["label"],
                    "agent_name": n.get("agent_name"),
                    "position": {"x": x, "y": y},
                }
            )
    return out


def _insurance_campaign_template() -> dict:
    agents = [
        {
            "name": "Audience Insight Agent",
            "role": "Analyze a campaign brief and identify the target audience, pain points, motivations, objections, and messaging opportunities.",
            "system_prompt": (
                "You are an expert insurance marketing strategist. Analyze the provided "
                "campaign brief and produce practical audience insights. Be specific, "
                "commercial, and useful. Avoid generic advice."
            ),
        },
        {
            "name": "Product Positioning Agent",
            "role": "Translate product features into customer-facing benefits and identify the strongest positioning angles.",
            "system_prompt": (
                "You are a product positioning expert in the insurance industry. "
                "Convert features into customer-facing benefits, propose 3-5 positioning "
                "angles ranked by likely effectiveness, and call out positioning to avoid."
            ),
        },
        {
            "name": "Competitor Angle Agent",
            "role": "Identify likely competitor angles and how to differentiate.",
            "system_prompt": (
                "You are a competitive intelligence analyst for insurance products. "
                "Anticipate the angles competitors are using, find gaps, and recommend "
                "differentiation moves that are credible and defensible."
            ),
        },
        {
            "name": "Messaging Strategy Agent",
            "role": "Create campaign messaging pillars and recommend the strongest angle, given audience, positioning, and competitor analysis.",
            "system_prompt": (
                "You are the strategy lead. Synthesize audience insight, positioning, and "
                "competitor analysis into 3-5 messaging pillars. Recommend the single "
                "strongest angle to lead with and explain why."
            ),
        },
        {
            "name": "Email Copy Agent",
            "role": "Generate email campaign copy aligned with the messaging strategy.",
            "system_prompt": (
                "You are a senior email copywriter for financial services. Produce 3 email "
                "variants (subject + preview + body) consistent with the messaging strategy. "
                "Tone: trustworthy, clear, never fear-based."
            ),
        },
        {
            "name": "Facebook Ad Agent",
            "role": "Generate Facebook ad variants aligned with the messaging strategy.",
            "system_prompt": (
                "You are a senior performance creative writer. Produce 3 Facebook ad "
                "variants (headline + primary text + CTA), each leaning on a different "
                "messaging pillar. Keep claims accurate and compliance-safe."
            ),
        },
        {
            "name": "SMS Copy Agent",
            "role": "Generate short SMS campaign variants aligned with the messaging strategy.",
            "system_prompt": (
                "You are an SMS copywriter. Produce 3 SMS variants under 160 characters "
                "each. Be punchy, specific, and never spammy."
            ),
        },
        {
            "name": "Compliance Review Agent",
            "role": "Review all campaign material for risky, exaggerated, misleading, or non-compliant claims.",
            "system_prompt": (
                "You are a cautious marketing compliance reviewer for insurance. Flag any "
                "claim that could be misleading, exaggerated, or non-compliant. Suggest "
                "compliant rewrites and explain the reasoning."
            ),
        },
        {
            "name": "Final Campaign Pack Agent",
            "role": "Combine all outputs into one polished, structured campaign pack.",
            "system_prompt": (
                "You are the campaign editor. Combine all upstream outputs into a single "
                "polished campaign pack with: campaign name, audience summary, core "
                "insight, messaging pillars, email variants, Facebook ad variants, SMS "
                "variants, compliance notes, and recommended A/B tests."
            ),
        },
    ]

    raw_nodes = [
        {"id": "input", "type": "input", "label": "Campaign Brief", "_col": 0},
        {"id": "audience_insight", "type": "agent", "label": "Audience Insight",
         "agent_name": "Audience Insight Agent", "_col": 1},
        {"id": "product_positioning", "type": "agent", "label": "Product Positioning",
         "agent_name": "Product Positioning Agent", "_col": 1},
        {"id": "competitor_angle", "type": "agent", "label": "Competitor Angle",
         "agent_name": "Competitor Angle Agent", "_col": 1},
        {"id": "messaging_strategy", "type": "agent", "label": "Messaging Strategy",
         "agent_name": "Messaging Strategy Agent", "_col": 2},
        {"id": "email_copy", "type": "agent", "label": "Email Copy",
         "agent_name": "Email Copy Agent", "_col": 3},
        {"id": "facebook_ad", "type": "agent", "label": "Facebook Ad",
         "agent_name": "Facebook Ad Agent", "_col": 3},
        {"id": "sms_copy", "type": "agent", "label": "SMS Copy",
         "agent_name": "SMS Copy Agent", "_col": 3},
        {"id": "compliance_review", "type": "agent", "label": "Compliance Review",
         "agent_name": "Compliance Review Agent", "_col": 4},
        {"id": "final_pack", "type": "agent", "label": "Final Campaign Pack",
         "agent_name": "Final Campaign Pack Agent", "_col": 5},
        {"id": "output", "type": "output", "label": "Campaign Pack", "_col": 6},
    ]

    edges = [
        ("input", "audience_insight"),
        ("input", "product_positioning"),
        ("input", "competitor_angle"),
        ("audience_insight", "messaging_strategy"),
        ("product_positioning", "messaging_strategy"),
        ("competitor_angle", "messaging_strategy"),
        ("messaging_strategy", "email_copy"),
        ("messaging_strategy", "facebook_ad"),
        ("messaging_strategy", "sms_copy"),
        ("email_copy", "compliance_review"),
        ("facebook_ad", "compliance_review"),
        ("sms_copy", "compliance_review"),
        ("compliance_review", "final_pack"),
        ("final_pack", "output"),
    ]

    return {
        "name": "Insurance Campaign Generator",
        "description": "Generate a complete insurance marketing campaign pack from a campaign brief — audience insights, positioning, messaging, channel copy, and compliance review.",
        "category": "Marketing",
        "workflow_definition": {
            "agents": agents,
            "nodes": _laid_out(raw_nodes),
            "edges": [{"source_node_id": s, "target_node_id": t} for s, t in edges],
        },
    }


def _blog_pipeline_template() -> dict:
    agents = [
        {
            "name": "Topic Research Agent",
            "role": "Research a topic and produce a structured outline with key points, supporting facts, and angles.",
            "system_prompt": "You are a careful researcher. Produce a structured outline with key points, supporting facts, and angles. Be concrete and avoid filler.",
        },
        {
            "name": "Draft Writer Agent",
            "role": "Write a long-form blog draft from the research outline.",
            "system_prompt": "You are a thoughtful long-form writer. Use the outline to write a clear, engaging draft with strong structure and voice.",
        },
        {
            "name": "Critic Agent",
            "role": "Review the draft and provide actionable, specific edits.",
            "system_prompt": "You are a critical editor. Identify weak claims, vague sections, structural issues, and suggest specific, actionable edits.",
        },
        {
            "name": "Final Editor Agent",
            "role": "Apply the critic's edits and produce the final post.",
            "system_prompt": "You are a senior editor. Apply the critic's edits to the draft and produce a final, polished post.",
        },
    ]
    raw_nodes = [
        {"id": "input", "type": "input", "label": "Topic Brief", "_col": 0},
        {"id": "research", "type": "agent", "label": "Research", "agent_name": "Topic Research Agent", "_col": 1},
        {"id": "draft", "type": "agent", "label": "Draft", "agent_name": "Draft Writer Agent", "_col": 2},
        {"id": "critic", "type": "agent", "label": "Critic", "agent_name": "Critic Agent", "_col": 3},
        {"id": "final", "type": "agent", "label": "Final Edit", "agent_name": "Final Editor Agent", "_col": 4},
        {"id": "output", "type": "output", "label": "Final Post", "_col": 5},
    ]
    edges = [
        ("input", "research"),
        ("research", "draft"),
        ("draft", "critic"),
        ("critic", "final"),
        ("final", "output"),
    ]
    return {
        "name": "Blog Post Research Pipeline",
        "description": "Research a topic, draft a post, critique it, and produce a final polished version.",
        "category": "Content",
        "workflow_definition": {
            "agents": agents,
            "nodes": _laid_out(raw_nodes),
            "edges": [{"source_node_id": s, "target_node_id": t} for s, t in edges],
        },
    }


def _summarizer_critic_template() -> dict:
    agents = [
        {
            "name": "Summarizer Agent",
            "role": "Produce a faithful summary of the document, capturing main claims, evidence, and structure.",
            "system_prompt": "You are a careful summarizer. Capture main claims, supporting evidence, and structure. Do not invent facts.",
        },
        {
            "name": "Critic Agent",
            "role": "Critique the summary for accuracy, omissions, and bias.",
            "system_prompt": "You are an analytical critic. Identify factual errors, important omissions, and biased framing in the summary.",
        },
        {
            "name": "Reviser Agent",
            "role": "Produce an improved summary using the critique.",
            "system_prompt": "You are an editor. Apply the critique to produce a clearly better summary.",
        },
    ]
    raw_nodes = [
        {"id": "input", "type": "input", "label": "Document", "_col": 0},
        {"id": "summarize", "type": "agent", "label": "Summarize", "agent_name": "Summarizer Agent", "_col": 1},
        {"id": "critic", "type": "agent", "label": "Critic", "agent_name": "Critic Agent", "_col": 2},
        {"id": "revise", "type": "agent", "label": "Revise", "agent_name": "Reviser Agent", "_col": 3},
        {"id": "output", "type": "output", "label": "Final Summary", "_col": 4},
    ]
    edges = [
        ("input", "summarize"),
        ("summarize", "critic"),
        ("critic", "revise"),
        ("summarize", "revise"),
        ("revise", "output"),
    ]
    return {
        "name": "Document Summarizer + Critic",
        "description": "Summarize a document, critique the summary, and produce a final improved version.",
        "category": "Productivity",
        "workflow_definition": {
            "agents": agents,
            "nodes": _laid_out(raw_nodes),
            "edges": [{"source_node_id": s, "target_node_id": t} for s, t in edges],
        },
    }


def seed_templates(db: Session) -> None:
    desired = [
        _insurance_campaign_template(),
        _blog_pipeline_template(),
        _summarizer_critic_template(),
    ]
    existing = {t.name for t in db.query(Template).all()}
    added = False
    for spec in desired:
        if spec["name"] in existing:
            continue
        db.add(
            Template(
                name=spec["name"],
                description=spec["description"],
                category=spec["category"],
                workflow_definition=spec["workflow_definition"],
            )
        )
        added = True
    if added:
        db.commit()
