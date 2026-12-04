import { useEffect, useState } from 'react';
import FormRenderer from './FormRenderer.jsx';
import { api } from '../lib/api.js';
import { normalizeSchema } from '../lib/schema.js';
import { formStyleVars } from '../lib/styles.js';
import Logo from './Logo.jsx';

// Страница для того, кто заполняет форму: #/form/<id> — фронтенд забирает JSON с сервера и рисует форму
export default function FillPage({ id, appearance }) {
  const [schema, setSchema] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const [serverErrors, setServerErrors] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    api.getSchema(id).then((s) => setSchema(normalizeSchema(s))).catch((e) => setError(e.message));
  }, [id]);

  const submit = async (answers) => {
    setSubmitError(null);
    try {
      const res = await api.submit(id, answers);
      setDone(res.submission_id);
    } catch (e) {
      if (e.details?.errors) setServerErrors(e.details.errors);
      setSubmitError(e.message);
    }
  };

  return (
    <div className="fill-page">
      <header className="fill-top">
        <Logo />
        <button type="button" className="btn btn-sm" onClick={() => appearance.set({ mode: appearance.dark ? 'light' : 'dark' })}>
          {appearance.dark ? '☀ Светлая тема' : '☾ Тёмная тема'}
        </button>
      </header>
      <main className="fill-main">
        {error && <div className="banner banner-error">Не удалось загрузить форму: {error}</div>}
        {!error && !schema && <p className="muted">Загрузка формы…</p>}
        {done && (
          <div className="card success">
            <h2>Спасибо! Ответ отправлен</h2>
            <p className="muted">Номер ответа: <code>{done}</code></p>
            <button type="button" className="btn" onClick={() => { setDone(null); setServerErrors(null); }}>Заполнить ещё раз</button>
          </div>
        )}
        {schema && !done && (
          <div className="card styled" style={formStyleVars(schema.style)}>
            {submitError && <div className="banner banner-error">{submitError}</div>}
            <FormRenderer schema={schema} onSubmit={submit} serverErrors={serverErrors} />
          </div>
        )}
      </main>
    </div>
  );
}
