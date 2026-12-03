from pydantic import BaseModel, model_validator
from typing import List, Optional, Literal

#список разрешённых типов полей
FielType = Literal[ 
    "text", "number", "select", "email", "date", "password", 
    "checkbox", "image", "table", "repeater", "section"] #select выпадающий список, checkbox флажок, repeater блок с повторяющиемся строками

#правила валидации
class ValidationRules(BaseModel):
    minLength: Optional[int] = None
    maxLength: Optional[int] = None
    contentType: Optional[Literal["any", "digits", "letters", "alphaumeric"]] = "any" #alphaumeric это "буквы и цифры"
    pattern: Optional[str] = None
    min: Optional[float] = None
    max: Optional[float] = None
    errorMessage: Optional[str] = None

    #самопроверка логики границ 
    @model_validator(mode='after')
    def check_bounds(self):
        if self.minLength is not None and self.maxLength is not None:
            if self.minLength > self.maxLength:
                raise ValueError("minLength не может быть больше maxLength")
        if self.min is not None and self.max is not None:
            if self.min > self.max:
                raise ValueError("min не может быть больше max")
        return self

#описание полей или блок внутри формы
class FormField(BaseModel):
    id: str
    type: FielType
    label: str
    required: bool = False #обязательно ли поле
    width: int = 100 #ширина поля в процентах
    order: int = 0 #порядковый номер для сортировки полей
    options: Optional[List[str]] = None #список вариантов только для select
    scr: Optional[List[str]] = None #ссылка на картинку
    columns: Optional[List[str]] = None

    #рекурсивное поле для selection repearter
    fields: Optional[List['FormField']] = None
    rules: Optional[List[ValidationRules]] = None

    @model_validator(mode='after')
    def check_bounds(self):
        #у выпадающего списка обязан быть список вариантов
        if self.type == "select" and not self.options:
            raise ValueError(f"Поле '{self.id}' типа select обязано содержать options")
        return self
#Главный корневой класс, описывающий JSON-схему
class FormSchema(BaseModel):
    title: str
    fields: List[FormField]

    @model_validator(mode='after')
    def check_unique_ids(self):
        seen_ids = set() #множество для хранения встреченных id

        #Вспомогательная рекурсивная функция
        def collect_ids(fields_list: List[FormField]):
            for f in fields_list:
                if f.id in seen_ids:
                    raise ValueError(f"Дублирующийся id поля: '{f.id}'")
                seen_ids.add(f.id)
                #если внутри секции есть вложенные поля сразу идет их проверка
                if f.fields:
                    collect_ids(f.fields)
        collect_ids(self.fields)
        return self
