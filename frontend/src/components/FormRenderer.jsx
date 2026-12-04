import { Fragment, useMemo, useState } from 'react';
import FieldControl from './FieldControl.jsx';
import { clearHidden, collectAnswers, sectionOf, validateForm } from '../lib/validation.js';

function initialValues(fields) {
  const v = {};
  for (const f of fields) if (f.defaultValue !== undefined) v[f.id] = f.defaultValue;
  return clearHidden(fields, v);
}

// Визуализатор: превращает JSON-схему в рабочую форму с проверкой и логикой «если — то».
export default function FormRenderer({ schema, onSubmit, serverErrors }) {
  const [values, setValues] = useState(() => initialValues(schema.fields));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const { errors, states, valid } = useMemo(() => validateForm(schema.fields, values), [schema.fields, values]);
  const groups = useMemo(() => sectionOf(schema.fields), [schema.fields]);

  // Новое значение → пересчёт правил; поля, которые скрылись, очищаются сразу
  const change = (id, v) => {
    setValues((old) => {
      const next = clearHidden(schema.fields, { ...old, [id]: v });
      const gone = Object.keys(old).filter((k) => k !== id && !(k in next));
      if (gone.length) setTouched((t) => { const c = { ...t }; gone.forEach((k) => delete c[k]); return c; });
      return next;
    });
  };
  const shown = (id) => (submitted || touched[id]) && (errors[id] || serverErrors?.[id]);
  const disableSubmit = busy || (schema.settings?.disableSubmitUntilValid && !valid);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) {
      const first = schema.fields.find((f) => errors[f.id]);
      document.getElementById(`f-${first?.id}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit?.(collectAnswers(schema.fields, values));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="rendered-form" onSubmit={handleSubmit} noValidate>
      <div className="form-head">
        <h2>{schema.title}</h2>
        {schema.description && <p className="muted">{schema.description}</p>}
      </div>
      <div className="field-grid">
        {schema.fields.map((f) => {
          const st = states[f.id];
          if (!st.visible) return null;
          return (
            <Fragment key={f.id}>
            {f.newLine && <div className="row-break" />}
            <div className={`cell appear${groups[f.id] ? ' in-section' : ''}`} style={{ '--w': f.width || 100 }}>
              <FieldControl
                field={f}
                value={values[f.id]}
                required={st.required}
                disabled={st.disabled}
                error={shown(f.id) || null}
                onChange={(v) => change(f.id, v)}
                onBlur={() => setTouched((t) => ({ ...t, [f.id]: true }))}
              />
            </div>
            </Fragment>
          );
        })}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={disableSubmit}
          title={disableSubmit && !busy ? 'Заполните обязательные поля без ошибок' : undefined}>
          {busy ? 'Отправка…' : schema.settings?.submitLabel || 'Отправить'}
        </button>
        {disableSubmit && !busy && <span className="muted small">Кнопка станет активной, когда форма заполнена верно</span>}
      </div>
    </form>
  );
}
