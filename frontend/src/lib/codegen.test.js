import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPORTERS, componentName, toJsonSchema } from './codegen.js';
import { exampleSchema } from './schema.js';
import { TEMPLATES } from './templates.js';

test('имя компонента латиницей', () => {
  assert.equal(componentName('Заявка на доступ к системе'), 'ZayavkaNaDostupForm');
  assert.equal(componentName('123'), 'Form123');
});

test('все экспортёры работают на всех шаблонах', () => {
  for (const t of TEMPLATES) {
    for (const e of Object.values(EXPORTERS)) assert.ok(e.build(t.build()).length > 100, `${t.id}/${e.label}`);
  }
});

test('логика «если — то» попадает в код', () => {
  const s = exampleSchema();
  assert.match(EXPORTERS.rhf.build(s), /v\.role === "Другое"/);
  assert.match(EXPORTERS.formik.build(s), /\.when\(\["role"\]/);
  assert.match(EXPORTERS.vee.build(s), /v-if="values\.role === 'Другое'"/);
  const js = JSON.parse(toJsonSchema(s));
  assert.deepEqual(js.required, ['fullName', 'email', 'role', 'agree']);
  assert.ok(js.allOf.some((r) => r.then?.required?.[0] === 'roleOther'));
});
