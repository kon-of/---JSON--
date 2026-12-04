"""Единый JSON-контракт формы. Тот же формат использует фронтенд (frontend/src/lib/schema.js).
Описание: docs/contract.md"""
import re
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

# список разрешённых типов элементов
FieldType = Literal[
    "text", "textarea", "number", "email", "password", "date", "select", "checkbox", "image",  # поля ввода
    "heading", "paragraph", "section",  # оформление (не собирают ответы); section — группа полей
]
INPUT_TYPES = {"text", "textarea", "number", "email", "password", "date", "select", "checkbox", "image"}

# форматы для поля «Изображение»: ключ → MIME-тип
IMAGE_FORMATS = {"png": "image/png", "jpg": "image/jpeg", "gif": "image/gif", "webp": "image/webp", "svg": "image/svg+xml"}
ImageFormat = Literal["png", "jpg", "gif", "webp", "svg"]

ContentType = Literal["any", "digits", "letters", "alphanumeric"]  # alphanumeric — буквы и цифры
Operator = Literal["equals", "notEquals", "contains", "empty", "notEmpty", "gt", "lt", "checked", "unchecked"]
Action = Literal["show", "hide", "require", "disable"]


class ValidationRules(BaseModel):
    """Правила проверки значения поля."""
    model_config = ConfigDict(extra="ignore")

    minLength: Optional[int] = Field(default=None, ge=0)
    maxLength: Optional[int] = Field(default=None, ge=1)
    contentType: ContentType = "any"
    pattern: Optional[str] = None  # регулярное выражение, значение должно совпасть целиком
    min: Optional[float] = None
    max: Optional[float] = None
    minDate: Optional[str] = None  # ГГГГ-ММ-ДД
    maxDate: Optional[str] = None
    formats: Optional[List[ImageFormat]] = None  # для image: допустимые форматы
    maxSizeMb: Optional[float] = Field(default=None, gt=0, le=20)  # для image: максимальный размер
    errorMessage: Optional[str] = None

    # самопроверка логики границ
    @model_validator(mode="after")
    def check_bounds(self):
        if self.minLength is not None and self.maxLength is not None and self.minLength > self.maxLength:
            raise ValueError("minLength не может быть больше maxLength")
        if self.min is not None and self.max is not None and self.min > self.max:
            raise ValueError("min не может быть больше max")
        if self.minDate and self.maxDate and self.minDate > self.maxDate:
            raise ValueError("minDate не может быть позже maxDate")
        if self.pattern:
            try:
                re.compile(self.pattern)
            except re.error as e:
                raise ValueError(f"Некорректное регулярное выражение: {e}")
        return self


class Clause(BaseModel):
    """Одно условие: значение поля `field` сравнивается оператором `operator` с `value`."""
    field: str
    operator: Operator = "equals"
    value: Optional[Any] = None


class Condition(Clause):
    """Правило «если — то»: если выполнено условие и все условия из `and` (составное условие), выполнить `action`."""
    model_config = ConfigDict(populate_by_name=True)

    and_: List[Clause] = Field(default_factory=list, alias="and")
    action: Action = "show"


class FormField(BaseModel):
    """Один элемент формы."""
    model_config = ConfigDict(extra="ignore")

    id: str = Field(pattern=r"^[A-Za-z_][A-Za-z0-9_]*$")
    type: FieldType
    label: str = ""
    placeholder: Optional[str] = None
    help: Optional[str] = None
    required: bool = False  # обязательно ли поле
    width: int = Field(default=100, ge=10, le=100)  # ширина в процентах
    size: Literal["sm", "md", "lg"] = "md"  # высота/размер элемента
    newLine: bool = False  # начинать с новой строки
    order: int = 0  # порядковый номер для сортировки
    options: Optional[List[str]] = None  # варианты для select
    defaultValue: Optional[Any] = None
    rules: ValidationRules = Field(default_factory=ValidationRules)
    conditions: List[Condition] = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def merge_old_rules(cls, data):
        # старый формат хранил rules списком — склеиваем в один объект
        if isinstance(data, dict) and isinstance(data.get("rules"), list):
            merged = {}
            for r in data["rules"]:
                merged.update(r or {})
            data = {**data, "rules": merged}
        return data

    @model_validator(mode="after")
    def check_options(self):
        # у выпадающего списка обязан быть список вариантов
        if self.type == "select" and not self.options:
            raise ValueError(f"Поле '{self.id}' типа select обязано содержать options")
        return self


class FormStyle(BaseModel):
    """Стиль формы («Хамелеон»): цвета и шрифт, в том числе скопированные с сайта заказчика."""
    model_config = ConfigDict(extra="ignore")

    preset: Optional[str] = None
    accent: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    background: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    text: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    font: Optional[str] = Field(default=None, max_length=80)
    radius: Optional[int] = Field(default=None, ge=0, le=32)
    source: Optional[str] = None  # адрес сайта, с которого скопирован стиль


class FormSettings(BaseModel):
    submitLabel: str = "Отправить"
    disableSubmitUntilValid: bool = True


class FormSchema(BaseModel):
    """Главный корневой класс, описывающий JSON-схему формы."""
    model_config = ConfigDict(extra="ignore")

    id: Optional[str] = None  # присваивает сервер
    version: int = 1
    title: str = Field(min_length=1)
    description: Optional[str] = None
    settings: FormSettings = Field(default_factory=FormSettings)
    style: Optional[FormStyle] = None
    fields: List[FormField]

    @model_validator(mode="after")
    def check_ids_and_conditions(self):
        seen = set()
        for f in self.fields:
            if f.id in seen:
                raise ValueError(f"Дублирующийся id поля: '{f.id}'")
            seen.add(f.id)
        for f in self.fields:
            for c in f.conditions:
                if f.type == "section" and c.action not in ("show", "hide"):
                    raise ValueError(f"Группу '{f.id}' можно только показать или скрыть")
                for clause in [c, *c.and_]:
                    if clause.field not in seen:
                        raise ValueError(f"Условие поля '{f.id}' ссылается на несуществующее поле '{clause.field}'")
                    if clause.field == f.id:
                        raise ValueError(f"Поле '{f.id}' не может зависеть само от себя")
        self.fields.sort(key=lambda f: f.order)
        return self


class Submission(BaseModel):
    answers: Dict[str, Any]
