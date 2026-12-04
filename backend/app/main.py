from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.models import FormSchema
from app.database import(
    init_db, save_submission_to_db, get_submissions_form_db, get_all_submissions_by_schema,)

from app import storage
from app.clone_style import StyleCloneError, clone_style
from app.models import FormSchema, Submission
from app.validation import validate_answers

# создание экземпляра веб-приложения FastAPI
app = FastAPI(title="Form Visualizer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_schema_or_404(schema_id: str) -> FormSchema:
    data = storage.load_schema(schema_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Схема не найдена")
    return FormSchema.model_validate(data)


def _dump(schema: FormSchema, schema_id: str, created_at=None) -> dict:
    data = schema.model_dump(exclude_none=True, by_alias=True)
    data["id"] = schema_id
    data["createdAt"] = created_at or storage.now()
    data["updatedAt"] = storage.now()
    return data


@app.get("/api/health")
def health():
    return {"status": "ok"}


# клонирование стиля сайта по ссылке («Хамелеон»)
@app.get("/api/clone-style")
def clone_site_style(url: str):
    try:
        return clone_style(url)
    except StyleCloneError as e:
        raise HTTPException(status_code=400, detail=str(e))


# 1. список сохранённых форм
@app.get("/api/schemas")
def list_schemas():
    return storage.list_schemas()


# 2. сохранение новой схемы. Pydantic уже проверил JSON; при ошибке вернётся 422
@app.post("/api/schemas", status_code=201)
def create_schema(schema: FormSchema):
    schema_id = storage.new_id()
    storage.save_schema(schema_id, _dump(schema, schema_id))
    return {"schema_id": schema_id, "message": "Схема успешно сохранена"}


# 3. обновление существующей схемы
@app.put("/api/schemas/{schema_id}")
def update_schema(schema_id: str, schema: FormSchema):
    old = storage.load_schema(schema_id)
    if old is None:
        raise HTTPException(status_code=404, detail="Схема не найдена")
    storage.save_schema(schema_id, _dump(schema, schema_id, old.get("createdAt")))
    return {"schema_id": schema_id, "message": "Схема обновлена"}


# 4. получение схемы фронтендом
@app.get("/api/schemas/{schema_id}")
def get_schema(schema_id: str):
    data = storage.load_schema(schema_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Схема не найдена")
    return data


# 5. отправка ответов: сервер повторно проверяет их по тем же правилам, что и фронтенд
@app.post("/api/schemas/{schema_id}/submit", status_code=201)
def submit_form(schema_id: str, submission: Submission):
    schema = _get_schema_or_404(schema_id)
    errors, clean = validate_answers(schema, submission.answers)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Ответы не прошли проверку", "errors": errors})
    payload = storage.save_submission(schema_id, clean)
    return {"submission_id": payload["id"], "data": payload}


# 6. все ответы на форму
@app.get("/api/schemas/{schema_id}/submissions")
def list_submissions(schema_id: str):
    _get_schema_or_404(schema_id)
    return sorted(storage.submissions_for(schema_id), key=lambda s: s.get("createdAt", ""))


# 7. повторное открытие ранее заполненной формы
@app.get("/api/submissions/{submission_id}")
def get_submission(submission_id: str):
    data = storage.load_submission(submission_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Ответы не найдены")
    return json.loads(file_path.read_text(encoding="utf-8"))

init_db()

@app.post("/api/schemas/{schema_id}/submit")
def submit_form(schema_id: str, answer: dict):
    result = save_submission_to_db(schema_id, answers)
    return {
        "message": "Ответы успешно сохранены в базу данных",
        "submission_id": result["submission_id"],
        "data": result
    }

@app.get("/api/submissions/{submission_id}")
def get_submission(submission_id: str):
    record = get_submissions_form_db(submission_id)
    if not record:
        raise HTTPException(status_code=404, detail="Заявка с таким кодом не найдена")
    return record

@app.get("/api/schemas/{schema_id}/submissions")
def list_schema_submissions(schema_id: str):
    return get_all_submissions_by_schema(schema_id)
