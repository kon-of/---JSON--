import { useState } from 'react';
import { duplicateInHistory, listHistory, removeFromHistory, renameInHistory } from '../lib/history.js';
import { downloadJson, slugify } from '../lib/files.js';

function when(ts) {
  return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function Row({ item, current, onOpen, refresh }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [confirm, setConfirm] = useState(false);
  const commit = () => {
    const n = name.trim();
    if (n && n !== item.name) renameInHistory(item.id, n);
    else setName(item.name);
    setEditing(false);
    refresh();
  };
  return (
    <li className={`hist-row appear${current ? ' current' : ''}`}>
      <div className="hist-main">
        {editing ? (
          <input className="ctl ctl-sm" value={name} autoFocus aria-label="Название формы" onChange={(e) => setName(e.target.value)}
            onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setName(item.name); setEditing(false); } }} />
        ) : (
          <button type="button" className="hist-name" onClick={() => onOpen(item)}>{item.name}</button>
        )}
        <span className="muted small">
          {item.schema.fields.length} эл. · сохранено {when(item.savedAt)} · версий: {item.versions}
          {item.schema.id && <> · на сервере: <code>{item.schema.id}</code></>}
          {current && <b> · открыта сейчас</b>}
        </span>
      </div>
      <div className="hist-actions">
        {confirm ? (
          <>
            <span className="small">Удалить?</span>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => { removeFromHistory(item.id); refresh(); }}>Да</button>
            <button type="button" className="btn btn-sm" onClick={() => setConfirm(false)}>Нет</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpen(item)}>Открыть</button>
            <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>Переименовать</button>
            <button type="button" className="btn btn-sm" onClick={() => { duplicateInHistory(item.id); refresh(); }}>Копия</button>
            <button type="button" className="btn btn-sm" onClick={() => downloadJson(item.schema, `${slugify(item.name)}.json`)}>Скачать</button>
            <button type="button" className="icon-btn danger" aria-label={`Удалить «${item.name}»`} onClick={() => setConfirm(true)}>✕</button>
          </>
        )}
      </div>
    </li>
  );
}

// История форм: всё, что сохранено кнопкой «Сохранить», с названиями
export default function HistoryPage({ currentId, onOpen, onNew }) {
  const [items, setItems] = useState(listHistory);
  const [q, setQ] = useState('');
  const refresh = () => setItems(listHistory());
  const shown = items.filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Мои формы</h1>
          <p className="muted">Формы, сохранённые в этом браузере. Название можно поменять в любой момент.</p>
        </div>
        <div className="row-gap">
          <input className="ctl ctl-sm" placeholder="Поиск по названию" aria-label="Поиск" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="btn btn-sm btn-primary" onClick={onNew}>+ Новая форма</button>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="empty-drop">
          <strong>Здесь пока пусто</strong>
          <span>Нажмите «Сохранить» в конструкторе — форма появится в этом списке.</span>
        </div>
      ) : (
        <ul className="hist-list">
          {shown.map((x) => <Row key={x.id} item={x} current={x.id === currentId} onOpen={onOpen} refresh={refresh} />)}
          {shown.length === 0 && <li className="muted">Ничего не найдено.</li>}
        </ul>
      )}
    </div>
  );
}
