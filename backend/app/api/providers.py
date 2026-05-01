from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.provider import Provider
from app.schemas.provider import (
    ProviderCreate,
    ProviderOut,
    ProviderTestRequest,
    ProviderTestResponse,
    ProviderUpdate,
)
from app.services.providers import (
    ModelGenerateInput,
    ModelMessage,
    build_provider_from_record,
)
from app.services.secrets import obfuscate

router = APIRouter(prefix="/providers", tags=["providers"])


def _to_out(record: Provider) -> ProviderOut:
    return ProviderOut(
        id=record.id,
        name=record.name,
        type=record.type,
        base_url=record.base_url,
        default_model=record.default_model,
        has_api_key=bool(record.api_key_obfuscated),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


@router.get("", response_model=list[ProviderOut])
def list_providers(db: Session = Depends(get_db)) -> list[ProviderOut]:
    return [_to_out(p) for p in db.query(Provider).order_by(Provider.created_at).all()]


@router.post("", response_model=ProviderOut, status_code=201)
def create_provider(payload: ProviderCreate, db: Session = Depends(get_db)) -> ProviderOut:
    record = Provider(
        name=payload.name,
        type=payload.type,
        base_url=payload.base_url,
        default_model=payload.default_model,
        api_key_obfuscated=obfuscate(payload.api_key) if payload.api_key else None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.get("/{provider_id}", response_model=ProviderOut)
def get_provider(provider_id: str, db: Session = Depends(get_db)) -> ProviderOut:
    record = db.get(Provider, provider_id)
    if not record:
        raise HTTPException(404, "Provider not found")
    return _to_out(record)


@router.patch("/{provider_id}", response_model=ProviderOut)
def update_provider(
    provider_id: str, payload: ProviderUpdate, db: Session = Depends(get_db)
) -> ProviderOut:
    record = db.get(Provider, provider_id)
    if not record:
        raise HTTPException(404, "Provider not found")
    data = payload.model_dump(exclude_unset=True)
    if "api_key" in data:
        api_key = data.pop("api_key")
        record.api_key_obfuscated = obfuscate(api_key) if api_key else None
    for k, v in data.items():
        setattr(record, k, v)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.delete("/{provider_id}", status_code=204)
def delete_provider(provider_id: str, db: Session = Depends(get_db)) -> None:
    record = db.get(Provider, provider_id)
    if not record:
        raise HTTPException(404, "Provider not found")
    db.delete(record)
    db.commit()


@router.post("/{provider_id}/test", response_model=ProviderTestResponse)
def test_provider(
    provider_id: str, payload: ProviderTestRequest, db: Session = Depends(get_db)
) -> ProviderTestResponse:
    record = db.get(Provider, provider_id)
    if not record:
        raise HTTPException(404, "Provider not found")
    model = payload.model or record.default_model
    if not model:
        return ProviderTestResponse(
            ok=False, message="No model specified and no default model set."
        )
    try:
        provider = build_provider_from_record(record)
        result = provider.generate(
            ModelGenerateInput(
                model=model,
                messages=[
                    ModelMessage(role="user", content="Reply with the single word: pong"),
                ],
                temperature=0,
            )
        )
        return ProviderTestResponse(
            ok=True, message=f"OK: {result.content.strip()[:60]}", model=model
        )
    except Exception as exc:  # noqa: BLE001
        return ProviderTestResponse(ok=False, message=f"{type(exc).__name__}: {exc}", model=model)
