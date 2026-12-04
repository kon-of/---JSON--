import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builderReducer, initState } from './store.js';
import { emptySchema } from './schema.js';

test('добавление, перенос, переименование, удаление, отмена', () => {
  let s = initState(emptySchema());
  s = builderReducer(s, { type: 'add', fieldType: 'select' });
  s = builderReducer(s, { type: 'add', fieldType: 'text' });
  const [sel, txt] = s.schema.fields;
  s = builderReducer(s, { type: 'update', id: txt.id, patch: { conditions: [{ field: sel.id, operator: 'equals', value: 'Другое', action: 'show' }] } });
  s = builderReducer(s, { type: 'update', id: sel.id, patch: { id: 'role' } });
  assert.equal(s.schema.fields[1].conditions[0].field, 'role');
  s = builderReducer(s, { type: 'move', id: txt.id, to: 0 });
  assert.equal(s.schema.fields[0].id, txt.id);
  s = builderReducer(s, { type: 'remove', id: 'role' });
  assert.equal(s.schema.fields.length, 1);
  assert.equal(s.schema.fields[0].conditions.length, 0);
  s = builderReducer(s, { type: 'undo' });
  assert.equal(s.schema.fields.length, 2);
});
