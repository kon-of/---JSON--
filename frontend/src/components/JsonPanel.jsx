import { useState } from 'react';

function time(ts) {
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// «Синхронизация»: живой JSON-контракт и журнал изменений рядом с холстом
export default function JsonPanel({ json, log }) {
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(json, null, 2);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* нет доступа */ }
  };
  return (
    <div className="json-view">
      <section className="json-code">
        <div className="json-head">
          <h3>JSON-контракт</h3>
          <button type="button" className="btn btn-sm" onClick={copy}>{copied ? 'Скопировано ✓' : 'Копировать'}</button>
        </div>
        <pre>{text}</pre>
      </section>
      <section className="json-log">
        <h3>Журнал изменений</h3>
        {log.length === 0 ? <p className="muted small">Пока изменений нет.</p> : (
          <ol>
            {log.map((e, i) => (
              <li key={`${e.at}-${i}`} className={/^Удалено/.test(e.text) ? 'del' : /^Добавлено|^Скопировано/.test(e.text) ? 'add' : 'upd'}>
                <time>{time(e.at)}</time> {e.text}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
