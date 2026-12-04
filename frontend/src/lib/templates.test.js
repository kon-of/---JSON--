import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES } from './templates.js';

test('все шаблоны собираются, ключи уникальны, условия ссылаются на существующие поля', () => {
  for (const t of TEMPLATES) {
    const s = t.build();
    const ids = s.fields.map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, t.id);
    for (const f of s.fields) for (const c of f.conditions) assert.ok(ids.includes(c.field), `${t.id}: ${c.field}`);
  }
});

test('шаблоны используют только допустимые типы, форматы и категории', async () => {
  const { FIELD_TYPES, IMAGE_FORMATS, OPERATORS, ACTIONS } = await import('./schema.js');
  const { CATEGORIES } = await import('./templates.js');
  assert.ok(TEMPLATES.length >= 20);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
  for (const t of TEMPLATES) {
    assert.ok(CATEGORIES[t.category], `${t.id}: категория ${t.category}`);
    for (const f of t.build().fields) {
      assert.ok(FIELD_TYPES[f.type], `${t.id}: ${f.type}`);
      for (const fmt of f.rules.formats || []) assert.ok(IMAGE_FORMATS[fmt], `${t.id}: ${fmt}`);
      for (const c of f.conditions) { assert.ok(OPERATORS[c.operator]); assert.ok(ACTIONS[c.action]); }
    }
  }
});
