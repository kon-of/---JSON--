"""Серверная проверка ответов. Зеркало frontend/src/lib/validation.js — правила должны совпадать."""
import re
from datetime import date
from typing import Any, Dict

from app.models import IMAGE_FORMATS, INPUT_TYPES, Clause, Condition, FormField, FormSchema

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
DIGITS_RE = re.compile(r"^\d+$")
LETTERS_RE = re.compile(r"^[A-Za-zА-Яа-яЁё\s-]+$")
ALNUM_RE = re.compile(r"^[A-Za-zА-Яа-яЁё0-9]+$")
HAS_LETTER = re.compile(r"[A-Za-zА-Яа-яЁё]")
HAS_DIGIT = re.compile(r"\d")


def is_empty(v: Any) -> bool:
    return v is None or v == "" or v is False or (isinstance(v, list) and not v)


def _s(v: Any) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def _num(v: Any):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def test_clause(c: Clause, values: Dict[str, Any]) -> bool:
    actual = values.get(c.field)
    expected = c.value if c.value is not None else ""
    op = c.operator
    if op == "equals":
        return _s(actual) == _s(expected)
    if op == "notEquals":
        return _s(actual) != _s(expected)
    if op == "contains":
        return _s(expected).lower() in _s(actual).lower()
    if op == "empty":
        return is_empty(actual)
    if op == "notEmpty":
        return not is_empty(actual)
    if op in ("gt", "lt"):
        a, b = _num(actual), _num(expected)
        if a is None or b is None or actual == "":
            return False
        return a > b if op == "gt" else a < b
    if op == "checked":
        return actual is True
    if op == "unchecked":
        return actual is not True
    return False


def test_condition(c: Condition, values: Dict[str, Any]) -> bool:
    """Правило срабатывает, если выполнено главное условие и все условия из `and`."""
    return test_clause(c, values) and all(test_clause(a, values) for a in c.and_)


def section_of(schema: FormSchema) -> Dict[str, str]:
    """Группа полей: элемент `section` и все элементы после него до следующего `section`."""
    groups, current = {}, None
    for f in schema.fields:
        if f.type == "section":
            current = f.id
        elif current:
            groups[f.id] = current
    return groups


def _own_state(f: FormField, values: Dict[str, Any]) -> dict:
    shows = [c for c in f.conditions if c.action == "show"]
    visible = any(test_condition(c, values) for c in shows) if shows else True
    if any(c.action == "hide" and test_condition(c, values) for c in f.conditions):
        visible = False
    required = f.required or any(c.action == "require" and test_condition(c, values) for c in f.conditions)
    disabled = any(c.action == "disable" and test_condition(c, values) for c in f.conditions)
    return {"visible": visible, "required": required, "disabled": disabled}


def resolve_states(schema: FormSchema, values: Dict[str, Any]) -> Dict[str, dict]:
    """Состояние полей. Значение скрытого поля считается пустым — скрытие пересчитывается по цепочке."""
    groups = section_of(schema)
    effective = dict(values)
    states: Dict[str, dict] = {}
    for _ in range(len(schema.fields) + 1):
        states = {f.id: _own_state(f, effective) for f in schema.fields}
        for f in schema.fields:
            g = groups.get(f.id)
            if g and not states[g]["visible"]:
                states[f.id]["visible"] = False
        nxt = {k: v for k, v in values.items() if k not in states or states[k]["visible"]}
        same = nxt.keys() == effective.keys()
        effective = nxt
        if same:
            break
    return states


def validate_value(f: FormField, value: Any, required: bool):
    r = f.rules

    def msg(default: str) -> str:
        return r.errorMessage or default

    if f.type not in INPUT_TYPES:
        return None
    if is_empty(value):
        return "Обязательное поле" if required else None

    if f.type == "checkbox" and not isinstance(value, bool):
        return "Ожидается true или false"

    if f.type == "number":
        n = _num(value)
        if n is None or isinstance(value, bool):
            return "Введите число"
        if r.min is not None and n < r.min:
            return msg(f"Значение должно быть не меньше {_s(r.min)}")
        if r.max is not None and n > r.max:
            return msg(f"Значение должно быть не больше {_s(r.max)}")

    if f.type == "date":
        try:
            date.fromisoformat(str(value))
        except ValueError:
            return "Некорректная дата"
        if r.minDate and str(value) < r.minDate:
            return msg(f"Дата не раньше {r.minDate}")
        if r.maxDate and str(value) > r.maxDate:
            return msg(f"Дата не позже {r.maxDate}")

    if f.type == "image":
        if not isinstance(value, dict) or not isinstance(value.get("dataUrl"), str):
            return "Некорректный файл"
        formats = r.formats or list(IMAGE_FORMATS)
        allowed = [IMAGE_FORMATS[x] for x in formats]
        mime = value["dataUrl"].split(";", 1)[0].removeprefix("data:")
        if mime not in allowed or value.get("type") not in allowed:
            return msg("Допустимые форматы: " + ", ".join(x.upper() for x in formats))
        # реальный размер считаем по base64, а не по присланному полю size
        size = len(value["dataUrl"].split(",", 1)[-1]) * 3 // 4
        if r.maxSizeMb and size > r.maxSizeMb * 1024 * 1024:
            return msg(f"Файл больше {_s(r.maxSizeMb)} МБ")
        return None

    if f.type == "select" and f.options and value not in f.options:
        return "Выберите значение из списка"

    if f.type in ("text", "textarea", "password", "email"):
        s = str(value)
        if r.minLength and len(s) < r.minLength:
            return msg(f"Минимум символов: {r.minLength}")
        if r.maxLength and len(s) > r.maxLength:
            return msg(f"Максимум символов: {r.maxLength}")
        ct = r.contentType
        if ct == "digits" and not DIGITS_RE.match(s):
            return msg("Допустимы только цифры")
        if ct == "letters" and not LETTERS_RE.match(s):
            return msg("Допустимы только буквы")
        if ct == "alphanumeric":
            if not ALNUM_RE.match(s):
                return msg("Допустимы только буквы и цифры")
            if f.type == "password" and not (HAS_LETTER.search(s) and HAS_DIGIT.search(s)):
                return msg("Пароль должен содержать и буквы, и цифры")
        if f.type == "email" and not EMAIL_RE.match(s):
            return msg("Некорректный адрес почты")

    if r.pattern:
        try:
            if not re.fullmatch(r.pattern, _s(value)):
                return msg("Значение не соответствует формату")
        except re.error:
            return None
    return None


def validate_answers(schema: FormSchema, answers: Dict[str, Any]):
    """Возвращает (ошибки по полям, очищенные ответы только видимых полей ввода)."""
    states = resolve_states(schema, answers)
    errors: Dict[str, str] = {}
    clean: Dict[str, Any] = {}
    for f in schema.fields:
        st = states[f.id]
        if f.type not in INPUT_TYPES or not st["visible"]:
            continue
        value = answers.get(f.id)
        clean[f.id] = value
        if st["disabled"]:
            continue
        err = validate_value(f, value, st["required"])
        if err:
            errors[f.id] = err
    return errors, clean
