"""Lightweight obfuscation for API keys at rest.

This is NOT real encryption. The app is local-first single-user; this only
prevents casual disclosure if someone glances at the SQLite file.
"""
import base64
import hashlib

from app.config import settings


def _stream(length: int) -> bytes:
    seed = hashlib.sha256(settings.obfuscation_key.encode()).digest()
    out = bytearray()
    counter = 0
    while len(out) < length:
        out.extend(hashlib.sha256(seed + counter.to_bytes(4, "big")).digest())
        counter += 1
    return bytes(out[:length])


def obfuscate(value: str) -> str:
    raw = value.encode("utf-8")
    pad = _stream(len(raw))
    xored = bytes(a ^ b for a, b in zip(raw, pad))
    return "v1:" + base64.urlsafe_b64encode(xored).decode("ascii")


def deobfuscate(value: str) -> str:
    if not value.startswith("v1:"):
        return value
    payload = base64.urlsafe_b64decode(value[3:].encode("ascii"))
    pad = _stream(len(payload))
    return bytes(a ^ b for a, b in zip(payload, pad)).decode("utf-8")
