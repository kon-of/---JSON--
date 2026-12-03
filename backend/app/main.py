import json
import uuid
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.models import FormSchema

#создание экземпляра веб-приложения фастапи
app = FastAPI(title="Form Visualizer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

#пути к папкам, где будут храниться JSON-файлы схем и ответов
SCHEMAS_DIR = Path("data/schemas")
SUBMISSIONS_DIR = Path("data/sumbissions")

#автоматическое создание папок на диске
SCHEMAS_DIR.mkdir(parents=True, exist_ok=True)
SUBMISSIONS_DIR.mkdir(parents=True, exist_ok=True)

#эндпоинт для загрузки и проверки схем
@app.post("api/schemas")
def create_schema(schema: FormSchema):
    #уже проверенный json-схемы, но если есть ошибка вернётся код 422.
    #генерация id из 8 символов
    schema_id = str(uuid.uuid4())[:8]
    file_path = SCHEMAS_DIR / f"{schema_id}.json"

    with open(file_path, "w", encoding="utf-8") as f:
        f.write(schema.model_dump_json(indent=2))

    return {"schema_id": schema_id, "message": "Схема успешно сохранена"}