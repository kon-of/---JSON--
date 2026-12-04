import { useMemo, useState } from 'react';
import { EXPORTERS, componentName } from '../lib/codegen.js';

function save(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Экспорт в готовый код под выбранный стек
export default function CodePanel({ schema }) {
  const [kind, setKind] = useState('rhf');
  const [copied, setCopied] = useState(false);
  const ex = EXPORTERS[kind];
  const code = useMemo(() => ex.build(schema), [ex, schema]);
  const filename = `${componentName(schema.title)}.${ex.ext}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* нет доступа */ }
  };

  return (
    <div className="code-view">
      <div className="code-head">
        <div className="seg" role="tablist" aria-label="Стек">
          {Object.entries(EXPORTERS).map(([k, e]) => (
            <button type="button" role="tab" key={k} aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{e.label}</button>
          ))}
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-sm" onClick={copy}>{copied ? 'Скопировано ✓' : 'Копировать'}</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => save(code, filename)}>Скачать {filename}</button>
        </div>
      </div>
      {ex.install && <div className="code-install"><span className="muted small">Установка:</span> <code>{ex.install}</code></div>}
      <pre className="code-block"><code>{code}</code></pre>
    </div>
  );
}
