import sqlite3
import json
import uuid
from datetime import datetime 
from pathlib import Path

#Путь к файлу базы данных SQLite
DB_PATH = Path("data/forms.db")
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

def init_db():
    """Создаёт таблицу для хранения ответов в SQLite при запуске сервера"""
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS submissions (
                submission_id TEXT PRIMARY KEY,
                schema_id TEXT NOT NULL,
                answers_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

def save_submission_to_db(schema_id: str, answers: dict) -> dict:
    """Сохраняет ответы пользователя в SQLite и возвращает уникальный код заявки"""
    submission_id = str(uuid.uuid4())[:8].upper()
    created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    answers_str = json.dumps(answers, ensure_ascii=False)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT INTO submissions (submission_id, schema_id, answers_json, created_at) VALUES (?, ?, ?, ?)",
        )
    return {
        "submission_id": submission_id,
        "schema_id": schema_id,
        "answers_json": answers,
        "created_at": created_at
    }

def get_submission_from_db(submission_id: str) -> dict | None:
    """Находит сохранённые ответы в базе данных по уникальному коду заявки"""
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            "SELECT submission_id, schema_id, answers_json, created_at FROM submissions WHERE submission_id = ?",
            (submission_id.upper(),)
        )
        row = cursor.fetchone()
        if not row:
            return None
        return {
            "submission_id": row[0],
            "schema_id": row[1],
            "answers": json.loads(row[2]),
            "created_at": row[3]
        }

def get_all_submissions_by_schema(schema_id: str) -> list[dict]:
    """Возвращает список всех сохранённых ответов по конкретной форме"""
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
             "SELECT submission_id, schema_id, answers_json, created_at FROM submissions WHERE submission_id = ? ORDER BY created_at DESC",
             (schema_id,)
        )
        rows = cursor.fetchall()
        return [
            {
               "submission_id": r[0],
                "answers": json.loads(r[1]),
                "created_at": r[2]
            }
            for r in rows
        ]

        