// Проверка преобразования без Figma: node --test figma-plugin/*.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { convert, guessType, toId } = require('./code.js');

let seq = 0;
const T = (characters, x, y, w, h, extra = {}) => ({ id: `t${seq++}`, type: 'TEXT', name: extra.name || characters, characters, x, y, width: w, height: h, fontSize: extra.fontSize || 14 });
const box = (name, x, y, w, h, children = [], extra = {}) => ({ id: `n${seq++}`, type: extra.type || 'FRAME', name, x, y, width: w, height: h, hasStroke: true, hasFill: true, children, ...extra });

// Макет: заголовок, две колонки (ФИО / Почта), список, пароль без имени слоя, флажок, кнопка
const frame = box('Регистрация', 0, 0, 600, 640, [
  T('Заявка на доступ', 24, 20, 300, 32, { fontSize: 24 }),
  T('ФИО *', 24, 80, 100, 16),
  box('Input', 24, 100, 270, 40, [T('Иванов Иван', 36, 110, 120, 18, { name: 'Placeholder' })], { type: 'INSTANCE', componentName: 'Text field' }),
  T('Почта', 306, 80, 100, 16),
  box('Field', 306, 100, 270, 40, [T('user@mail.ru', 318, 110, 120, 18)], { type: 'INSTANCE', componentName: 'Input / Email' }),
  box('Dropdown', 24, 170, 552, 40, [T('Выберите роль', 36, 180, 150, 18), T('Аналитик', 0, 0, 1, 1, { name: 'option' }), T('Разработчик', 0, 0, 1, 1, { name: 'option' })], { type: 'INSTANCE' }),
  T('Роль *', 24, 150, 60, 16),
  T('Пароль', 24, 230, 80, 16, { name: 'Пароль' }),
  box('Rectangle 12', 24, 250, 270, 40, [T('••••••', 36, 260, 60, 18)]),
  box('[date] Дата начала', 306, 250, 270, 40, []),
  box('Checkbox', 24, 320, 300, 24, [T('Согласен с условиями', 52, 322, 200, 18)], { type: 'INSTANCE' }),
  box('Button / Primary', 24, 380, 160, 44, [T('Отправить заявку', 40, 392, 130, 18)], { type: 'INSTANCE' }),
]);

test('тип поля по имени слоя', () => {
  assert.equal(guessType('Input / Email'), 'email');
  assert.equal(guessType('Поле ввода пароля'), 'password');
  assert.equal(guessType('[number] Стаж'), 'number');
  assert.equal(guessType('Dropdown'), 'select');
  assert.equal(guessType('Frame 12'), null);
});

test('ключи латиницей и без повторов', () => {
  const taken = {};
  assert.equal(toId('Рабочая почта', taken, 'email'), 'rabochayaPochta');
  assert.equal(toId('Рабочая почта', taken, 'email'), 'rabochayaPochta2');
  assert.equal(toId('', taken, 'text'), 'text');
});

test('фрейм превращается в схему конструктора', () => {
  const s = convert(frame);
  assert.equal(s.title, 'Заявка на доступ');
  assert.equal(s.settings.submitLabel, 'Отправить заявку');
  const brief = s.fields.map((f) => [f.type, f.label, f.width, !!f.required]);
  assert.deepEqual(brief, [
    ['text', 'ФИО', 50, true],
    ['email', 'Почта', 50, false],
    ['select', 'Роль', 100, true],
    ['password', 'Пароль', 50, false],
    ['date', 'Дата начала', 50, false],
    ['checkbox', 'Согласен с условиями', 50, false],
  ]);
  assert.equal(s.fields[0].placeholder, 'Иванов Иван');
  assert.deepEqual(s.fields[2].options, ['Аналитик', 'Разработчик']);
  assert.equal(s.fields[2].placeholder, 'Выберите роль');
  assert.equal(s.fields[3].newLine, true);
  assert.deepEqual(s.fields.map((f) => f.order), [1, 2, 3, 4, 5, 6]);
});
