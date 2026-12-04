import { useEffect, useState } from 'react';
import {
  ACTIONS, CONTENT_TYPES, SECTION_ACTIONS, FIELD_TYPES, IMAGE_FORMATS, OPERATORS, PASSWORD_CONTENT_TYPES, SIZES, VALUELESS_OPERATORS, WIDTHS,
} from '../lib/schema.js';
import { checkPattern, validateValue } from '../lib/validation.js';
import FormStyleSection from './FormStyleSection.jsx';

const PATTERN_PRESETS = [
  { label: 'Телефон +7', pattern: '\\+7\\d{10}', message: 'Формат: +7XXXXXXXXXX' },
  { label: 'Индекс', pattern: '\\d{6}', message: 'Индекс — 6 цифр' },
  { label: 'ИНН', pattern: '\\d{10}|\\d{12}', message: 'ИНН — 10 или 12 цифр' },
  { label: 'Латиница', pattern: '[A-Za-z]+', message: 'Только латинские буквы' },
];

function Row({ label, children, hint }) {
  return (
    <div className="prop-row">
      <span className="prop-label">{label}</span>
      <div className="prop-ctl">{children}</div>
      {hint && <div className="prop-hint">{hint}</div>}
    </div>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function NumInput({ value, onChange, ...rest }) {
  return (
    <input type="number" className="ctl ctl-sm" value={value ?? ''} {...rest}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
  );
}

// Поле «ключ» обновляем только при корректном и уникальном значении
function IdInput({ field, fields, onCommit }) {
  const [draft, setDraft] = useState(field.id);
  useEffect(() => setDraft(field.id), [field.id]);
  const bad = !/^[A-Za-z_][A-Za-z0-9_]*$/.test(draft) ? 'Латиница, цифры и _, не с цифры'
    : fields.some((f) => f.id === draft && f !== field) ? 'Такой ключ уже есть' : null;
  return (
    <>
      <input className={`ctl ctl-sm${bad ? ' ctl-error' : ''}`} value={draft} onChange={(e) => setDraft(e.target.value)}
        onBlur={() => (bad ? setDraft(field.id) : draft !== field.id && onCommit(draft))}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      {bad && <div className="prop-hint err">{bad}</div>}
    </>
  );
}

function GeneralTab({ field, fields, index, set, dispatch }) {
  const meta = FIELD_TYPES[field.type];
  return (
    <>
      <div className="prop-section">Основное</div>
      <Row label="Ключ" hint="Имя поля в JSON-ответе"><IdInput field={field} fields={fields} onCommit={(id) => set({ id })} /></Row>
      <Row label={meta.input ? 'Подпись' : 'Текст'}>
        {field.type === 'paragraph'
          ? <textarea className="ctl ctl-sm" rows={3} value={field.label} onChange={(e) => set({ label: e.target.value })} />
          : <input className="ctl ctl-sm" value={field.label} onChange={(e) => set({ label: e.target.value })} />}
      </Row>
      {meta.input && field.type !== 'checkbox' && field.type !== 'date' && (
        <Row label="Подсказка в поле"><input className="ctl ctl-sm" value={field.placeholder || ''} onChange={(e) => set({ placeholder: e.target.value })} /></Row>
      )}
      {field.type === 'section' && (
        <p className="muted small">Группа объединяет все элементы ниже — до следующей группы. Правила на вкладке «Логика» показывают или скрывают всю группу сразу. Группа без названия и без правил просто завершает предыдущую.</p>
      )}
      {(meta.input || field.type === 'section') && <Row label="Пояснение"><input className="ctl ctl-sm" value={field.help || ''} onChange={(e) => set({ help: e.target.value })} /></Row>}
      {meta.input && <Row label="Обязательное"><Toggle label="Обязательное" checked={!!field.required} onChange={(v) => set({ required: v })} /></Row>}
      {field.type === 'select' && (
        <Row label="Варианты" hint="Каждый вариант с новой строки">
          <textarea className="ctl ctl-sm" rows={4} value={(field.options || []).join('\n')}
            onChange={(e) => set({ options: e.target.value.split('\n') })}
            onBlur={(e) => set({ options: [...new Set(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))] })} />
        </Row>
      )}

      <div className="prop-section">Размер и положение</div>
      <Row label="Ширина">
        <div className="seg">
          {WIDTHS.map((w) => (
            <button type="button" key={w} className={field.width === w ? 'on' : ''} onClick={() => set({ width: w })}>{w === 33 ? '⅓' : w === 66 ? '⅔' : `${w}%`}</button>
          ))}
        </div>
      </Row>
      <Row label="Размер">
        <div className="seg">
          {Object.entries(SIZES).map(([k, l]) => (
            <button type="button" key={k} className={(field.size || 'md') === k ? 'on' : ''} onClick={() => set({ size: k })}>{l}</button>
          ))}
        </div>
      </Row>
      <Row label="С новой строки"><Toggle label="С новой строки" checked={!!field.newLine} onChange={(v) => set({ newLine: v })} /></Row>
      <Row label="Позиция">
        <div className="pos">
          <button type="button" className="btn btn-sm" disabled={index === 0} onClick={() => dispatch({ type: 'move', id: field.id, to: 0 })}>⇤</button>
          <button type="button" className="btn btn-sm" disabled={index === 0} onClick={() => dispatch({ type: 'move', id: field.id, to: index - 1 })}>↑</button>
          <span>{index + 1} из {fields.length}</span>
          <button type="button" className="btn btn-sm" disabled={index === fields.length - 1} onClick={() => dispatch({ type: 'move', id: field.id, to: index + 1 })}>↓</button>
          <button type="button" className="btn btn-sm" disabled={index === fields.length - 1} onClick={() => dispatch({ type: 'move', id: field.id, to: fields.length - 1 })}>⇥</button>
        </div>
      </Row>
    </>
  );
}

function ValidationTab({ field, set }) {
  const r = field.rules || {};
  const setRule = (patch) => set({ rules: { ...r, ...patch } });
  const [sample, setSample] = useState('');
  const t = field.type;
  if (!FIELD_TYPES[t].input) return <p className="muted pad">У элементов оформления нет проверки.</p>;
  const textual = ['text', 'textarea', 'password', 'email'].includes(t);
  const patternErr = checkPattern(r.pattern);
  const sampleErr = sample === '' ? null : validateValue(field, t === 'number' ? Number(sample) : sample, false);

  if (t === 'image') {
    const formats = r.formats || [];
    const toggle = (f) => setRule({ formats: formats.includes(f) ? formats.filter((x) => x !== f) : [...formats, f] });
    return (
      <>
        <div className="prop-section">Файл</div>
        <Row label="Форматы" hint={formats.length ? null : 'Не выбрано — подойдёт любой из списка'}>
          <div className="seg">
            {Object.keys(IMAGE_FORMATS).map((f) => (
              <button type="button" key={f} aria-pressed={formats.includes(f)} className={formats.includes(f) ? 'on' : ''} onClick={() => toggle(f)}>{f.toUpperCase()}</button>
            ))}
          </div>
        </Row>
        <Row label="Макс. размер, МБ"><NumInput min={0.1} step={0.5} value={r.maxSizeMb} onChange={(v) => setRule({ maxSizeMb: v })} /></Row>
        <Row label="Текст ошибки"><input className="ctl ctl-sm" value={r.errorMessage || ''} placeholder="Сообщение по умолчанию" onChange={(e) => setRule({ errorMessage: e.target.value || undefined })} /></Row>
      </>
    );
  }

  return (
    <>
      <div className="prop-section">Ограничения</div>
      {textual && (
        <>
          <Row label="Мин. символов"><NumInput min={0} value={r.minLength} onChange={(v) => setRule({ minLength: v })} /></Row>
          <Row label="Макс. символов"><NumInput min={1} value={r.maxLength} onChange={(v) => setRule({ maxLength: v })} /></Row>
        </>
      )}
      {(t === 'text' || t === 'textarea' || t === 'password') && (
        <Row label={t === 'password' ? 'Состав пароля' : 'Допустимые символы'}>
          <select className="ctl ctl-sm" value={r.contentType || 'any'} onChange={(e) => setRule({ contentType: e.target.value })}>
            {Object.entries(t === 'password' ? PASSWORD_CONTENT_TYPES : CONTENT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Row>
      )}
      {t === 'number' && (
        <>
          <Row label="Минимум"><NumInput value={r.min} onChange={(v) => setRule({ min: v })} /></Row>
          <Row label="Максимум"><NumInput value={r.max} onChange={(v) => setRule({ max: v })} /></Row>
        </>
      )}
      {t === 'date' && (
        <>
          <Row label="Не раньше"><input type="date" className="ctl ctl-sm" value={r.minDate || ''} onChange={(e) => setRule({ minDate: e.target.value || undefined })} /></Row>
          <Row label="Не позже"><input type="date" className="ctl ctl-sm" value={r.maxDate || ''} onChange={(e) => setRule({ maxDate: e.target.value || undefined })} /></Row>
        </>
      )}
      {(textual || t === 'number') && (
        <>
          <div className="prop-section">Регулярное выражение</div>
          <Row label="Шаблон" hint={patternErr ? `Ошибка в выражении: ${patternErr}` : 'Значение целиком должно совпасть с шаблоном'}>
            <input className={`ctl ctl-sm mono${patternErr ? ' ctl-error' : ''}`} value={r.pattern || ''} placeholder="например \d{6}" onChange={(e) => setRule({ pattern: e.target.value || undefined })} />
          </Row>
          <div className="chips">
            {PATTERN_PRESETS.map((p) => (
              <button type="button" key={p.label} className="chip" onClick={() => setRule({ pattern: p.pattern, errorMessage: p.message })}>{p.label}</button>
            ))}
          </div>
        </>
      )}
      <Row label="Текст ошибки"><input className="ctl ctl-sm" value={r.errorMessage || ''} placeholder="Сообщение по умолчанию" onChange={(e) => setRule({ errorMessage: e.target.value || undefined })} /></Row>

      {t !== 'checkbox' && t !== 'select' && (
        <>
          <div className="prop-section">Проверить значение</div>
          <input className="ctl ctl-sm" type={t === 'date' ? 'date' : 'text'} value={sample} placeholder="Введите пример" onChange={(e) => setSample(e.target.value)} />
          {sample !== '' && <div className={`test-result ${sampleErr ? 'bad' : 'good'}`}>{sampleErr || 'Значение подходит ✓'}</div>}
        </>
      )}
    </>
  );
}

// Одно условие: поле, оператор, значение
function ClauseEditor({ c, sources, fields, onChange, lead }) {
  const src = fields.find((f) => f.id === c.field);
  const ops = src?.type === 'checkbox' ? ['checked', 'unchecked'] : Object.keys(OPERATORS).filter((o) => o !== 'checked' && o !== 'unchecked');
  return (
    <>
      <div className="rule-line"><b>{lead}</b>
        <select className="ctl ctl-sm" value={c.field} onChange={(e) => onChange({ field: e.target.value })}>
          {!src && <option value="">— поле удалено —</option>}
          {sources.map((f) => <option key={f.id} value={f.id}>{f.label || f.id}</option>)}
        </select>
      </div>
      <div className="rule-line">
        <select className="ctl ctl-sm" value={c.operator} onChange={(e) => onChange({ operator: e.target.value })}>
          {ops.map((o) => <option key={o} value={o}>{OPERATORS[o]}</option>)}
        </select>
        {!VALUELESS_OPERATORS.includes(c.operator) && (src?.type === 'select'
          ? (
            <select className="ctl ctl-sm" value={c.value ?? ''} onChange={(e) => onChange({ value: e.target.value })}>
              <option value="">—</option>
              {(src.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          )
          : <input className="ctl ctl-sm" value={c.value ?? ''} placeholder="значение" onChange={(e) => onChange({ value: e.target.value })} />)}
      </div>
    </>
  );
}

function LogicTab({ field, fields, set }) {
  const isSection = field.type === 'section';
  const sources = fields.filter((f) => f.id !== field.id && FIELD_TYPES[f.type].input);
  const conds = field.conditions || [];
  const actions = isSection ? SECTION_ACTIONS : Object.keys(ACTIONS);
  const update = (i, patch) => set({ conditions: conds.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const blank = () => ({ field: sources[0]?.id || '', operator: 'equals', value: '' });
  const add = () => set({ conditions: [...conds, { ...blank(), action: 'show' }] });
  const setAnd = (i, and) => {
    const { and: _old, ...rest } = conds[i];
    set({ conditions: conds.map((c, j) => (j === i ? (and.length ? { ...rest, and } : rest) : c)) });
  };

  if (!sources.length) return <p className="muted pad">Добавьте на холст ещё одно поле ввода, чтобы настроить правило «если — то».</p>;
  return (
    <>
      <p className="muted small pad-b">
        Правила срабатывают в готовой форме и в предпросмотре. {isSection ? 'Группа' : 'Поле'} с правилом «показать» скрыто, пока условие не выполнено.
        Кнопка «+ И» добавляет ещё одно условие: правило сработает, только если выполнены все. Значение скрытого поля очищается и не попадает в ответ.
      </p>
      {conds.map((c, i) => {
        const and = c.and || [];
        return (
          <div className="rule" key={i}>
            <ClauseEditor c={c} sources={sources} fields={fields} lead="Если" onChange={(patch) => update(i, patch)} />
            {and.map((a, k) => (
              <div className="rule-and" key={k}>
                <ClauseEditor c={a} sources={sources} fields={fields} lead="и"
                  onChange={(patch) => setAnd(i, and.map((x, m) => (m === k ? { ...x, ...patch } : x)))} />
                <button type="button" className="btn btn-sm" onClick={() => setAnd(i, and.filter((_, m) => m !== k))}>Убрать условие</button>
              </div>
            ))}
            <div className="rule-line">
              <button type="button" className="btn btn-sm" onClick={() => setAnd(i, [...and, blank()])}>+ И</button>
            </div>
            <div className="rule-line"><b>то</b>
              <select className="ctl ctl-sm" value={c.action} onChange={(e) => update(i, { action: e.target.value })}>
                {actions.map((k) => <option key={k} value={k}>{isSection ? ACTIONS[k].replace('поле', 'группу') : ACTIONS[k]}</option>)}
              </select>
              <button type="button" className="icon-btn danger" aria-label="Удалить правило" onClick={() => set({ conditions: conds.filter((_, j) => j !== i) })}>✕</button>
            </div>
          </div>
        );
      })}
      <button type="button" className="btn btn-sm btn-wide" onClick={add}>+ Добавить правило</button>
    </>
  );
}

function FormSettings({ schema, dispatch }) {
  const s = schema.settings || {};
  const setS = (patch) => dispatch({ type: 'form', patch: { settings: { ...s, ...patch } } });
  return (
    <div className="side-body">
      <p className="muted small pad-b">Выберите элемент на холсте, чтобы настроить его свойства, проверку и логику.</p>
      <div className="prop-section">Форма</div>
      <Row label="Название"><input className="ctl ctl-sm" value={schema.title} onChange={(e) => dispatch({ type: 'form', patch: { title: e.target.value } })} /></Row>
      <Row label="Описание"><textarea className="ctl ctl-sm" rows={2} value={schema.description || ''} onChange={(e) => dispatch({ type: 'form', patch: { description: e.target.value } })} /></Row>
      <Row label="Текст кнопки"><input className="ctl ctl-sm" value={s.submitLabel || ''} onChange={(e) => setS({ submitLabel: e.target.value })} /></Row>
      <Row label="Кнопка неактивна, пока есть ошибки">
        <Toggle label="Кнопка неактивна, пока есть ошибки" checked={!!s.disableSubmitUntilValid} onChange={(v) => setS({ disableSubmitUntilValid: v })} />
      </Row>
      <FormStyleSection style={schema.style || null} onChange={(style) => dispatch({ type: 'form', patch: { style: style || undefined } })} />
      <div className="prop-section">Статистика</div>
      <p className="muted small">Элементов: {schema.fields.length}, с правилами: {schema.fields.filter((f) => f.conditions?.length).length}</p>
    </div>
  );
}

const TABS = [['general', 'Свойства'], ['validation', 'Валидация'], ['logic', 'Логика']];

export default function Properties({ schema, selectedId, dispatch, open, onClose }) {
  const [tab, setTab] = useState('general');
  const fields = schema.fields;
  const index = fields.findIndex((f) => f.id === selectedId);
  const field = fields[index];
  const set = (patch) => dispatch({ type: 'update', id: field.id, patch });

  return (
    <aside className={`side side-right${open ? ' open' : ''}`} aria-label="Свойства">
      <div className="side-inner">
        <div className="side-head">
          <h2>{field ? 'Свойства поля' : 'Настройки формы'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Скрыть панель">✕</button>
        </div>
        {field ? (
          <>
            <div className="crumbs">Форма / <b>{FIELD_TYPES[field.type].label}</b></div>
            <div className="tabs" role="tablist">
              {TABS.map(([k, l]) => (
                <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                  {l}{k === 'logic' && field.conditions?.length ? ` (${field.conditions.length})` : ''}
                </button>
              ))}
            </div>
            <div className="side-body" key={field.id + tab}>
              {tab === 'general' && <GeneralTab field={field} fields={fields} index={index} set={set} dispatch={dispatch} />}
              {tab === 'validation' && <ValidationTab field={field} set={set} />}
              {tab === 'logic' && <LogicTab field={field} fields={fields} set={set} />}
            </div>
          </>
        ) : <FormSettings schema={schema} dispatch={dispatch} />}
      </div>
    </aside>
  );
}
