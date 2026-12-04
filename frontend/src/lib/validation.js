// Проверка значений и логика «если — то». Зеркало: backend/app/validation.py
import { FIELD_TYPES, IMAGE_FORMATS } from './schema.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DIGITS_RE = /^\d+$/;
const LETTERS_RE = /^[A-Za-zА-Яа-яЁё\s-]+$/;
const ALNUM_RE = /^[A-Za-zА-Яа-яЁё0-9]+$/;
const HAS_LETTER = /[A-Za-zА-Яа-яЁё]/;
const HAS_DIGIT = /\d/;

export function isEmpty(value) {
  return value === undefined || value === null || value === '' || value === false
    || (Array.isArray(value) && value.length === 0);
}

function testClause(cond, values) {
  const actual = values[cond.field];
  const expected = cond.value ?? '';
  switch (cond.operator) {
    case 'equals': return String(actual ?? '') === String(expected);
    case 'notEquals': return String(actual ?? '') !== String(expected);
    case 'contains': return String(actual ?? '').toLowerCase().includes(String(expected).toLowerCase());
    case 'empty': return isEmpty(actual);
    case 'notEmpty': return !isEmpty(actual);
    case 'gt': return actual !== '' && actual != null && Number(actual) > Number(expected);
    case 'lt': return actual !== '' && actual != null && Number(actual) < Number(expected);
    case 'checked': return actual === true;
    case 'unchecked': return actual !== true;
    default: return false;
  }
}

// Правило срабатывает, если выполнено главное условие и все условия из `and` (составное условие)
export function testCondition(cond, values) {
  return testClause(cond, values) && (cond.and || []).every((c) => testClause(c, values));
}

// Группа полей: элемент `section` и все элементы после него до следующего `section`
export function sectionOf(fields) {
  const map = {};
  let current = null;
  for (const f of fields) {
    if (f.type === 'section') { current = f.id; continue; }
    if (current) map[f.id] = current;
  }
  return map;
}

function ownState(f, values) {
  const conds = f.conditions || [];
  const shows = conds.filter((c) => c.action === 'show');
  let visible = shows.length ? shows.some((c) => testCondition(c, values)) : true;
  if (conds.some((c) => c.action === 'hide' && testCondition(c, values))) visible = false;
  const required = Boolean(f.required) || conds.some((c) => c.action === 'require' && testCondition(c, values));
  const disabled = conds.some((c) => c.action === 'disable' && testCondition(c, values));
  return { visible, required, disabled };
}

// Состояние каждого поля с учётом условий: visible / required / disabled.
// Значение скрытого поля считается пустым, поэтому скрытие пересчитывается по цепочке,
// пока состояние не перестанет меняться.
export function resolveFieldStates(fields, values) {
  const groups = sectionOf(fields);
  let effective = values;
  let states = {};
  for (let pass = 0; pass <= fields.length; pass += 1) {
    states = {};
    for (const f of fields) states[f.id] = ownState(f, effective);
    for (const f of fields) {
      const g = groups[f.id];
      if (g && !states[g].visible) states[f.id].visible = false;
    }
    const next = { ...values };
    for (const f of fields) if (!states[f.id].visible) delete next[f.id];
    const keys = (o) => Object.keys(o).sort().join('|');
    const same = keys(next) === keys(effective);
    effective = next;
    if (same) break;
  }
  return states;
}

// Убирает значения скрытых полей: поле, которое скрылось, очищается
export function clearHidden(fields, values) {
  const states = resolveFieldStates(fields, values);
  let out = values;
  for (const f of fields) {
    if (!states[f.id].visible && values[f.id] !== undefined) {
      if (out === values) out = { ...values };
      delete out[f.id];
    }
  }
  return out;
}

export function validateValue(field, value, required) {
  const r = field.rules || {};
  const msg = (fallback) => r.errorMessage || fallback;

  if (!FIELD_TYPES[field.type]?.input) return null;
  if (isEmpty(value)) return required ? 'Обязательное поле' : null;

  if (field.type === 'number') {
    const n = Number(value);
    if (Number.isNaN(n)) return 'Введите число';
    if (r.min != null && r.min !== '' && n < Number(r.min)) return msg(`Значение должно быть не меньше ${r.min}`);
    if (r.max != null && r.max !== '' && n > Number(r.max)) return msg(`Значение должно быть не больше ${r.max}`);
  }

  if (field.type === 'date') {
    if (Number.isNaN(Date.parse(value))) return 'Некорректная дата';
    if (r.minDate && value < r.minDate) return msg(`Дата не раньше ${r.minDate}`);
    if (r.maxDate && value > r.maxDate) return msg(`Дата не позже ${r.maxDate}`);
  }

  if (field.type === 'image') {
    if (typeof value !== 'object' || !value.type) return 'Некорректный файл';
    const formats = r.formats?.length ? r.formats : Object.keys(IMAGE_FORMATS);
    const allowed = formats.map((f) => IMAGE_FORMATS[f]).filter(Boolean);
    if (!allowed.includes(value.type)) return msg(`Допустимые форматы: ${formats.map((f) => f.toUpperCase()).join(', ')}`);
    if (r.maxSizeMb && value.size > r.maxSizeMb * 1024 * 1024) return msg(`Файл больше ${r.maxSizeMb} МБ`);
    return null;
  }

  if (field.type === 'select' && Array.isArray(field.options) && !field.options.includes(value)) {
    return 'Выберите значение из списка';
  }

  if (['text', 'textarea', 'password', 'email'].includes(field.type)) {
    const s = String(value);
    if (r.minLength && s.length < r.minLength) return msg(`Минимум символов: ${r.minLength}`);
    if (r.maxLength && s.length > r.maxLength) return msg(`Максимум символов: ${r.maxLength}`);

    const ct = r.contentType || 'any';
    if (ct === 'digits' && !DIGITS_RE.test(s)) return msg('Допустимы только цифры');
    if (ct === 'letters' && !LETTERS_RE.test(s)) return msg('Допустимы только буквы');
    if (ct === 'alphanumeric') {
      if (!ALNUM_RE.test(s)) return msg('Допустимы только буквы и цифры');
      if (field.type === 'password' && !(HAS_LETTER.test(s) && HAS_DIGIT.test(s))) {
        return msg('Пароль должен содержать и буквы, и цифры');
      }
    }
    if (field.type === 'email' && !EMAIL_RE.test(s)) return msg('Некорректный адрес почты');
  }

  if (r.pattern) {
    let re;
    try { re = new RegExp(`^(?:${r.pattern})$`); } catch { return null; }
    if (!re.test(String(value))) return msg('Значение не соответствует формату');
  }
  return null;
}

export function validateForm(fields, values) {
  const states = resolveFieldStates(fields, values);
  const errors = {};
  for (const f of fields) {
    const st = states[f.id];
    if (!st.visible || st.disabled) continue;
    const err = validateValue(f, values[f.id], st.required);
    if (err) errors[f.id] = err;
  }
  return { errors, states, valid: Object.keys(errors).length === 0 };
}

// Значения только видимых полей ввода — их и отправляем на сервер
export function collectAnswers(fields, values) {
  const states = resolveFieldStates(fields, values);
  const out = {};
  for (const f of fields) {
    if (!FIELD_TYPES[f.type]?.input || !states[f.id].visible) continue;
    let v = values[f.id];
    if (f.type === 'checkbox') v = Boolean(v);
    else if (f.type === 'number' && v !== '' && v != null) v = Number(v);
    else if (v === undefined) v = null;
    out[f.id] = v;
  }
  return out;
}

export function checkPattern(pattern) {
  if (!pattern) return null;
  try { new RegExp(pattern); return null; } catch (e) { return e.message; }
}
