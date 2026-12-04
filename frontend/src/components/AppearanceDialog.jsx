import { useEffect, useRef } from 'react';
import { SITE_PRESETS } from '../lib/styles.js';

export default function AppearanceDialog({ appearance, onClose }) {
  const { preset, mode, set } = appearance;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Оформление" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Оформление сайта</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>

        <h3 className="modal-sub">Стиль</h3>
        <div className="swatches">
          {Object.entries(SITE_PRESETS).map(([key, p]) => (
            <button type="button" key={key} className={`swatch${preset === key ? ' on' : ''}`} aria-pressed={preset === key} onClick={() => set({ preset: key })}>
              <span className="swatch-colors" aria-hidden>
                <i style={{ background: p.light.accent }} /><i style={{ background: p.light.bg }} /><i style={{ background: p.dark.panel }} />
              </span>
              {p.name}
            </button>
          ))}
        </div>

        <h3 className="modal-sub">Тема</h3>
        <div className="seg seg-wide">
          {[['light', '☀ Светлая'], ['dark', '☾ Тёмная'], ['auto', 'Как в системе']].map(([k, l]) => (
            <button type="button" key={k} className={mode === k ? 'on' : ''} aria-pressed={mode === k} onClick={() => set({ mode: k })}>{l}</button>
          ))}
        </div>

      </div>
    </div>
  );
}
