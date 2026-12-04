// Единый JSON-контракт формы. Тот же формат проверяет backend (backend/app/models.py).
// Описание: docs/contract.md

export const SCHEMA_VERSION = 1;

export const FIELD_TYPES = {
  text: { label: 'Текстовое поле', icon: 'Aa', group: 'inputs', input: true },
  textarea: { label: 'Многострочный текст', icon: '¶', group: 'inputs', input: true },
  number: { label: 'Число', icon: '#', group: 'inputs', input: true },
  email: { label: 'Почта', icon: '@', group: 'inputs', input: true },
  password: { label: 'Пароль', icon: '••', group: 'inputs', input: true },
  date: { label: 'Дата', icon: 'calendar', group: 'inputs', input: true },
  select: { label: 'Выпадающий список', icon: '▾', group: 'inputs', input: true },
  checkbox: { label: 'Флажок', icon: '☑', group: 'inputs', input: true },
  image: { label: 'Изображение', icon: '▣', group: 'inputs', input: true },
  heading: { label: 'Заголовок', icon: 'H', group: 'layout', input: false },
  paragraph: { label: 'Текстовый блок', icon: '≡', group: 'layout', input: false },
  section: { label: 'Группа полей', icon: '▤', group: 'layout', input: false },
};

export const PALETTE_GROUPS = [
  { id: 'inputs', label: 'Поля ввода' },
  { id: 'layout', label: 'Оформление' },
];

// Форматы для поля «Изображение»: ключ → MIME-тип
export const IMAGE_FORMATS = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

export const WIDTHS = [25, 33, 50, 66, 75, 100];
export const SIZES = { sm: 'Маленький', md: 'Средний', lg: 'Большой' };

export const CONTENT_TYPES = {
  any: 'Любые символы',
  digits: 'Только цифры',
  letters: 'Только буквы',
  alphanumeric: 'Буквы и цифры',
};

// Для пароля: «только цифры» или «цифры + буквы» (обязательно и те, и другие)
export const PASSWORD_CONTENT_TYPES = {
  any: 'Любые символы',
  digits: 'Только цифры',
  alphanumeric: 'Цифры и буквы (обязательно оба)',
};

export const OPERATORS = {
  equals: 'равно',
  notEquals: 'не равно',
  contains: 'содержит',
  empty: 'пустое',
  notEmpty: 'заполнено',
  gt: 'больше',
  lt: 'меньше',
  checked: 'отмечено',
  unchecked: 'не отмечено',
};
export const VALUELESS_OPERATORS = ['empty', 'notEmpty', 'checked', 'unchecked'];

// Для группы полей доступны только показ и скрытие
export const SECTION_ACTIONS = ['show', 'hide'];

export const ACTIONS = {
  show: 'показать поле',
  hide: 'скрыть поле',
  require: 'сделать обязательным',
  disable: 'заблокировать поле',
};

const DEFAULT_LABELS = {
  text: 'Текстовое поле',
  textarea: 'Комментарий',
  number: 'Число',
  email: 'Электронная почта',
  password: 'Пароль',
  date: 'Дата',
  select: 'Выберите вариант',
  checkbox: 'Согласен(на) с условиями',
  image: 'Загрузите изображение',
  heading: 'Заголовок раздела',
  paragraph: 'Поясняющий текст для пользователя.',
  section: 'Группа полей',
};

export function makeId(type, fields) {
  const taken = new Set(fields.map((f) => f.id));
  let n = 1;
  while (taken.has(`${type}_${n}`)) n += 1;
  return `${type}_${n}`;
}

export function createField(type, fields = []) {
  const field = {
    id: makeId(type, fields),
    type,
    label: DEFAULT_LABELS[type] ?? 'Поле',
    placeholder: '',
    help: '',
    required: false,
    width: 100,
    size: 'md',
    newLine: false,
    order: 0,
    rules: {},
    conditions: [],
  };
  if (type === 'select') field.options = ['Вариант 1', 'Вариант 2', 'Другое'];
  if (type === 'password') field.rules = { minLength: 6, contentType: 'alphanumeric' };
  if (type === 'image') field.rules = { formats: ['png', 'jpg'], maxSizeMb: 2 };
  return field;
}

export function emptySchema() {
  return {
    version: SCHEMA_VERSION,
    title: 'Новая форма',
    description: '',
    settings: { submitLabel: 'Отправить', disableSubmitUntilValid: true },
    fields: [],
  };
}

export function exampleSchema() {
  const s = emptySchema();
  s.title = 'Заявка на доступ к системе';
  s.description = 'Пример формы: попробуйте выбрать роль «Другое».';
  s.fields = [
    { ...createField('text'), id: 'fullName', label: 'ФИО', placeholder: 'Иванов Иван Иванович', required: true, width: 50, rules: { minLength: 3, maxLength: 80, contentType: 'any' } },
    { ...createField('email'), id: 'email', label: 'Рабочая почта', placeholder: 'user@company.ru', required: true, width: 50 },
    { ...createField('select'), id: 'role', label: 'Роль', options: ['Аналитик', 'Разработчик', 'Администратор', 'Другое'], required: true, width: 50 },
    {
      ...createField('text'), id: 'roleOther', label: 'Укажите роль', width: 50,
      conditions: [
        { field: 'role', operator: 'equals', value: 'Другое', action: 'show' },
        { field: 'role', operator: 'equals', value: 'Другое', action: 'require' },
      ],
    },
    { ...createField('number'), id: 'experience', label: 'Стаж, лет', width: 33, rules: { min: 0, max: 50 } },
    { ...createField('date'), id: 'startDate', label: 'Дата начала', width: 33 },
    { ...createField('password'), id: 'pin', label: 'PIN-код', width: 33, rules: { minLength: 4, maxLength: 6, contentType: 'digits' } },
    { ...createField('checkbox'), id: 'agree', label: 'Согласен(на) на обработку данных', required: true },
  ];
  return normalizeSchema(s);
}

// Приводит любую загруженную схему (из файла, с сервера) к актуальному виду.
export function normalizeSchema(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Файл не похож на схему формы: ожидается объект с полями title и fields');
  }
  if (!Array.isArray(raw.fields)) throw new Error('В схеме нет списка fields');
  const base = emptySchema();
  const fields = [];
  [...raw.fields]
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (a.f.order ?? a.i) - (b.f.order ?? b.i) || a.i - b.i)
    .forEach(({ f }) => {
      if (!f || !FIELD_TYPES[f.type]) throw new Error(`Неизвестный тип поля: ${f?.type}`);
      const def = createField(f.type, fields);
      // старый формат backend хранил rules списком
      const rules = Array.isArray(f.rules) ? Object.assign({}, ...f.rules) : { ...(f.rules || {}) };
      fields.push({ ...def, ...f, id: String(f.id || def.id), rules, conditions: Array.isArray(f.conditions) ? f.conditions : [] });
    });
  return {
    ...base,
    ...raw,
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...(raw.settings || {}) },
    fields: fields.map((f, i) => ({ ...f, order: i + 1 })),
  };
}

// Схема для сохранения/отправки: без пустых значений, с порядком.
export function exportSchema(schema) {
  const clean = (obj) => Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== '' && v !== null && v !== undefined),
  );
  const { id, ...rest } = schema;
  return {
    ...rest,
    ...(id ? { id } : {}),
    version: SCHEMA_VERSION,
    fields: schema.fields.map((f, i) => {
      const out = clean({ ...f, order: i + 1, rules: clean(f.rules || {}) });
      if (!f.conditions?.length) delete out.conditions;
      if (!Object.keys(out.rules).length) delete out.rules;
      if (!out.newLine) delete out.newLine;
      return out;
    }),
  };
}
