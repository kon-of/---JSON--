// Состояние конструктора: схема + выбранное поле + история (отмена/повтор) + журнал изменений.
import { createField, FIELD_TYPES, normalizeSchema } from './schema.js';

const HISTORY_LIMIT = 50;

export function initState(schema) {
  return { schema, selectedId: null, past: [], future: [], log: [] };
}

function arrayMove(arr, from, to) {
  const copy = arr.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function withHistory(state, schema, logText) {
  const entry = logText ? [{ text: logText, at: Date.now() }] : [];
  return {
    ...state,
    schema,
    past: [...state.past, state.schema].slice(-HISTORY_LIMIT),
    future: [],
    log: [...entry, ...state.log].slice(0, 100),
  };
}

const name = (f) => `«${f.label || f.id}»`;

export function builderReducer(state, action) {
  const { schema } = state;
  const fields = schema.fields;
  switch (action.type) {
    case 'select':
      return { ...state, selectedId: action.id };

    case 'add': {
      const field = createField(action.fieldType, fields);
      const index = action.index ?? fields.length;
      const next = [...fields.slice(0, index), field, ...fields.slice(index)];
      return { ...withHistory(state, { ...schema, fields: next }, `Добавлено: ${FIELD_TYPES[field.type].label}`), selectedId: field.id };
    }

    case 'update': {
      const old = fields.find((f) => f.id === action.id);
      if (!old) return state;
      const updated = { ...old, ...action.patch };
      let next = fields.map((f) => (f.id === action.id ? updated : f));
      // при смене ключа поля обновляем ссылки в условиях
      if (action.patch.id && action.patch.id !== old.id) {
        next = next.map((f) => ({
          ...f,
          conditions: (f.conditions || []).map((c) => {
            const ren = (x) => (x.field === old.id ? { ...x, field: updated.id } : x);
            return c.and ? { ...ren(c), and: c.and.map(ren) } : ren(c);
          }),
        }));
      }
      const s = withHistory(state, { ...schema, fields: next }, `Изменено: ${name(updated)}`);
      // подряд идущие правки одного поля склеиваем в одну запись журнала
      if (state.log[0]?.text === s.log[0].text) s.log = s.log.slice(1);
      return { ...s, selectedId: updated.id };
    }

    case 'remove': {
      const f = fields.find((x) => x.id === action.id);
      if (!f) return state;
      const next = fields
        .filter((x) => x.id !== action.id)
        .map((x) => ({
          ...x,
          conditions: (x.conditions || [])
            .filter((c) => c.field !== action.id)
            .map((c) => (c.and ? { ...c, and: c.and.filter((a) => a.field !== action.id) } : c)),
        }));
      return { ...withHistory(state, { ...schema, fields: next }, `Удалено: ${name(f)}`), selectedId: null };
    }

    case 'duplicate': {
      const i = fields.findIndex((x) => x.id === action.id);
      if (i < 0) return state;
      const copy = { ...structuredClone(fields[i]), id: createField(fields[i].type, fields).id };
      copy.label = `${copy.label} (копия)`;
      const next = [...fields.slice(0, i + 1), copy, ...fields.slice(i + 1)];
      return { ...withHistory(state, { ...schema, fields: next }, `Скопировано: ${name(fields[i])}`), selectedId: copy.id };
    }

    case 'move': {
      const from = fields.findIndex((x) => x.id === action.id);
      const to = action.to;
      if (from < 0 || to < 0 || to >= fields.length || from === to) return state;
      return withHistory(state, { ...schema, fields: arrayMove(fields, from, to) }, `Перемещено: ${name(fields[from])}`);
    }

    case 'form': {
      const s = withHistory(state, { ...schema, ...action.patch }, 'Изменены настройки формы');
      if (state.log[0]?.text === s.log[0].text) s.log = s.log.slice(1);
      return s;
    }

    case 'meta': // служебные данные (id на сервере) — без истории
      return { ...state, schema: { ...schema, ...action.patch } };

    case 'load':
      return { ...withHistory(state, normalizeSchema(action.schema), action.note || 'Загружена форма'), selectedId: null };

    case 'undo': {
      if (!state.past.length) return state;
      const prev = state.past[state.past.length - 1];
      return {
        ...state,
        schema: prev,
        past: state.past.slice(0, -1),
        future: [state.schema, ...state.future],
        selectedId: prev.fields.some((f) => f.id === state.selectedId) ? state.selectedId : null,
        log: [{ text: 'Отмена действия', at: Date.now() }, ...state.log],
      };
    }
    case 'redo': {
      if (!state.future.length) return state;
      const [nextSchema, ...rest] = state.future;
      return {
        ...state,
        schema: nextSchema,
        past: [...state.past, state.schema],
        future: rest,
        selectedId: nextSchema.fields.some((f) => f.id === state.selectedId) ? state.selectedId : null,
        log: [{ text: 'Повтор действия', at: Date.now() }, ...state.log],
      };
    }
    default:
      return state;
  }
}
