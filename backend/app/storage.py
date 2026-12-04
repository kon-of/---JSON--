"""Хранение схем и ответов в JSON-файлах на диске."""
import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

# папка data/ рядом с app/, независимо от того, откуда запущен сервер
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
SCHEMAS_DIR = DATA_DIR / "schemas"
SUBMISSIONS_DIR = DATA_DIR / "submissions"

SCHEMAS_DIR.mkdir(parents=True, exist_ok=True)
SUBMISSIONS_DIR.mkdir(parents=True, exist_ok=True)


def new_id() -> str:
    return uuid.uuid4().hex[:8]


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _safe(path_id: str) -> bool:
    # защита от путей вида ../../etc
    return re.fullmatch(r"[A-Za-z0-9_-]{1,64}", path_id) is not None


def _read(path: Path) -> Optional[dict]:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _write(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def schema_path(schema_id: str) -> Optional[Path]:
    return SCHEMAS_DIR / f"{schema_id}.json" if _safe(schema_id) else None


def load_schema(schema_id: str) -> Optional[dict]:
    p = schema_path(schema_id)
    return _read(p) if p else None


def save_schema(schema_id: str, data: dict) -> None:
    _write(SCHEMAS_DIR / f"{schema_id}.json", data)


def list_schemas() -> list:
    items = []
    for p in sorted(SCHEMAS_DIR.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
        try:
            data = _read(p)
        except json.JSONDecodeError:
            continue
        if not isinstance(data, dict):
            continue
        items.append({
            "id": p.stem,
            "title": data.get("title", p.stem),
            "fields": len(data.get("fields", [])),
            "updatedAt": data.get("updatedAt"),
            "submissions": sum(1 for _ in submissions_for(p.stem)),
        })
    return items


def save_submission(schema_id: str, answers: dict) -> dict:
    submission_id = new_id()
    payload = {"id": submission_id, "schema_id": schema_id, "createdAt": now(), "answers": answers}
    _write(SUBMISSIONS_DIR / f"{submission_id}.json", payload)
    return payload


def load_submission(submission_id: str) -> Optional[dict]:
    if not _safe(submission_id):
        return None
    return _read(SUBMISSIONS_DIR / f"{submission_id}.json")


def submissions_for(schema_id: str):
    for p in SUBMISSIONS_DIR.glob("*.json"):
        try:
            data = _read(p)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict) and data.get("schema_id") == schema_id:
            yield data
