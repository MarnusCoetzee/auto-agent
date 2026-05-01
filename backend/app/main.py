from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import agents as agents_api
from app.api import providers as providers_api
from app.api import runs as runs_api
from app.api import templates as templates_api
from app.api import workflows as workflows_api
from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import (  # noqa: F401  -- ensure tables registered
    Agent,
    Provider,
    Template,
    Workflow,
    WorkflowEdge,
    WorkflowNode,
    WorkflowRun,
    WorkflowRunStep,
)
from app.services.seed import seed_templates


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_templates(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Auto Agent", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(providers_api.router)
app.include_router(agents_api.router)
app.include_router(workflows_api.router)
app.include_router(runs_api.router)
app.include_router(templates_api.router)
