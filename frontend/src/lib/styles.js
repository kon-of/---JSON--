// Стили оформления: пресеты сайта и стиль формы.
import { useEffect, useState } from 'react';

// Каждый пресет задаёт 4 базовых цвета; остальные оттенки CSS вычисляет сам (color-mix).
export const SITE_PRESETS = {
  mono: {
    name: 'Чёрно-белый',
    light: { accent: '#111111', bg: '#f2f2f2', panel: '#ffffff', text: '#111111' },
    dark: { accent: '#f5f5f5', bg: '#0d0d0d', panel: '#171717', text: '#f2f2f2' },
  },
  indigo: {
    name: 'Индиго',
    light: { accent: '#4f46e5', bg: '#f3f4f8', panel: '#ffffff', text: '#1d2030' },
    dark: { accent: '#8b85ff', bg: '#12141c', panel: '#1a1d28', text: '#e8e9f0' },
  },
  ocean: {
    name: 'Океан',
    light: { accent: '#0b6bcb', bg: '#eef4f9', panel: '#ffffff', text: '#0f2233' },
    dark: { accent: '#5aa9f0', bg: '#0b1620', panel: '#13202c', text: '#e2edf6' },
  },
  emerald: {
    name: 'Изумруд',
    light: { accent: '#0f7b5f', bg: '#eff6f3', panel: '#ffffff', text: '#11261f' },
    dark: { accent: '#43c59e', bg: '#0c1713', panel: '#14221d', text: '#e3f1eb' },
  },
  sunset: {
    name: 'Закат',
    light: { accent: '#c2410c', bg: '#fbf4ef', panel: '#ffffff', text: '#2a1a12' },
    dark: { accent: '#fb8a4c', bg: '#1a120e', panel: '#241a15', text: '#f6e9e1' },
  },
};

export const FONTS = {
  system: { name: 'Системный', css: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  serif: { name: 'С засечками', css: "Georgia, 'Times New Roman', serif" },
  mono: { name: 'Моноширинный', css: "ui-monospace, Menlo, Consolas, monospace" },
  rounded: { name: 'Округлый', css: "'Trebuchet MS', 'Segoe UI', sans-serif" },
};

function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Чёрный или белый текст на акцентном цвете — что контрастнее
export function textOn(hex) {
  const L = luminance(hex);
  return (1.05) / (L + 0.05) >= (L + 0.05) / 0.05 ? '#ffffff' : '#111111';
}

export function isDark(hex) {
  return luminance(hex) < 0.2;
}

// CSS-переменные стиля формы: { accent, background, text, font, radius }
export function formStyleVars(style) {
  if (!style) return undefined;
  const vars = {};
  if (style.accent) { vars['--accent'] = style.accent; vars['--accent-text'] = textOn(style.accent); }
  if (style.background) { vars['--panel'] = style.background; vars['--surface'] = style.background; }
  if (style.text) vars['--text'] = style.text;
  if (style.font) vars.fontFamily = FONTS[style.font]?.css || `${style.font}, system-ui, sans-serif`;
  if (style.radius != null) vars['--radius'] = `${style.radius}px`;
  if (style.background) vars.colorScheme = isDark(style.background) ? 'dark' : 'light';
  return vars;
}

export function presetAsFormStyle(key) {
  const p = SITE_PRESETS[key]?.light;
  return p ? { preset: key, accent: p.accent, background: p.panel, text: p.text, font: 'system', radius: 10 } : null;
}

const KEY = 'iss-forms:appearance';
const DEFAULTS = { preset: 'mono', mode: 'light' };

function read() {
  try {
    const { preset, mode } = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { preset: SITE_PRESETS[preset] ? preset : DEFAULTS.preset, mode: ['light', 'dark', 'auto'].includes(mode) ? mode : DEFAULTS.mode };
  } catch {
    return DEFAULTS;
  }
}

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

// Оформление всего сайта: пресет и светлая/тёмная тема
export function useAppearance() {
  const [state, setState] = useState(read);
  const [sysDark, setSysDark] = useState(systemDark);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const on = (e) => setSysDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const dark = state.mode === 'dark' || (state.mode === 'auto' && sysDark);

  useEffect(() => {
    const root = document.documentElement;
    const c = (SITE_PRESETS[state.preset] || SITE_PRESETS.mono)[dark ? 'dark' : 'light'];
    root.style.setProperty('--accent', c.accent);
    root.style.setProperty('--accent-text', textOn(c.accent));
    root.style.setProperty('--bg', c.bg);
    root.style.setProperty('--panel', c.panel);
    root.style.setProperty('--surface', c.panel);
    root.style.setProperty('--text', c.text);
    root.style.colorScheme = dark ? 'dark' : 'light';
    root.dataset.mode = dark ? 'dark' : 'light';
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим */ }
  }, [state, dark]);

  const set = (patch) => setState((s) => ({ ...s, ...patch }));
  return { ...state, dark, set };
}
