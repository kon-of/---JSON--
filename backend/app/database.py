"""База данных SQLite для ответов пользователей.

Файл базы лежит в backend/data/forms.db (папка в .gitignore, в Git не попадает).
Путь можно поменять переменной окружения FORMS_DB_PATH (удобно для тестов).
"""
import json
import os
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional

DB_PATH = Path(
    os.environ.get(
        "FORMS_DB_PATH",
        Path(__file__).resolve().parents[1] / "data" / "forms.db",
    )
)

EXPECTED_COLUMNS = {"submission_id", "schema_id", "answers_json", "created_at"}


def _connect() -> sqlite3.Connection:
    """Открывает базу. Папку создаёт сама, если её нет."""
    path = Path(DB_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Создаёт таблицу. Если она старая (другие колонки), пересоздаёт её."""
    with _connect() as conn:
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(submissions)")}
        if columns and columns != EXPECTED_COLUMNS:
            conn.execute("DROP TABLE submissions")  # учебная база, старые данные не нужны
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS submissions (
                submission_id TEXT PRIMARY KEY,
                schema_id     TEXT NOT NULL,
                answers_json  TEXT NOT NULL,
                created_at    TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_submissions_schema ON submissions (schema_id)"
        )


def _row_to_dict(row: sqlite3.Row) -> dict:
    return {
        "submission_id": row["submission_id"],
        "schema_id": row["schema_id"],
        "answers": json.loads(row["answers_json"]),
        "created_at": row["created_at"],
    }


def save_submission_to_db(schema_id: str, answers: dict) -> dict:
    """Сохраняет ответы пользователя и возвращает запись с уникальным кодом заявки."""
    init_db()
    submission_id = uuid.uuid4().hex[:8].upper()
    created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    answers_json = json.dumps(answers, ensure_ascii=False)
    with _connect() as conn:
        conn.execute(
            "INSERT INTO submissions (submission_id, schema_id, answers_json, created_at) "
            "VALUES (?, ?, ?, ?)",
            (submission_id, schema_id, answers_json, created_at),
        )
    return {
        "submission_id": submission_id,
        "schema_id": schema_id,
        "answers": answers,
        "created_at": created_at,
    }


def get_submission_from_db(submission_id: str) -> Optional[dict]:
    """Находит сохранённые ответы по коду заявки. Если нет, возвращает None."""
    init_db()
    with _connect() as conn:
        row = conn.execute(
            "SELECT submission_id, schema_id, answers_json, created_at "
            "FROM submissions WHERE submission_id = ?",
            (str(submission_id).upper(),),
        ).fetchone()
    return _row_to_dict(row) if row else None


def get_all_submissions_by_schema(schema_id: str) -> list:
    """Все ответы по одной форме, новые сверху."""
    init_db()
    with _connect() as conn:
        rows = conn.execute(
            "SELECT submission_id, schema_id, answers_json, created_at "
            "FROM submissions WHERE schema_id = ? ORDER BY created_at DESC, rowid DESC",
            (schema_id,),
        ).fetchall()
    return [_row_to_dict(row) for row in rows]


# Запасное имя: в старых тестах функция называлась с опечаткой.
get_submissions_form_db = get_submission_from_db
