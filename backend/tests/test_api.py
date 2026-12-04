import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import storage
from app.main import app

DEMO = json.loads((Path(__file__).parent.parent / "data" / "schemas" / "demo.json").read_text(encoding="utf-8"))


@pytest.fixture
def client(tmp_path, monkeypatch):
    (tmp_path / "s").mkdir()
    (tmp_path / "a").mkdir()
    monkeypatch.setattr(storage, "SCHEMAS_DIR", tmp_path / "s")
    monkeypatch.setattr(storage, "SUBMISSIONS_DIR", tmp_path / "a")
    return TestClient(app)


GOOD = {"fullName": "Иван Иванов", "email": "ivan@example.ru", "role": "Аналитик", "agree": True}


def test_full_cycle(client):
    r = client.post("/api/schemas", json=DEMO)
    assert r.status_code == 201, r.text
    sid = r.json()["schema_id"]

    assert client.get(f"/api/schemas/{sid}").json()["title"] == DEMO["title"]
    assert client.get("/api/schemas").json()[0]["id"] == sid

    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": GOOD})
    assert r.status_code == 201, r.text
    sub = r.json()["submission_id"]
    assert client.get(f"/api/submissions/{sub}").json()["answers"]["fullName"] == "Иван Иванов"
    assert len(client.get(f"/api/schemas/{sid}/submissions").json()) == 1

    changed = {**DEMO, "title": "Новое имя"}
    assert client.put(f"/api/schemas/{sid}", json=changed).status_code == 200
    assert client.get(f"/api/schemas/{sid}").json()["title"] == "Новое имя"


def test_server_validates_answers_with_conditions(client):
    sid = client.post("/api/schemas", json=DEMO).json()["schema_id"]
    # «Другое» → поле roleOther становится видимым и обязательным
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {**GOOD, "role": "Другое"}})
    assert r.status_code == 422
    assert "roleOther" in r.json()["detail"]["errors"]
    # PIN — только цифры
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {**GOOD, "pin": "12ab"}})
    assert r.json()["detail"]["errors"]["pin"] == "Допустимы только цифры"
    # скрытые поля не сохраняются
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {**GOOD, "roleOther": "лишнее"}})
    assert "roleOther" not in r.json()["data"]["answers"]


def test_schema_contract_errors(client):
    bad = {**DEMO, "fields": DEMO["fields"] + [{"id": "fullName", "type": "text", "label": "дубль"}]}
    assert client.post("/api/schemas", json=bad).status_code == 422
    bad = {**DEMO, "fields": [{"id": "s", "type": "select", "label": "без вариантов"}]}
    assert client.post("/api/schemas", json=bad).status_code == 422
    bad = {**DEMO, "fields": [{"id": "x", "type": "text", "rules": {"pattern": "("}}]}
    assert client.post("/api/schemas", json=bad).status_code == 422
    assert client.get("/api/schemas/..%2F..%2Fetc").status_code == 404


def test_password_letters_and_digits(client):
    schema = {"title": "П", "fields": [{"id": "p", "type": "password", "rules": {"contentType": "alphanumeric"}}]}
    sid = client.post("/api/schemas", json=schema).json()["schema_id"]
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {"p": "123456"}}).status_code == 422
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {"p": "abc123"}}).status_code == 201


def test_image_field(client):
    import base64
    png = "data:image/png;base64," + base64.b64encode(b"x" * 300).decode()
    schema = {"title": "И", "fields": [{"id": "pic", "type": "image", "required": True, "rules": {"formats": ["png"], "maxSizeMb": 0.0005}}]}
    sid = client.post("/api/schemas", json=schema).json()["schema_id"]
    ok = {"name": "a.png", "type": "image/png", "size": 300, "dataUrl": png}
    big = {**ok, "dataUrl": "data:image/png;base64," + base64.b64encode(b"x" * 900).decode()}
    jpg = {**ok, "type": "image/jpeg", "dataUrl": png.replace("png", "jpeg", 1)}
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {"pic": ok}}).status_code == 201
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {"pic": big}}).status_code == 422
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {"pic": jpg}}).status_code == 422
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {}}).status_code == 422


APPLICANT = {
    "title": "Заявка",
    "fields": [
        {"id": "kind", "type": "select", "label": "Тип заявителя", "options": ["Физическое лицо", "Юридическое лицо"], "required": True},
        {"id": "kpp", "type": "text", "label": "КПП компании", "required": True,
         "conditions": [{"field": "kind", "operator": "equals", "value": "Юридическое лицо", "action": "show"}]},
        {"id": "status", "type": "select", "label": "Статус", "options": ["Студент", "Работаю"]},
        {"id": "age", "type": "number", "label": "Возраст"},
        {"id": "parent", "type": "text", "label": "ФИО родителя", "required": True,
         "conditions": [{"field": "status", "operator": "equals", "value": "Студент",
                         "and": [{"field": "age", "operator": "lt", "value": 18}], "action": "show"}]},
        {"id": "extra", "type": "section", "label": "Доп. сведения",
         "conditions": [{"field": "kind", "operator": "equals", "value": "Юридическое лицо", "action": "show"}]},
        {"id": "inn", "type": "text", "label": "ИНН", "required": True},
        {"id": "innNote", "type": "text", "label": "Комментарий к ИНН", "required": True,
         "conditions": [{"field": "inn", "operator": "notEmpty", "action": "show"}]},
    ],
}


def test_compound_conditions_and_sections(client):
    r = client.post("/api/schemas", json=APPLICANT)
    assert r.status_code == 201, r.text
    sid = r.json()["schema_id"]
    saved = client.get(f"/api/schemas/{sid}").json()
    assert saved["fields"][4]["conditions"][0]["and"][0]["field"] == "age"

    # физлицо: КПП и вся группа скрыты, их значения отбрасываются
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {
        "kind": "Физическое лицо", "kpp": "123", "inn": "7700", "innNote": "x", "status": "Работаю", "age": 30}})
    assert r.status_code == 201, r.text
    answers = r.json()["data"]["answers"]
    assert set(answers) == {"kind", "status", "age"}

    # юрлицо: КПП и группа видны и обязательны
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {"kind": "Юридическое лицо"}})
    assert set(r.json()["detail"]["errors"]) == {"kpp", "inn"}

    # составное условие: студент И младше 18
    base = {"kind": "Физическое лицо"}
    assert client.post(f"/api/schemas/{sid}/submit", json={"answers": {**base, "status": "Студент", "age": 20}}).status_code == 201
    r = client.post(f"/api/schemas/{sid}/submit", json={"answers": {**base, "status": "Студент", "age": 16}})
    assert "parent" in r.json()["detail"]["errors"]


def test_condition_must_reference_existing_field(client):
    bad = json.loads(json.dumps(APPLICANT))
    bad["fields"][4]["conditions"][0]["and"][0]["field"] = "nope"
    assert client.post("/api/schemas", json=bad).status_code == 422
    bad = json.loads(json.dumps(APPLICANT))
    bad["fields"][5]["conditions"][0]["action"] = "require"
    assert client.post("/api/schemas", json=bad).status_code == 422
