import { useState } from 'react';
import { FONTS, SITE_PRESETS, presetAsFormStyle } from '../lib/styles.js';
import { api } from '../lib/api.js';

// «Хамелеон»: стиль самой формы — пресет, свои цвета или копия стиля сайта заказчика
export default function FormStyleSection({ style, onChange }) {
  const [url, setUrl] = useState(style?.source || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const s = style || {};
  const kind = !style ? 'site' : s.preset && SITE_PRESETS[s.preset] ? s.preset : 'custom';
  const set = (patch) => onChange({ ...presetAsFormStyle('mono'), ...s, preset: undefined, ...patch });

  const clone = async () => {
    if (!url.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.cloneStyle(url.trim());
      onChange({ accent: res.accent, background: res.background, text: res.text, font: res.font || 'system', radius: res.radius ?? 10, source: res.source });
      setMsg({ ok: true, text: `Стиль скопирован с ${new URL(res.source).hostname}` });
    } catch (e) {
      setMsg({ ok: false, text: e.status === 0 ? 'Клонирование работает через backend — запустите его и проверьте адрес в окне «С сервера».' : e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="prop-section">Стиль формы</div>
      <div className="prop-row">
        <span className="prop-label">Оформление</span>
        <select className="ctl ctl-sm" value={kind} onChange={(e) => {
          const v = e.target.value;
          if (v === 'site') onChange(null);
          else if (v === 'custom') set({});
          else onChange(presetAsFormStyle(v));
        }}>
          <option value="site">Как у сайта</option>
          {Object.entries(SITE_PRESETS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
          <option value="custom">Свой / скопированный</option>
        </select>
      </div>
      {style && (
        <>
          <div className="color-row">
            {[['accent', 'Акцент'], ['background', 'Фон'], ['text', 'Текст']].map(([k, l]) => (
              <label key={k} className="color-pick">
                <input type="color" value={s[k] || '#000000'} onChange={(e) => set({ [k]: e.target.value })} />
                <span>{l}</span>
              </label>
            ))}
          </div>
          <div className="prop-row">
            <span className="prop-label">Шрифт</span>
            <select className="ctl ctl-sm" value={s.font || 'system'} onChange={(e) => set({ font: e.target.value })}>
              {Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}
              {s.font && !FONTS[s.font] && <option value={s.font}>{s.font} (с сайта)</option>}
            </select>
          </div>
          <div className="prop-row">
            <span className="prop-label">Скругление, px</span>
            <input type="number" min={0} max={32} className="ctl ctl-sm" value={s.radius ?? 10} onChange={(e) => set({ radius: Math.max(0, Math.min(32, Number(e.target.value) || 0)) })} />
          </div>
        </>
      )}
      <div className="prop-section">Скопировать стиль сайта</div>
      <div className="row-gap">
        <input className="ctl ctl-sm" value={url} placeholder="https://isands.ru" aria-label="Адрес сайта" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && clone()} />
        <button type="button" className="btn btn-sm" disabled={busy || !url.trim()} onClick={clone}>{busy ? '…' : 'Скопировать'}</button>
      </div>
      {msg && <div className={`test-result ${msg.ok ? 'good' : 'bad'}`}>{msg.text}</div>}
      <p className="muted small">Берём с сайта акцентный цвет, фон, цвет текста, шрифт и скругление кнопок.</p>
    </>
  );
}
