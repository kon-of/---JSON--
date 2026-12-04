// ISANDS Forms — плагин Figma: выделенный фрейм с инпутами → стартовая JSON-схема для конструктора.
// Логика преобразования (convert) не зависит от Figma и проверяется тестами: node --test figma-plugin/*.test.js

/* ---------- словарь: по имени слоя или компонента угадываем тип поля ---------- */
var TYPE_RULES = [
  ['image', /(upload|file|image|photo|avatar|загруз|файл|изображ|фото|картин)/i],
  ['password', /(password|парол|pin\b|пин-?код)/i],
  ['email', /(e-?mail|почт)/i],
  ['date', /(date|calendar|дат[аеыу]\b|календар|рожден)/i],
  ['number', /(number|numeric|amount|count|age|число|количеств|сумм|стаж|возраст)/i],
  ['select', /(select|dropdown|combo|picker|выпада|список|выбор|селект)/i],
  ['checkbox', /(checkbox|check-box|toggle|switch|флажок|чекбокс|галоч|согласи)/i],
  ['textarea', /(textarea|text area|multiline|comment|message|многострочн|комментар|сообщени|о себе)/i],
  ['text', /(input|text ?field|textfield|field|инпут|поле|ввод)/i],
];
var BUTTON_RE = /(button|btn|submit|кнопк|отправ)/i;
var HEADING_RE = /(heading|title|header|h[1-3]\b|заголов)/i;
var LABEL_RE = /(label|caption|подпис|лейбл)/i;
var PLACEHOLDER_RE = /(placeholder|hint|value|подсказ)/i;
var EXPLICIT_RE = /^\s*\[(text|textarea|number|email|password|date|select|checkbox|image|heading|paragraph)\]\s*(.*)$/i;
var WIDTHS = [25, 33, 50, 66, 75, 100];

var RU = 'а:a б:b в:v г:g д:d е:e ё:e ж:zh з:z и:i й:y к:k л:l м:m н:n о:o п:p р:r с:s т:t у:u ф:f х:h ц:ts ч:ch ш:sh щ:sch ъ: ы:y ь: э:e ю:yu я:ya';
var TRANSLIT = {};
RU.split(' ').forEach(function (p) { var kv = p.split(':'); TRANSLIT[kv[0]] = kv[1]; });

function toId(label, taken, type) {
  var latin = String(label || '').toLowerCase().split('').map(function (c) { return TRANSLIT[c] !== undefined ? TRANSLIT[c] : c; }).join('');
  var words = latin.split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; }).slice(0, 3);
  var id = words.map(function (w, i) { return i ? w[0].toUpperCase() + w.slice(1) : w; }).join('');
  if (!id || /^[0-9]/.test(id)) id = type + (id ? '_' + id : '');
  var base = id;
  var n = 2;
  while (taken[id]) { id = base + n; n += 1; }
  taken[id] = true;
  return id;
}

function guessType(name) {
  var m = EXPLICIT_RE.exec(name || '');
  if (m) return m[1].toLowerCase();
  for (var i = 0; i < TYPE_RULES.length; i++) if (TYPE_RULES[i][1].test(name || '')) return TYPE_RULES[i][0];
  return null;
}

function texts(node, out) {
  out = out || [];
  if (node.type === 'TEXT' && node.visible !== false && String(node.characters || '').trim()) out.push(node);
  (node.children || []).forEach(function (c) { if (c.visible !== false) texts(c, out); });
  return out;
}

function nearestWidth(pct) {
  var best = 100;
  WIDTHS.forEach(function (w) { if (Math.abs(w - pct) < Math.abs(best - pct)) best = w; });
  return best;
}

// Похож ли узел на «коробку» поля ввода: рамка или заливка, высота как у инпута
function looksLikeBox(n) {
  if (['FRAME', 'INSTANCE', 'COMPONENT', 'RECTANGLE', 'GROUP'].indexOf(n.type) < 0) return false;
  if (n.height < 24 || n.height > 80 || n.width < 100) return false;
  return Boolean(n.hasStroke || n.hasFill);
}

/* ---------- главное преобразование ---------- */
// root — упрощённое дерево: { type, name, x, y, width, height, characters, fontSize, hasStroke, hasFill, componentName, visible, children }
// Координаты x/y — относительно выделенного фрейма.
function convert(root) {
  var used = {}; // текстовые узлы, уже ставшие подписью/подсказкой
  var found = [];

  function mark(t) { used[t.id] = true; }

  function walk(node, parentLabelHint) {
    if (node.visible === false) return;
    var name = (node.componentName ? node.componentName + ' / ' : '') + (node.name || '');
    var explicit = EXPLICIT_RE.exec(node.name || '');
    var type = node.type === 'TEXT' ? null : guessType(name);
    if (type === 'heading' || type === 'paragraph') {
      var t0 = texts(node)[0];
      found.push({ kind: type, node: node, text: explicit && explicit[2] ? explicit[2] : t0 ? t0.characters : node.name });
      texts(node).forEach(mark);
      return;
    }
    if (!type && node.type !== 'TEXT' && BUTTON_RE.test(name) && node.height <= 80) {
      var bt = texts(node)[0];
      found.push({ kind: 'button', node: node, text: bt ? bt.characters : '' });
      texts(node).forEach(mark);
      return;
    }
    if (!type && looksLikeBox(node) && texts(node).length <= 2 && !(node.children || []).some(function (c) { return guessType(c.name) || looksLikeBox(c); })) {
      type = 'text';
    }
    if (type) {
      // generic: тип «текст» угадан только по виду; уточним его по подписи («Пароль» → password)
      found.push({ kind: 'field', type: type, generic: type === 'text' && !explicit, node: node, explicitLabel: explicit ? explicit[2] : '' });
      return; // внутренности поля разбираем ниже
    }
    (node.children || []).forEach(function (c) { walk(c, parentLabelHint); });
  }
  (root.children || []).forEach(function (c) { walk(c); });

  // все текстовые узлы фрейма — кандидаты в подписи
  var allTexts = texts(root);

  var fields = [];
  var taken = {};
  var submitLabel = null;

  found.forEach(function (f) {
    if (f.kind === 'button') { if (!submitLabel && f.text) submitLabel = f.text.trim(); return; }
    if (f.kind === 'heading' || f.kind === 'paragraph') {
      fields.push({ type: f.kind, label: String(f.text || '').trim(), box: f.node });
      return;
    }
    var n = f.node;
    var inner = texts(n);
    var label = f.explicitLabel || '';
    var placeholder = '';
    // подпись внутри компонента: слой с именем label
    inner.forEach(function (t) {
      if (!label && LABEL_RE.test(t.name)) { label = t.characters; mark(t); }
    });
    var rest = inner.filter(function (t) { return !used[t.id]; });
    // для флажка текст внутри — это подпись
    if (f.type === 'checkbox' && !label && rest.length) { label = rest[0].characters; mark(rest[0]); rest = rest.slice(1); }
    var ph = rest.filter(function (t) { return PLACEHOLDER_RE.test(t.name); })[0] || rest[0];
    if (ph && f.type !== 'checkbox' && f.type !== 'image') { placeholder = ph.characters; mark(ph); }
    var options = [];
    if (f.type === 'select') {
      rest.filter(function (t) { return !used[t.id]; }).forEach(function (t) { options.push(t.characters.trim()); mark(t); });
    }
    inner.forEach(mark);
    // подпись снаружи: ближайший текст над полем или слева от него
    if (!label) {
      var best = null;
      var bestD = Infinity;
      allTexts.forEach(function (t) {
        if (used[t.id]) return;
        var above = t.y + t.height <= n.y + 4 && n.y - (t.y + t.height) < 40 && t.x < n.x + n.width && t.x + t.width > n.x - 4;
        var left = t.x + t.width <= n.x + 4 && n.x - (t.x + t.width) < 160 && Math.abs((t.y + t.height / 2) - (n.y + n.height / 2)) < n.height / 2 + 4;
        if (!above && !left) return;
        var d = above ? n.y - (t.y + t.height) : n.x - (t.x + t.width);
        if (d < bestD) { bestD = d; best = t; }
      });
      if (best) { label = best.characters; mark(best); }
    }
    label = String(label || '').trim();
    var required = /\*\s*$/.test(label);
    label = label.replace(/\s*\*\s*$/, '');
    if (!label) label = placeholder || n.name || 'Поле';
    var type = f.type;
    if (f.generic) {
      var byLabel = guessType(label) || guessType(placeholder);
      if (byLabel && byLabel !== 'heading' && byLabel !== 'paragraph') type = byLabel;
    }
    var field = { type: type, label: label, required: required, box: n };
    if (placeholder && placeholder !== label) field.placeholder = placeholder.trim();
    if (type === 'select') field.options = options.length ? options : ['Вариант 1', 'Вариант 2'];
    if (type === 'image') field.rules = { formats: ['png', 'jpg'], maxSizeMb: 2 };
    fields.push(field);
  });

  // оставшиеся крупные тексты — заголовки; самый верхний крупный текст — название формы
  var title = root.name || 'Форма из Figma';
  var free = allTexts.filter(function (t) { return !used[t.id]; });
  var big = free.filter(function (t) { return (t.fontSize || 0) >= 18 || HEADING_RE.test(t.name); });
  big.sort(function (a, b) { return a.y - b.y; });
  var firstField = fields.length ? Math.min.apply(null, fields.map(function (f) { return f.box.y; })) : Infinity;
  if (big.length && big[0].y < firstField) { title = big[0].characters.trim(); mark(big[0]); big.shift(); }
  big.forEach(function (t) { fields.push({ type: 'heading', label: t.characters.trim(), box: t }); mark(t); });

  // порядок: сверху вниз, в строке слева направо
  fields.sort(function (a, b) {
    var sameRow = Math.abs(a.box.y - b.box.y) < Math.min(a.box.height, b.box.height) / 2;
    return sameRow ? a.box.x - b.box.x : a.box.y - b.box.y;
  });
  var rowTop = null;
  var rowBottom = -Infinity;
  var out = fields.map(function (f, i) {
    var w = f.type === 'heading' || f.type === 'paragraph' ? 100 : nearestWidth((f.box.width / Math.max(1, root.width)) * 100);
    var newRow = rowTop === null || f.box.y >= rowBottom - 4;
    if (newRow) { rowTop = f.box.y; rowBottom = f.box.y + f.box.height; } else rowBottom = Math.max(rowBottom, f.box.y + f.box.height);
    var res = {
      id: toId(f.label, taken, f.type),
      type: f.type,
      label: f.label,
      required: Boolean(f.required),
      width: w,
      size: f.box.height >= 56 && f.type !== 'heading' ? 'lg' : f.box.height <= 30 && f.type !== 'heading' ? 'sm' : 'md',
      order: i + 1,
    };
    if (newRow && i > 0 && w < 100) res.newLine = true;
    if (f.placeholder) res.placeholder = f.placeholder;
    if (f.options) res.options = f.options;
    if (f.rules) res.rules = f.rules;
    return res;
  });

  return {
    version: 1,
    title: title,
    description: 'Импортировано из Figma: проверьте типы полей и добавьте правила проверки.',
    settings: { submitLabel: submitLabel || 'Отправить', disableSubmitUntilValid: true },
    fields: out,
  };
}

/* ---------- Figma → упрощённое дерево ---------- */
async function simplify(node, origin) {
  var box = node.absoluteBoundingBox || { x: 0, y: 0, width: node.width || 0, height: node.height || 0 };
  var strokes = 'strokes' in node && Array.isArray(node.strokes) ? node.strokes : [];
  var fills = 'fills' in node && Array.isArray(node.fills) ? node.fills : [];
  var out = {
    id: node.id,
    type: node.type,
    name: node.name,
    visible: node.visible,
    x: box.x - origin.x,
    y: box.y - origin.y,
    width: box.width,
    height: box.height,
    hasStroke: strokes.some(function (s) { return s.visible !== false; }) && node.strokeWeight !== 0,
    hasFill: fills.some(function (f) { return f.visible !== false && (f.opacity === undefined || f.opacity > 0.05); }),
  };
  if (node.type === 'TEXT') {
    out.characters = node.characters;
    out.fontSize = typeof node.fontSize === 'number' ? node.fontSize : 14;
  }
  if (node.type === 'INSTANCE') {
    // имя компонента (например «Input / Email») помогает угадать тип поля
    var mc = await node.getMainComponentAsync();
    if (mc) out.componentName = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent.name : mc.name;
  }
  if ('children' in node) {
    out.children = [];
    for (var i = 0; i < node.children.length; i++) out.children.push(await simplify(node.children[i], origin));
  }
  return out;
}

if (typeof figma !== 'undefined') {
  figma.showUI(__html__, { width: 420, height: 560, themeColors: true });

  var run = async function () {
    var sel = figma.currentPage.selection;
    var frame = sel.length === 1 ? sel[0] : null;
    if (!frame || ['FRAME', 'COMPONENT', 'INSTANCE', 'GROUP', 'SECTION'].indexOf(frame.type) < 0) {
      figma.ui.postMessage({ type: 'error', text: 'Выделите один фрейм с формой (Frame, Group или Component).' });
      return;
    }
    var origin = frame.absoluteBoundingBox || { x: 0, y: 0 };
    var tree = await simplify(frame, origin);
    tree.x = 0;
    tree.y = 0;
    var schema = convert(tree);
    figma.ui.postMessage({ type: 'result', schema: schema, frame: frame.name });
  };

  figma.ui.onmessage = function (msg) {
    if (msg.type === 'convert') run();
    if (msg.type === 'open' && msg.url) figma.openExternal(msg.url);
    if (msg.type === 'notify') figma.notify(msg.text);
    if (msg.type === 'close') figma.closePlugin();
  };
  figma.on('selectionchange', run);
  run();
}

if (typeof module !== 'undefined') module.exports = { convert: convert, guessType: guessType, toId: toId };
