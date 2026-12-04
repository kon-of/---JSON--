import { Fragment } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import FieldControl from './FieldControl.jsx';
import { formStyleVars } from '../lib/styles.js';
import { FIELD_TYPES } from '../lib/schema.js';
import { sectionOf } from '../lib/validation.js';

function CanvasField({ field, index, total, selected, dispatch, inSection }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id, data: { field } });
  const style = {
    '--w': field.width || 100,
    transform: CSS.Translate.toString(transform),
    transition,
  };
  const hasLogic = (field.conditions || []).length > 0;
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`cell canvas-cell${inSection ? ' in-section' : ''}${selected ? ' selected' : ''}${isDragging ? ' dragging' : ''}`}
      onClick={(e) => { e.stopPropagation(); dispatch({ type: 'select', id: field.id }); }}
    >
      <div className="cell-toolbar" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tb-drag" aria-label="Перетащить" {...listeners} {...attributes}>⠿ {FIELD_TYPES[field.type].label}</button>
        {hasLogic && <span className="tb-badge" title="У поля есть условия «если — то»">если→то</span>}
        <button type="button" aria-label="Выше" disabled={index === 0} onClick={() => dispatch({ type: 'move', id: field.id, to: index - 1 })}>↑</button>
        <button type="button" aria-label="Ниже" disabled={index === total - 1} onClick={() => dispatch({ type: 'move', id: field.id, to: index + 1 })}>↓</button>
        <button type="button" aria-label="Копировать" onClick={() => dispatch({ type: 'duplicate', id: field.id })}>⧉</button>
        <button type="button" aria-label="Удалить" className="danger" onClick={() => dispatch({ type: 'remove', id: field.id })}>✕</button>
      </div>
      <div className="cell-body" {...listeners}>
        <FieldControl field={field} required={field.required} inert />
      </div>
    </div>
  );
}

export default function Canvas({ schema, selectedId, dispatch, isDraggingNew }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });
  const fields = schema.fields;
  const groups = sectionOf(fields);
  return (
    <div className="canvas-scroll" onClick={() => dispatch({ type: 'select', id: null })}>
      <div ref={setNodeRef} className={`canvas-card styled${isOver ? ' over' : ''}${isDraggingNew ? ' accepting' : ''}`} style={formStyleVars(schema.style)}>
        <div className="form-head" onClick={(e) => e.stopPropagation()}>
          <input className="title-input" value={schema.title} aria-label="Название формы"
            onChange={(e) => dispatch({ type: 'form', patch: { title: e.target.value } })} />
          <input className="desc-input" value={schema.description || ''} placeholder="Описание формы (необязательно)" aria-label="Описание формы"
            onChange={(e) => dispatch({ type: 'form', patch: { description: e.target.value } })} />
        </div>
        <SortableContext items={fields.map((f) => f.id)} strategy={rectSortingStrategy}>
          <div className="field-grid">
            {fields.map((f, i) => (
              <Fragment key={f.id}>
                {f.newLine && i > 0 && <div className="row-break" />}
                <CanvasField field={f} inSection={Boolean(groups[f.id])} index={i} total={fields.length} selected={f.id === selectedId} dispatch={dispatch} />
              </Fragment>
            ))}
          </div>
        </SortableContext>
        {fields.length === 0 && (
          <div className="empty-drop">
            <div className="empty-icon" aria-hidden>⇣</div>
            <strong>Перетащите элементы сюда</strong>
            <span>или нажмите на элемент в панели слева</span>
          </div>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-primary" tabIndex={-1}>{schema.settings?.submitLabel || 'Отправить'}</button>
        </div>
      </div>
    </div>
  );
}
