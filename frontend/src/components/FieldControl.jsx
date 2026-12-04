import { useRef, useState } from 'react';
import { IMAGE_FORMATS } from '../lib/schema.js';

function ImageInput({ field, value, onChange, common, error, inert }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  const r = field.rules || {};
  const formats = r.formats?.length ? r.formats : Object.keys(IMAGE_FORMATS);
  const accept = formats.map((f) => IMAGE_FORMATS[f]).join(',');
  const hint = `${formats.map((f) => f.toUpperCase()).join(', ')}${r.maxSizeMb ? `, до ${r.maxSizeMb} МБ` : ''}`;

  const read = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange?.({ name: file.name, type: file.type, size: file.size, dataUrl: reader.result });
    reader.readAsDataURL(file);
  };

  if (value?.dataUrl) {
    return (
      <div className={`img-preview${error ? ' ctl-error' : ''}`}>
        <img src={value.dataUrl} alt={value.name} />
        <div className="img-meta">
          <span className="img-name">{value.name}</span>
          <span className="muted small">{value.size < 1024 ? `${value.size} Б` : value.size < 1048576 ? `${Math.round(value.size / 1024)} КБ` : `${(value.size / 1048576).toFixed(1)} МБ`}</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Убрать изображение" disabled={common.disabled} onClick={() => onChange?.(null)}>✕</button>
      </div>
    );
  }
  return (
    <div
      className={`img-drop ctl-${field.size || 'md'}${over ? ' over' : ''}${error ? ' ctl-error' : ''}${common.disabled ? ' disabled' : ''}`}
      onDragOver={(e) => { if (inert) return; e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (inert) return; e.preventDefault(); setOver(false); read(e.dataTransfer.files?.[0]); }}
    >
      <span className="img-drop-icon" aria-hidden>▣</span>
      <span>{field.placeholder || 'Перетащите изображение или'} <button type="button" className="link-btn" tabIndex={inert ? -1 : undefined} disabled={common.disabled} onClick={() => ref.current?.click()}>выберите файл</button></span>
      <span className="muted small">{hint}</span>
      <input ref={ref} {...common} type="file" accept={accept} hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

// Отрисовка одного элемента формы. Используется и на холсте конструктора, и в готовой форме.
export default function FieldControl({ field, value, onChange, onBlur, error, required, disabled, inert }) {
  const id = `f-${field.id}`;
  const sizeCls = `ctl ctl-${field.size || 'md'}${error ? ' ctl-error' : ''}`;
  const common = {
    id,
    name: field.id,
    disabled: disabled || undefined,
    onBlur,
    tabIndex: inert ? -1 : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-err` : field.help ? `${id}-help` : undefined,
  };
  const r = field.rules || {};

  if (field.type === 'heading') {
    return <h3 className={`fc-heading fc-${field.size || 'md'}`}>{field.label}</h3>;
  }
  if (field.type === 'section') {
    return (
      <div className="fc-section">
        {field.label && <h3 className="fc-heading fc-md">{field.label}</h3>}
        {field.help && <div className="fc-help">{field.help}</div>}
      </div>
    );
  }
  if (field.type === 'paragraph') {
    return <p className="fc-paragraph">{field.label}</p>;
  }

  let control;
  switch (field.type) {
    case 'textarea':
      control = (
        <textarea {...common} className={sizeCls} placeholder={field.placeholder} rows={field.size === 'lg' ? 6 : field.size === 'sm' ? 2 : 4}
          maxLength={r.maxLength || undefined} value={value ?? ''} onChange={(e) => onChange?.(e.target.value)} readOnly={inert} />
      );
      break;
    case 'select':
      control = (
        <select {...common} className={sizeCls} value={value ?? ''} onChange={(e) => onChange?.(e.target.value)}>
          <option value="">{field.placeholder || '— выберите —'}</option>
          {(field.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case 'image':
      control = <ImageInput field={field} value={value} onChange={onChange} common={common} error={error} inert={inert} />;
      break;
    case 'checkbox':
      return (
        <div className="fc-check-wrap">
          <label className="fc-check">
            <input {...common} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange?.(e.target.checked)} />
            <span>{field.label}{required && <span className="req" aria-hidden> *</span>}</span>
          </label>
          {field.help && !error && <div className="fc-help" id={`${id}-help`}>{field.help}</div>}
          {error && <div className="fc-error" id={`${id}-err`} role="alert">{error}</div>}
        </div>
      );
    default: {
      const type = { number: 'number', email: 'email', password: 'password', date: 'date' }[field.type] || 'text';
      const extra = {};
      if (field.type === 'number') { extra.min = r.min ?? undefined; extra.max = r.max ?? undefined; }
      if (field.type === 'date') { extra.min = r.minDate || undefined; extra.max = r.maxDate || undefined; }
      if (r.maxLength && field.type !== 'number') extra.maxLength = r.maxLength;
      if (r.contentType === 'digits') extra.inputMode = 'numeric';
      control = (
        <input {...common} {...extra} type={type} className={sizeCls} placeholder={field.placeholder}
          autoComplete={field.type === 'password' ? 'new-password' : undefined}
          value={value ?? ''} readOnly={inert} onChange={(e) => onChange?.(e.target.value)} />
      );
    }
  }

  return (
    <div className="fc">
      <label className="fc-label" htmlFor={id}>
        {field.label}{required && <span className="req" aria-hidden> *</span>}
      </label>
      {control}
      {field.help && !error && <div className="fc-help" id={`${id}-help`}>{field.help}</div>}
      {error && <div className="fc-error" id={`${id}-err`} role="alert">{error}</div>}
    </div>
  );
}
