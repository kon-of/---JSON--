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

#2 эндпоинт для получения схемы фронтендом 
@app.get("/api/schemas/{schema_id}")
def get_schema(schema_id: str):
    file_path = SCHEMAS_DIR / f"{schema_id}.json"

    #если файл с таким айди нет, то ошибка 404
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Схема не найдена")
    return json.loads(file_path.read_text(encoding="utf-8"))

#3 эндпоинт для сохранения заполнения пользователем ответов
@app.post("/api/schemas/{schema_id}/submit")
def submit_form(schema_id: str, answers: dict):
    if not (SCHEMAS_DIR / f"{schema_id}.json").exists():
        raise HTTPException(status_code=404, detail="Схема не найдена")

    submission_id = str(uuid.uuid4())[:8]
    payload = {"schema_id": schema_id, "answers": answers}
    file_path = SUBMISSIONS_DIR /  f"{schema_id}.json"

    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return{"submission_id": submission_id, "data": payload}

#4 эндпоинт для повторного открытия ранее заполненной формы
@app.get("/api/sibmission/{submission_id}")
def get_submission(submission_id: str):
    file_path = SUBMISSIONS_DIR / f"{submission_id}.json"

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Ответы не найдены")
    return json.loads(file_path.read_text(encoding="utf-8"))