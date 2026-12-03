// js/validation.js

/**
 * Приводит значение к строке и убирает пробелы по краям.
 */
function normalizeValue(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * Проверка одного поля по схеме.
 * @param {object} field — описание поля из схемы
 * @param {*} value — текущее значение
 * @returns {string} «ошибки нет» или текст ошибки
 */
function validateField(field, value) {
  const fail = (defaultMsg) => field.errorMessage || defaultMsg;

  // Защита от поля без свойств
  const f = field || {};

  const str = normalizeValue(value);

  // --- Обязательность ---
  if (str === '') {
    return f.required ? fail('Поле обязательно') : 'ошибки нет';
  }

  // --- Длина ---
  if (typeof f.minLength === 'number' && str.length < f.minLength) {
    return fail(`Минимум ${f.minLength} символов`);
  }
  if (typeof f.maxLength === 'number' && str.length > f.maxLength) {
    return fail(`Максимум ${f.maxLength} символов`);
  }

  // --- Тип содержимого ---
  const CONTENT_PATTERNS = {
    'только цифры': /^\d+$/,
    'только буквы': /^[A-Za-zА-Яа-яЁё]+$/,
    'цифры и буквы': /^[A-Za-zА-Яа-яЁё0-9]+$/,
    'любое': null,
  };

  const contentType = f.contentType;
  if (contentType && CONTENT_PATTERNS[contentType]) {
    if (!CONTENT_PATTERNS[contentType].test(str)) {
      const msgs = {
        'только цифры': 'Только цифры',
        'только буквы': 'Только буквы',
        'цифры и буквы': 'Только цифры и буквы',
      };
      return fail(msgs[contentType]);
    }
  }

  // --- Шаблон (pattern) ---
  // У email есть шаблон по умолчанию, если свой pattern не задан
  let pattern = f.pattern;
  if (!pattern && f.type === 'email') {
    pattern = '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$';
  }

  if (pattern) {
    let regex;
    try {
      regex = new RegExp(pattern);
    } catch (e) {
      return fail('Некорректный шаблон в схеме');
    }
    if (!regex.test(str)) {
      return fail('Значение не соответствует шаблону');
    }
  }

  // --- Числа ---
  if (f.type === 'number') {
    const num = Number(str);
    if (str === '' || Number.isNaN(num)) {
      return fail('Введите число');
    }
    if (typeof f.min === 'number' && num < f.min) {
      return fail(`Минимум ${f.min}`);
    }
    if (typeof f.max === 'number' && num > f.max) {
      return fail(`Максимум ${f.max}`);
    }
    return 'ошибки нет';
  }

  // --- Даты ---
  if (f.type === 'date') {
    const ts = Date.parse(str);
    if (Number.isNaN(ts)) {
      return fail('Некорректная дата');
    }
    const date = new Date(ts);
    if (typeof f.min !== 'undefined' && f.min !== '') {
      const minTs = Date.parse(String(f.min));
      if (!Number.isNaN(minTs) && ts < minTs) {
        return fail(`Дата не раньше ${f.min}`);
      }
    }
    if (typeof f.max !== 'undefined' && f.max !== '') {
      const maxTs = Date.parse(String(f.max));
      if (!Number.isNaN(maxTs) && ts > maxTs) {
        return fail(`Дата не позже ${f.max}`);
      }
    }
    return 'ошибки нет';
  }

  return 'ошибки нет';
}

/**
 * Проверка всей формы.
 * @returns {object} { [fieldId]: message } — только непустые ошибки
 */
function validateForm(schema, values) {
  const errors = {};
  const fields = (schema && schema.fields) || [];
  const vals = values || {};

  for (const field of fields) {
    const result = validateField(field, vals[field.id]);
    if (result !== 'ошибки нет') {
      errors[field.id] = result;
    }
  }
  return errors;
}

// Экспорт в глобал (для подключения обычным <script>)
window.validateField = validateField;
window.validateForm = validateForm;