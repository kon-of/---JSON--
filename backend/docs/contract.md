# JSON-контракт формы (версия 1)

Один формат на всё: его собирает конструктор, сохраняет файл «Сохранить файл», принимает backend
(`backend/app/models.py`) и рисует визуализатор. Пример: [`data/schemas/demo.json`](../data/schemas/demo.json).

```json
{
  "version": 1,
  "id": "a1b2c3d4",
  "title": "Заявка на доступ",
  "description": "Необязательное описание",
  "settings": { "submitLabel": "Отправить", "disableSubmitUntilValid": true },
  "style": { "accent": "#0b6bcb", "background": "#ffffff", "text": "#0f2233", "font": "system", "radius": 8 },
  "fields": [ { "id": "email", "type": "email", "label": "Почта", "required": true } ]
}
```

`id` присваивает сервер при первом сохранении. `disableSubmitUntilValid` — кнопка неактивна, пока в форме есть ошибки.

`style` — необязательный стиль формы («Хамелеон»). Нет `style` — форма выглядит как сайт конструктора.
Цвета в формате `#rrggbb`; `font` — `system`, `serif`, `mono`, `rounded` или имя шрифта, скопированное с сайта;
`radius` — скругление в px (0–32); `preset` — имя пресета, если стиль выбран из списка; `source` — сайт, с которого скопирован стиль.

## Элемент (`fields[]`)

| Ключ | Тип | По умолчанию | Описание |
|---|---|---|---|
| `id` | строка | — | Ключ ответа. Латиница, цифры, `_`, не с цифры. Уникален в форме |
| `type` | строка | — | `text`, `textarea`, `number`, `email`, `password`, `date`, `select`, `checkbox`, `image`, `heading`, `paragraph`, `section` |
| `label` | строка | `""` | Подпись (для `heading`/`paragraph` — сам текст) |
| `placeholder` | строка | — | Подсказка внутри поля |
| `help` | строка | — | Пояснение под полем |
| `required` | bool | `false` | Обязательное поле |
| `width` | число | `100` | Ширина в процентах: 25, 33, 50, 66, 75, 100 |
| `size` | строка | `md` | Размер элемента: `sm`, `md`, `lg` |
| `newLine` | bool | `false` | Начать с новой строки |
| `order` | число | `0` | Порядок вывода (конструктор проставляет 1, 2, 3…) |
| `options` | строки | — | Варианты для `select` (обязательно для него) |
| `defaultValue` | любое | — | Начальное значение |
| `rules` | объект | `{}` | Проверка, см. ниже |
| `conditions` | массив | `[]` | Логика «если — то», см. ниже |

`heading`, `paragraph` и `section` — оформление, ответов не собирают.
`section` — группа полей: в неё входят все элементы после неё до следующего `section`.
Правила группы (`show`/`hide`) показывают или скрывают всю группу. `section` без `label` и правил просто закрывает предыдущую группу.

## Проверка (`rules`)

| Ключ | Для типов | Описание |
|---|---|---|
| `minLength`, `maxLength` | text, textarea, password, email | Ограничение количества символов |
| `contentType` | text, textarea, password | `any` — любые; `digits` — только цифры; `letters` — только буквы; `alphanumeric` — буквы и цифры. **Для пароля** `alphanumeric` значит «обязательно и буквы, и цифры» |
| `pattern` | text, textarea, password, email, number | Регулярное выражение, значение должно совпасть **целиком** |
| `min`, `max` | number | Границы числа |
| `minDate`, `maxDate` | date | Границы даты, `ГГГГ-ММ-ДД` |
| `formats` | image | Допустимые форматы: `png`, `jpg`, `gif`, `webp`, `svg`. Не задано — любые из списка |
| `maxSizeMb` | image | Максимальный размер файла, МБ (до 20) |
| `errorMessage` | все | Свой текст ошибки вместо стандартного |

Ответ поля `image` — объект `{ "name": "photo.png", "type": "image/png", "size": 12345, "dataUrl": "data:image/png;base64,..." }`.
Сервер проверяет формат по MIME-типу и реальный размер по base64.

## Логика «если — то» (`conditions[]`)

Каждый элемент массива — правило: что сделать (`action`) и при каком условии.

```json
{ "field": "applicantType", "operator": "equals", "value": "Юридическое лицо", "action": "show" }
```

Составное условие: правило срабатывает, только если выполнено главное условие **и** все условия из `and`.

```json
{
  "field": "status", "operator": "equals", "value": "Студент",
  "and": [ { "field": "age", "operator": "lt", "value": 18 } ],
  "action": "show"
}
```

* `field` — `id` другого поля формы (зависимое поле).
* `operator`: `equals`, `notEquals`, `contains`, `empty`, `notEmpty`, `gt`, `lt`, `checked`, `unchecked`.
* `value` — ожидаемое значение (не нужно для `empty`, `notEmpty`, `checked`, `unchecked`).
* `and` — необязательный список дополнительных условий `{ field, operator, value }`.
* `action`:
  * `show` — элемент виден, только если выполнено хотя бы одно правило `show` (правила между собой — «или»);
  * `hide` — элемент скрыт, если выполнено правило;
  * `require` — поле становится обязательным;
  * `disable` — поле блокируется и не проверяется.
  Для `section` допустимы только `show` и `hide`.

Как работает движок (`frontend/src/lib/validation.js`, `backend/app/validation.py`):

* правила пересчитываются при каждом вводе, форма перерисовывается без перезагрузки;
* поле внутри скрытой группы тоже скрыто;
* значение скрытого поля сразу очищается и считается пустым для других условий — поэтому скрытие идёт по цепочке
  (скрыли «Возраст» → правило, зависящее от возраста, тоже перестаёт выполняться);
* скрытые поля не проверяются и не попадают в ответ: сервер сам пересчитывает видимость по присланным данным
  и отбрасывает значения скрытых полей, даже если клиент их прислал.

## API (`backend/app/main.py`)

| Метод | Путь | Что делает |
|---|---|---|
| GET | `/api/health` | Проверка, что сервер жив |
| GET | `/api/schemas` | Список форм |
| POST | `/api/schemas` | Сохранить новую форму → `{ "schema_id": "..." }` |
| PUT | `/api/schemas/{id}` | Обновить форму |
| GET | `/api/schemas/{id}` | Получить форму |
| POST | `/api/schemas/{id}/submit` | Отправить ответы `{ "answers": { "email": "..." } }`. Сервер проверяет их по тем же правилам; при ошибках 422 и `detail.errors` по полям |
| GET | `/api/schemas/{id}/submissions` | Все ответы на форму |
| GET | `/api/submissions/{id}` | Один ответ |
| GET | `/api/clone-style?url=https://site.ru` | Скопировать стиль сайта: `{ accent, background, text, font, radius, source }`. Только публичные http(s)-адреса |

Правила проверки продублированы в `frontend/src/lib/validation.js` и `backend/app/validation.py` — меняйте их вместе.
