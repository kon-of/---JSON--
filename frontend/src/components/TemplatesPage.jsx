import { useEffect, useMemo, useState } from 'react';
import FormRenderer from './FormRenderer.jsx';
import FieldIcon from './FieldIcon.jsx';
import { CATEGORIES, TEMPLATES } from '../lib/templates.js';
import { FIELD_TYPES } from '../lib/schema.js';

const PAGE_SIZE = 6;

// Каталог шаблонов: категории, поиск и постраничное листание.
export default function TemplatesPage({ onUse }) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [preview, setPreview] = useState(null);
  const built = useMemo(() => Object.fromEntries(TEMPLATES.map((t) => [t.id, t.build()])), []);
  const counts = useMemo(() => {
    const c = { all: TEMPLATES.length };
    for (const t of TEMPLATES) c[t.category] = (c[t.category] || 0) + 1;
    return c;
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = TEMPLATES.filter((t) => (cat === 'all' || t.category === cat)
    && (!q || `${t.title} ${t.description} ${built[t.id].fields.map((f) => f.label).join(' ')}`.toLowerCase().includes(q)));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => { setPage(0); }, [cat, q]);

  const go = (p) => {
    setPage(Math.max(0, Math.min(pages - 1, p)));
    document.querySelector('.page-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Листание стрелками клавиатуры, если фокус не в поле ввода и не открыт предпросмотр.
  useEffect(() => {
    const onKey = (e) => {
      if (preview || e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowRight') go(current + 1);
      if (e.key === 'ArrowLeft') go(current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Шаблоны форм</h1>
          <p className="muted">{TEMPLATES.length} готовых форм. Возьмите любую и доработайте её в конструкторе.</p>
        </div>
        <input
          type="search"
          className="ctl tpl-search"
          placeholder="Поиск: отпуск, заказ, опрос…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Поиск шаблонов"
        />
      </div>
      <div className="tpl-cats" role="tablist" aria-label="Категории">
        {[['all', 'Все'], ...Object.entries(CATEGORIES)].map(([k, l]) => (
          <button type="button" role="tab" key={k} aria-selected={cat === k} className={`tpl-chip${cat === k ? ' on' : ''}`} onClick={() => setCat(k)}>
            {l} <span className="tpl-chip-count">{counts[k] || 0}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="muted tpl-empty">Ничего не нашлось. Попробуйте другой запрос или категорию.</p>}

      <div className="card-grid" key={`${cat}-${q}-${current}`}>
        {shown.map((t, i) => {
          const s = built[t.id];
          const inputs = s.fields.filter((f) => FIELD_TYPES[f.type].input);
          return (
            <article key={t.id} className="tpl-card appear" style={{ animationDelay: `${i * 40}ms` }}>
              <span className="tpl-cat">{CATEGORIES[t.category]}</span>
              <h2>{t.title}</h2>
              <p className="muted">{t.description}</p>
              <ul className="tpl-fields">
                {inputs.slice(0, 4).map((f) => <li key={f.id}><FieldIcon type={f.type} />{f.label}</li>)}
                {inputs.length > 4 && <li className="muted">и ещё {inputs.length - 4}</li>}
              </ul>
              <div className="tpl-actions">
                <button type="button" className="btn btn-sm" onClick={() => setPreview(t)}>Посмотреть</button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onUse(t.build(), t.title)}>Использовать</button>
              </div>
            </article>
          );
        })}
      </div>

      {pages > 1 && (
        <nav className="pager" aria-label="Страницы каталога">
          <button type="button" className="btn btn-sm" onClick={() => go(current - 1)} disabled={current === 0} aria-label="Предыдущая страница">← Назад</button>
          {Array.from({ length: pages }, (_, p) => (
            <button type="button" key={p} className={`pager-num${p === current ? ' on' : ''}`} onClick={() => go(p)} aria-current={p === current ? 'page' : undefined} aria-label={`Страница ${p + 1}`}>{p + 1}</button>
          ))}
          <button type="button" className="btn btn-sm" onClick={() => go(current + 1)} disabled={current === pages - 1} aria-label="Следующая страница">Вперёд →</button>
          <span className="muted small pager-info">{current * PAGE_SIZE + 1}–{current * PAGE_SIZE + shown.length} из {filtered.length}</span>
        </nav>
      )}

      {preview && (
        <div className="modal-backdrop" onClick={() => setPreview(null)}>
          <div className="modal modal-wide" role="dialog" aria-modal="true" aria-label={preview.title} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="muted small">Предпросмотр шаблона</span>
              <button type="button" className="icon-btn" onClick={() => setPreview(null)} aria-label="Закрыть">✕</button>
            </div>
            <FormRenderer schema={built[preview.id]} onSubmit={() => {}} />
            <div className="tpl-actions">
              <button type="button" className="btn btn-primary" onClick={() => onUse(preview.build(), preview.title)}>Использовать шаблон</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
