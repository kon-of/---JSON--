from pydantic import BaseModel, model_validator
from typing import List, Optional, Literal
FielType = Literal[ 
    "text", "number", "select", "email", "date", "password", 
    "checkbox", "image", "table", "repeater", "section"]

class ValidationRules(BaseModel):
    minLength: Optional[int] = None
    maxLength: Optional[int] = None
    contentType: Optional[Literal["any", "digits", "letters", "alphaumeric"]] = "any" #alphaumeric это "буквы и цифры"
    pattern: Optional[str] = None
    min: Optional[float] = None
    max: Optional[float] = None
    errorMessage: Optional[str] = None

    @model_validator(mode='after')
    def check_bounds(self):
        if self.minLength is not None and self.maxLength is not None:
            if self.minLength > self.maxLength:
                raise ValueError("minLength не может быть больше maxLength")
        if self.min is not None and self.max is not None:
            if self.min > self.max:
                raise ValueError("min не может быть больше max")
        return self