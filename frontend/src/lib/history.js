// История форм: сохранённые в этом браузере формы с названиями.
const KEY = 'iss-forms:history';
const LIMIT = 100;

export function listHistory() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

function write(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, LIMIT)));
    return true;
  } catch {
    return false; // переполнено хранилище или приватный режим
  }
}

function newId() {
  return `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// Сохраняет форму; если entryId уже есть в истории — обновляет запись и поднимает её наверх
export function saveToHistory({ entryId, name, schema }) {
  const items = listHistory();
  const old = items.find((x) => x.id === entryId);
  const entry = {
    id: old?.id || newId(),
    name: name || schema.title || 'Без названия',
    createdAt: old?.createdAt || Date.now(),
    savedAt: Date.now(),
    versions: (old?.versions || 0) + 1,
    schema,
  };
  const ok = write([entry, ...items.filter((x) => x.id !== entry.id)]);
  if (!ok) throw new Error('Не хватает места в браузере: удалите старые формы из истории');
  return entry;
}

export function renameInHistory(id, name) {
  write(listHistory().map((x) => (x.id === id ? { ...x, name, schema: { ...x.schema, title: name } } : x)));
}

export function removeFromHistory(id) {
  write(listHistory().filter((x) => x.id !== id));
}

export function duplicateInHistory(id) {
  const items = listHistory();
  const src = items.find((x) => x.id === id);
  if (!src) return;
  const { id: _serverId, ...schema } = src.schema;
  write([{ ...src, id: newId(), name: `${src.name} (копия)`, createdAt: Date.now(), savedAt: Date.now(), versions: 1, schema: { ...schema, title: `${src.name} (копия)` } }, ...items]);
}
