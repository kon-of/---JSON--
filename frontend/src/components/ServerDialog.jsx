import { useEffect, useRef, useState } from 'react';
import { api, getApiUrl, setApiUrl } from '../lib/api.js';

export default function ServerDialog({ onClose, onOpen }) {
  const [url, setUrl] = useState(getApiUrl());
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  const load = async () => {
    setError(null);
    setItems(null);
    try { setItems(await api.listSchemas()); } catch (e) { setError(e.message); setItems([]); }
  };
  useEffect(() => { load(); }, []);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Формы на сервере" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Формы на сервере</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <label className="prop-label" htmlFor="api-url">Адрес backend</label>
        <div className="row-gap">
          <input id="api-url" className="ctl ctl-sm" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="button" className="btn btn-sm" onClick={() => { setApiUrl(url); load(); }}>Подключить</button>
        </div>
        {error && <div className="banner banner-error">{error}</div>}
        {items === null && <p className="muted">Загрузка…</p>}
        {items && items.length === 0 && !error && <p className="muted">На сервере пока нет форм. Сохраните текущую кнопкой «На сервер».</p>}
        {items && items.length > 0 && (
          <ul className="server-list">
            {items.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onOpen(s.id)}>
                  <b>{s.title}</b>
                  <span className="muted small">{s.id} · полей: {s.fields} · ответов: {s.submissions}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
