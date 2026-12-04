import { useDraggable } from '@dnd-kit/core';
import { FIELD_TYPES, PALETTE_GROUPS } from '../lib/schema.js';
import FieldIcon from './FieldIcon.jsx';

function PaletteItem({ type, index, onAdd }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${type}`,
    data: { fromPalette: true, fieldType: type },
  });
  const meta = FIELD_TYPES[type];
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`palette-item${isDragging ? ' is-dragging' : ''}`}
      style={{ '--i': index }}
      onClick={() => onAdd(type)}
      title="Перетащите на холст или нажмите, чтобы добавить"
      {...listeners}
      {...attributes}
    >
      <FieldIcon type={type} />
      <span>{meta.label}</span>
    </button>
  );
}

export default function Palette({ open, onClose, onAdd }) {
  let i = 0;
  return (
    <aside className={`side side-left${open ? ' open' : ''}`} aria-label="Компоненты" aria-hidden={!open}>
      <div className="side-inner">
        <div className="side-head">
          <h2>Компоненты</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Скрыть панель">✕</button>
        </div>
        <div className="side-body">
          {PALETTE_GROUPS.map((g) => (
            <section key={g.id} className="palette-group">
              <h3>{g.label}</h3>
              <div className="palette-grid">
                {Object.entries(FIELD_TYPES)
                  .filter(([, m]) => m.group === g.id)
                  .map(([type]) => <PaletteItem key={type} type={type} index={i++} onAdd={onAdd} />)}
              </div>
            </section>
          ))}
          <p className="hint">Нажмите на элемент, чтобы добавить его, или перетащите на холст. Порядок полей меняется перетаскиванием (на телефоне — удерживайте палец).</p>
        </div>
      </div>
    </aside>
  );
}
