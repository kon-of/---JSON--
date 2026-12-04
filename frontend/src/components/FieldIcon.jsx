import { FIELD_TYPES } from '../lib/schema.js';

// Значок типа поля. Для даты — нарисованный календарь вместо эмодзи,
// чтобы он был в цвет интерфейса и одинаково выглядел на всех ОС.
function CalendarIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
      <rect x="2" y="3" width="12" height="11" rx="2" />
      <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
      <path d="M5 9h.01M8 9h.01M11 9h.01M5 11.5h.01M8 11.5h.01" strokeWidth="1.8" />
    </svg>
  );
}

export default function FieldIcon({ type }) {
  return (
    <span className="palette-icon" aria-hidden="true">
      {type === 'date' ? <CalendarIcon /> : FIELD_TYPES[type]?.icon}
    </span>
  );
}
