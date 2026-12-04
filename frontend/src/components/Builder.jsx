import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, pointerWithin, rectIntersection, useSensor, useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import Palette from './Palette.jsx';
import Canvas from './Canvas.jsx';
import Properties from './Properties.jsx';
import FormRenderer from './FormRenderer.jsx';
import JsonPanel from './JsonPanel.jsx';
import CodePanel from './CodePanel.jsx';
import ServerDialog from './ServerDialog.jsx';
import { builderReducer, initState } from '../lib/store.js';
import { FIELD_TYPES, emptySchema, exampleSchema, exportSchema, normalizeSchema } from '../lib/schema.js';
import { downloadJson, readJsonFile, slugify } from '../lib/files.js';
import { api, shareLink } from '../lib/api.js';
import { saveToHistory } from '../lib/history.js';
import { formStyleVars } from '../lib/styles.js';
import Logo from './Logo.jsx';
import AppearanceDialog from './AppearanceDialog.jsx';
import TemplatesPage from './TemplatesPage.jsx';
import HistoryPage from './HistoryPage.jsx';
import FieldIcon from './FieldIcon.jsx';

const DRAFT_KEY = 'iss-forms:draft';
const DRAFT_HID_KEY = 'iss-forms:draft-history-id';

function readHid() {
  try { return localStorage.getItem(DRAFT_HID_KEY) || null; } catch { return null; }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return normalizeSchema(JSON.parse(raw));
  } catch { /* нет черновика или он битый */ }
  return exampleSchema();
}

// Для перетаскивания из палитры важнее, над каким полем указатель; для сортировки — ближайший центр
function collision(args) {
  if (args.active.data.current?.fromPalette) {
    const hits = pointerWithin(args);
    const field = hits.find((h) => h.id !== 'canvas');
    if (field) return [field];
    return hits.length ? hits : rectIntersection(args);
  }
  return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id !== 'canvas') });
}

const MODES = [['build', 'Конструктор'], ['preview', 'Предпросмотр'], ['json', 'JSON'], ['code', 'Код']];
// адаптивный предпросмотр: ширина «экрана» в px (null — вся ширина)
const DEVICES = [['mobile', 'Мобильный', 375], ['tablet', 'Планшет', 768], ['desktop', 'Десктоп', null]];

const VIEWS = [['build', 'Конструктор', '#/'], ['templates', 'Шаблоны', '#/templates'], ['history', 'Мои формы', '#/history']];

function SaveDialog({ initial, onSave, onClose }) {
  const [name, setName] = useState(initial);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" role="dialog" aria-modal="true" aria-label="Сохранить форму" onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()); }}>
        <div className="modal-head">
          <h2>Сохранить форму</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <label className="prop-label" htmlFor="save-name">Название</label>
        <input id="save-name" className="ctl" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
        <p className="muted small">Форма появится в разделе «Мои формы». Повторные сохранения обновляют её.</p>
        <div className="tpl-actions">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Сохранить</button>
        </div>
      </form>
    </div>
  );
}

export default function Builder({ view, appearance, incoming }) {
  const [state, dispatch] = useReducer(builderReducer, null, () => initState(loadDraft()));
  const { schema, selectedId } = state;
  const [mode, setMode] = useState('build');
  // на узких экранах панели выезжают поверх холста, поэтому по умолчанию закрыты
  const wide = () => window.innerWidth > 1000;
  const [leftOpen, setLeftOpen] = useState(wide);
  const [rightOpen, setRightOpen] = useState(wide);
  const [active, setActive] = useState(null);
  const [toast, setToast] = useState(null);
  const [serverOpen, setServerOpen] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const [historyId, setHistoryId] = useState(readHid);
  const [savedJson, setSavedJson] = useState(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [device, setDevice] = useState('desktop');
  const [menuOpen, setMenuOpen] = useState(false);

  const exported = useMemo(() => exportSchema(schema), [schema]);
  const exportedJson = useMemo(() => JSON.stringify(exported), [exported]);
  const dirty = savedJson !== exportedJson;

  useEffect(() => {
    try {
      if (historyId) localStorage.setItem(DRAFT_HID_KEY, historyId);
      else localStorage.removeItem(DRAFT_HID_KEY);
    } catch { /* ignore */ }
  }, [historyId]);

  // автосохранение черновика в браузере
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(exported)); } catch { /* ignore */ }
  }, [exported]);

  const notify = useCallback((text, kind = 'info', link) => {
    setToast({ text, kind, link, at: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.link ? 12000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const saveHistoryRef = useRef(null);
  // горячие клавиши
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); dispatch({ type: e.shiftKey ? 'redo' : 'undo' }); }
      else if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); dispatch({ type: 'redo' }); }
      else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveHistoryRef.current(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && selectedId && mode === 'build' && view === 'build') dispatch({ type: 'remove', id: selectedId });
      else if (e.key === 'Escape' && !typing && !document.querySelector('.modal-backdrop')) dispatch({ type: 'select', id: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [schema, selectedId, mode, view]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // на телефоне перетаскивание начинается после короткого удержания, иначе нельзя прокрутить холст
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active: a, over }) => {
    setActive(null);
    if (!over) return;
    const data = a.data.current;
    if (data?.fromPalette) {
      const idx = schema.fields.findIndex((f) => f.id === over.id);
      dispatch({ type: 'add', fieldType: data.fieldType, index: idx >= 0 ? idx : undefined });
      if (wide()) setRightOpen(true);
      return;
    }
    if (a.id !== over.id) {
      const to = schema.fields.findIndex((f) => f.id === over.id);
      if (to >= 0) dispatch({ type: 'move', id: a.id, to });
    }
  };

  const addFromPalette = (type) => {
    const idx = schema.fields.findIndex((f) => f.id === selectedId);
    dispatch({ type: 'add', fieldType: type, index: idx >= 0 ? idx + 1 : undefined });
    setMode('build');
    if (!wide()) { setLeftOpen(false); notify(`Добавлено: ${FIELD_TYPES[type].label}`, 'ok'); }
  };

  const openFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await readJsonFile(file);
      openSchema(data, `Открыт файл ${file.name}`);
      notify(`Форма «${data.title || file.name}» загружена из файла`, 'ok');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const saveFile = () => {
    downloadJson(exported, `${slugify(schema.title)}.json`);
    notify('Схема сохранена в файл', 'ok');
  };

  const doSaveHistory = (name) => {
    try {
      const next = { ...exported, title: name };
      const entry = saveToHistory({ entryId: historyId, name, schema: next });
      if (name !== schema.title) dispatch({ type: 'form', patch: { title: name } });
      setHistoryId(entry.id);
      setSavedJson(JSON.stringify(next));
      setSaveOpen(false);
      notify(`Сохранено в «Мои формы»: «${name}»`, 'ok');
    } catch (e) {
      notify(e.message, 'error');
    }
  };
  const saveHistory = () => (historyId ? doSaveHistory(schema.title) : setSaveOpen(true));

  // проверяем схему до загрузки: ошибка формата бросается здесь, а не при отрисовке
  const openSchema = (data, note, hid = null) => {
    const norm = normalizeSchema(data);
    dispatch({ type: 'load', schema: norm, note });
    setHistoryId(hid);
    setSavedJson(hid ? JSON.stringify(exportSchema(norm)) : null);
    setMode('build');
    window.location.hash = '#/';
  };

  // схема из Figma-плагина (#/import/...)
  useEffect(() => {
    if (!incoming) return;
    if (incoming.error) { notify(incoming.error, 'error'); window.location.hash = '#/'; return; }
    try {
      openSchema(incoming.schema, 'Импорт из Figma');
      notify(`Форма «${incoming.schema.title}» импортирована из Figma`, 'ok');
    } catch (e) {
      notify(`Импорт из Figma: ${e.message}`, 'error');
      window.location.hash = '#/';
    }
  }, [incoming]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveServer = async () => {
    setSaving(true);
    try {
      let id = schema.id;
      if (id) {
        try { await api.updateSchema(id, exported); } catch (e) { if (e.status === 404) id = null; else throw e; }
      }
      if (!id) {
        const res = await api.createSchema(exported);
        id = res.schema_id;
        dispatch({ type: 'meta', patch: { id } });
      }
      notify('Форма сохранена на сервере. Ссылка для заполнения:', 'ok', shareLink(id));
    } catch (e) {
      notify(`Не удалось сохранить: ${e.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openFromServer = async (id) => {
    try {
      const data = await api.getSchema(id);
      openSchema({ ...data, id }, `Открыта форма с сервера (${id})`);
      setServerOpen(false);
      notify(`Открыта форма «${data.title}»`, 'ok');
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const previewSubmit = async (answers) => {
    if (schema.id) {
      try {
        const res = await api.submit(schema.id, answers);
        setPreviewResult({ answers, note: `Ответ сохранён на сервере, № ${res.submission_id}` });
      } catch (e) {
        setPreviewResult({ answers, note: `Сервер не принял ответ: ${e.message}`, error: true });
      }
    } else {
      setPreviewResult({ answers, note: 'Форма ещё не сохранена на сервере — ответ показан только здесь.' });
    }
  };

  saveHistoryRef.current = saveHistory;

  const activeType = active?.data?.current?.fromPalette ? active.data.current.fieldType
    : schema.fields.find((f) => f.id === active?.id)?.type;

  return (
    <div className="app">
      <header className="topbar">
        <Logo />
        <nav className="views" aria-label="Разделы">
          {VIEWS.map(([k, l, href]) => (
            <a key={k} href={href} className={view === k ? 'on' : ''} aria-current={view === k ? 'page' : undefined}>{l}</a>
          ))}
        </nav>
        <button type="button" className="icon-btn menu-toggle" aria-label="Меню действий" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? '✕' : '☰'}</button>
        <div className={`actions${menuOpen ? ' open' : ''}`} onClick={(e) => { if (e.target.closest('button')) setMenuOpen(false); }}>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>Открыть файл</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={openFile} />
          <button type="button" className="btn btn-sm" onClick={saveFile}>Скачать файл</button>
          <span className="sep" />
          <button type="button" className="btn btn-sm" onClick={() => setServerOpen(true)}>С сервера</button>
          <button type="button" className="btn btn-sm" onClick={saveServer} disabled={saving}>{saving ? 'Сохраняю…' : 'На сервер'}</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={saveHistory} title="Сохранить в «Мои формы» (Ctrl+S)">
            Сохранить{dirty && <span className="dot" aria-label="есть несохранённые изменения" />}
          </button>
          <span className="sep" />
          <button type="button" className="btn btn-sm" onClick={() => setLookOpen(true)}>Стиль</button>
        </div>
      </header>
      {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />}

      {view === 'templates' && (
        <main className="page-scroll">
          <TemplatesPage onUse={(data, title) => { openSchema(data, `Шаблон «${title}»`); notify(`Шаблон «${title}» открыт в конструкторе`, 'ok'); }} />
        </main>
      )}
      {view === 'history' && (
        <main className="page-scroll">
          <HistoryPage currentId={historyId}
            onOpen={(item) => { openSchema(item.schema, `Открыта «${item.name}» из истории`, item.id); notify(`Открыта форма «${item.name}»`, 'ok'); }}
            onNew={() => openSchema(emptySchema(), 'Новая форма')} />
        </main>
      )}
      {view === 'build' && (
      <DndContext sensors={sensors} collisionDetection={collision} onDragStart={(e) => setActive(e.active)} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
        <div className="workspace">
          <nav className="rail" aria-label="Панели">
            <button type="button" className={leftOpen ? 'on' : ''} onClick={() => { setLeftOpen((v) => !v); if (!wide()) setRightOpen(false); }} title="Компоненты" aria-label="Компоненты"><span aria-hidden>▦</span><span className="rail-label">Компоненты</span></button>
            <button type="button" className={rightOpen ? 'on' : ''} onClick={() => { setRightOpen((v) => !v); if (!wide()) setLeftOpen(false); }} title="Свойства" aria-label="Свойства"><span aria-hidden>⚙</span><span className="rail-label">Свойства{selectedId && <span className="dot" />}</span></button>
            <a href="#/templates" title="Шаблоны форм" aria-label="Шаблоны"><span aria-hidden>★</span><span className="rail-label">Шаблоны</span></a>
          </nav>

          {mode === 'build' && (leftOpen || rightOpen) && <div className="sheet-backdrop" onClick={() => { setLeftOpen(false); setRightOpen(false); }} />}
          <Palette open={leftOpen && mode === 'build'} onClose={() => setLeftOpen(false)} onAdd={addFromPalette} />

          <main className="center">
            <div className="center-bar">
              <div className="modes" role="group" aria-label="Режим">
                {MODES.map(([k, l]) => (
                  <button type="button" key={k} className={mode === k ? 'on' : ''} aria-pressed={mode === k}
                    onClick={() => { setMode(k); setPreviewResult(null); setPreviewKey((n) => n + 1); }}>{l}</button>
                ))}
              </div>
              <button type="button" className="icon-btn" title="Отменить (Ctrl+Z)" aria-label="Отменить" disabled={!state.past.length} onClick={() => dispatch({ type: 'undo' })}>↶</button>
              <button type="button" className="icon-btn" title="Повторить (Ctrl+Y)" aria-label="Повторить" disabled={!state.future.length} onClick={() => dispatch({ type: 'redo' })}>↷</button>
              <button type="button" className="btn btn-sm" onClick={() => { if (confirmReset(schema)) openSchema(emptySchema(), 'Новая форма'); }}>Новая</button>
              <span className="center-status muted small">{historyId ? (dirty ? 'Есть несохранённые изменения' : 'Сохранено') : 'Черновик'}</span>
            </div>
            {mode === 'build' && <Canvas schema={schema} selectedId={selectedId} dispatch={dispatch} isDraggingNew={!!active?.data?.current?.fromPalette} />}
            {mode === 'preview' && (
              <div className="canvas-scroll">
                <div className="device-bar" role="group" aria-label="Размер экрана">
                  {DEVICES.map(([k, l, w]) => (
                    <button type="button" key={k} className={device === k ? 'on' : ''} aria-pressed={device === k} onClick={() => setDevice(k)}>
                      <span className={`dev-icon dev-${k}`} aria-hidden />{l}{w && <span className="muted small"> {w}px</span>}
                    </button>
                  ))}
                </div>
                <div className={`device-frame device-${device}`} style={{ '--dev-w': DEVICES.find((d) => d[0] === device)[2] ? `${DEVICES.find((d) => d[0] === device)[2]}px` : undefined }}>
                  <div className="canvas-card preview styled" style={formStyleVars(schema.style)}>
                    <FormRenderer key={previewKey} schema={schema} onSubmit={previewSubmit} />
                  </div>
                </div>
                {previewResult && (
                  <div className={`canvas-card result${previewResult.error ? ' bad' : ''}`}>
                    <div className="json-head">
                      <strong>{previewResult.note}</strong>
                      <button type="button" className="btn btn-sm" onClick={() => downloadJson(previewResult.answers, `${slugify(schema.title)}-answers.json`)}>Скачать ответы</button>
                    </div>
                    <pre>{JSON.stringify(previewResult.answers, null, 2)}</pre>
                  </div>
                )}
              </div>
            )}
            {mode === 'json' && <JsonPanel json={exported} log={state.log} />}
            {mode === 'code' && <CodePanel schema={schema} />}
          </main>

          <Properties schema={schema} selectedId={selectedId} dispatch={dispatch} open={rightOpen && mode === 'build'} onClose={() => setRightOpen(false)} />
        </div>

        <DragOverlay dropAnimation={{ duration: 180 }}>
          {activeType ? <div className="drag-chip"><FieldIcon type={activeType} />{FIELD_TYPES[activeType].label}</div> : null}
        </DragOverlay>
      </DndContext>
      )}

      {saveOpen && <SaveDialog initial={schema.title} onSave={doSaveHistory} onClose={() => setSaveOpen(false)} />}
      {lookOpen && <AppearanceDialog appearance={appearance} onClose={() => setLookOpen(false)} />}
      {serverOpen && <ServerDialog onClose={() => setServerOpen(false)} onOpen={openFromServer} />}

      {toast && (
        <div className={`toast toast-${toast.kind}`} role="status" key={toast.at}>
          <span>{toast.text}</span>
          {toast.link && <a href={toast.link} target="_blank" rel="noreferrer">{toast.link}</a>}
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={() => setToast(null)}>✕</button>
        </div>
      )}
    </div>
  );
}

function confirmReset(schema) {
  // eslint-disable-next-line no-alert
  return schema.fields.length === 0 || window.confirm('Начать новую форму? Текущую можно вернуть кнопкой «Отменить».');
}
