import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearHidden, collectAnswers, resolveFieldStates, validateForm } from './validation.js';
import { EXPORTERS, toJsonSchema } from './codegen.js';
import { TEMPLATES } from './templates.js';
import { exportSchema, normalizeSchema } from './schema.js';
import { builderReducer, initState } from './store.js';

const schema = TEMPLATES.find((t) => t.id === 'applicant').build();
const { fields } = schema;

test('простое условие: КПП только для юрлица', () => {
  assert.equal(resolveFieldStates(fields, { applicantType: 'Физическое лицо' }).kpp.visible, false);
  assert.equal(resolveFieldStates(fields, { applicantType: 'Юридическое лицо' }).kpp.visible, true);
});

test('составное условие: студент и младше 18', () => {
  const st = (v) => resolveFieldStates(fields, { applicantType: 'Физическое лицо', ...v }).guardian.visible;
  assert.equal(st({ status: 'Студент', age: '16' }), true);
  assert.equal(st({ status: 'Студент', age: '20' }), false);
  assert.equal(st({ status: 'Работаю', age: '16' }), false);
});

test('группа полей скрывается целиком', () => {
  const st = resolveFieldStates(fields, { applicantType: 'Физическое лицо' });
  assert.equal(st.companySection.visible, false);
  assert.equal(st.companyName.visible, false);
  assert.equal(st.inn.visible, false);
  assert.equal(st.email.visible, true); // следующая группа не затронута
  const errs = validateForm(fields, { applicantType: 'Физическое лицо' }).errors;
  assert.ok(!('inn' in errs) && !('kpp' in errs));
});

test('скрытое поле очищается, в ответ попадают только видимые', () => {
  let v = { applicantType: 'Юридическое лицо', kpp: '123456789', companyName: 'ООО Ромашка', email: 'a@b.ru' };
  v = clearHidden(fields, { ...v, applicantType: 'Физическое лицо' });
  assert.equal('kpp' in v, false);
  assert.equal('companyName' in v, false);
  const out = collectAnswers(fields, v);
  assert.ok(!('kpp' in out) && !('inn' in out) && !('guardian' in out));
  assert.equal(out.applicantType, 'Физическое лицо');
});

test('цепочка: поле, зависящее от скрытого, тоже скрывается', () => {
  // age скрыт для юрлица → guardian (зависит от age) скрыт, даже если в значениях остался старый возраст
  const st = resolveFieldStates(fields, { applicantType: 'Юридическое лицо', status: 'Студент', age: '16' });
  assert.equal(st.age.visible, false);
  assert.equal(st.guardian.visible, false);
});

test('экспорт и загрузка сохраняют составные условия и группы', () => {
  const again = normalizeSchema(JSON.parse(JSON.stringify(exportSchema(schema))));
  assert.equal(again.fields.find((f) => f.id === 'guardian').conditions[0].and[0].field, 'age');
  assert.equal(again.fields.find((f) => f.id === 'companySection').type, 'section');
});

test('переименование и удаление поля обновляют условия «и»', () => {
  let s = initState(schema);
  s = builderReducer(s, { type: 'update', id: 'age', patch: { id: 'years' } });
  assert.equal(s.schema.fields.find((f) => f.id === 'guardian').conditions[0].and[0].field, 'years');
  s = builderReducer(s, { type: 'remove', id: 'years' });
  assert.deepEqual(s.schema.fields.find((f) => f.id === 'guardian').conditions[0].and, []);
});

test('экспорт кода учитывает составные условия, группы и очистку', () => {
  const rhf = EXPORTERS.rhf.build(schema);
  assert.match(rhf, /\(v\.status === "Студент"\) && \(v\.age != null && String\(v\.age\) !== '' && Number\(v\.age\) < 18\)/);
  assert.match(rhf, /\{\(v\.applicantType === "Юридическое лицо"\) && \(\n\s+<div/);
  const formik = EXPORTERS.formik.build(schema);
  assert.match(formik, /function ClearHidden/);
  assert.match(formik, /setFieldValue\("inn", '', false\)/);
  const vue = EXPORTERS.vee.build(schema);
  assert.match(vue, /watch\(values/);
  const js = JSON.parse(toJsonSchema(schema));
  assert.ok(!js.required.includes('inn'));
  assert.ok(js.allOf.some((r) => r.then?.required?.[0] === 'inn'));
  assert.ok(js.allOf.some((r) => r.if?.allOf && r.then?.required?.[0] === 'guardian'));
});
