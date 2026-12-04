import { useEffect, useState } from 'react';
import Builder from './components/Builder.jsx';
import FillPage from './components/FillPage.jsx';
import { useAppearance } from './lib/styles.js';

// Маршруты: #/ — конструктор, #/templates — шаблоны, #/history — мои формы, #/form/<id> — заполнение,
// #/import/<base64url JSON> — открыть схему, переданную из Figma-плагина
function decodeImport(data) {
  try {
    const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { schema: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { error: 'Не удалось прочитать данные из ссылки импорта' };
  }
}

function parseHash() {
  const h = window.location.hash;
  const imp = h.match(/^#\/import\/([A-Za-z0-9_-]+)/);
  if (imp) return { page: 'build', incoming: { ...decodeImport(imp[1]), at: Date.now() } };
  const m = h.match(/^#\/form\/([^/?#]+)/);
  if (m) return { page: 'fill', id: decodeURIComponent(m[1]) };
  if (h.startsWith('#/templates')) return { page: 'templates' };
  if (h.startsWith('#/history')) return { page: 'history' };
  return { page: 'build' };
}

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const appearance = useAppearance();
  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  if (route.page === 'fill') return <FillPage id={route.id} appearance={appearance} />;
  return <Builder view={route.page} appearance={appearance} incoming={route.incoming} />;
}
