import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateValue, validateForm, collectAnswers } from './validation.js';
import { exampleSchema, normalizeSchema, exportSchema } from './schema.js';

const pw = (contentType) => ({ type: 'password', rules: { contentType } });

test('пароль: только цифры', () => {
  assert.equal(validateValue(pw('digits'), '1234', false), null);
  assert.ok(validateValue(pw('digits'), '12a4', false));
});

test('пароль: цифры + буквы обязательно', () => {
  assert.equal(validateValue(pw('alphanumeric'), 'abc123', false), null);
  assert.ok(validateValue(pw('alphanumeric'), '123456', false));
  assert.ok(validateValue(pw('alphanumeric'), 'abcdef', false));
});

test('длина, регулярка, почта, число', () => {
  assert.ok(validateValue({ type: 'text', rules: { maxLength: 3 } }, 'abcd', false));
  assert.ok(validateValue({ type: 'text', rules: { pattern: '\\d{3}-\\d{2}' } }, '12-345', false));
  assert.equal(validateValue({ type: 'text', rules: { pattern: '\\d{3}-\\d{2}' } }, '123-45', false), null);
  assert.ok(validateValue({ type: 'email', rules: {} }, 'a@b', false));
  assert.ok(validateValue({ type: 'number', rules: { max: 10 } }, 11, false));
  assert.equal(validateValue({ type: 'text', rules: {} }, '', true), 'Обязательное поле');
});

test('если «Другое» — показать и потребовать доп. поле', () => {
  const { fields } = exampleSchema();
  const base = { fullName: 'Иван Иванов', email: 'i@ex.ru', role: 'Аналитик', agree: true };
  let res = validateForm(fields, base);
  assert.equal(res.states.roleOther.visible, false);
  assert.ok(res.valid, JSON.stringify(res.errors));
  res = validateForm(fields, { ...base, role: 'Другое' });
  assert.equal(res.states.roleOther.visible, true);
  assert.ok(res.errors.roleOther);
  assert.equal('roleOther' in collectAnswers(fields, base), false);
});

test('экспорт и повторная загрузка сохраняют схему', () => {
  const s = exampleSchema();
  const again = normalizeSchema(JSON.parse(JSON.stringify(exportSchema(s))));
  assert.deepEqual(again.fields.map((f) => f.id), s.fields.map((f) => f.id));
});

test('изображение: формат и размер', () => {
  const f = { type: 'image', rules: { formats: ['png'], maxSizeMb: 1 } };
  assert.equal(validateValue(f, { type: 'image/png', size: 1000 }, false), null);
  assert.ok(validateValue(f, { type: 'image/jpeg', size: 1000 }, false));
  assert.ok(validateValue(f, { type: 'image/png', size: 2 * 1024 * 1024 }, false));
  assert.equal(validateValue(f, null, true), 'Обязательное поле');
});
