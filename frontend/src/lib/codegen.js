// Экспорт формы в готовый код: React Hook Form + Zod, Formik + Yup, Vue + VeeValidate, JSON Schema.
import { FIELD_TYPES, IMAGE_FORMATS } from './schema.js';
import { sectionOf } from './validation.js';

const q = (v) => JSON.stringify(v);
// текст внутри JSX: фигурные и угловые скобки экранируем
const jt = (s) => String(s ?? '').replace(/[{}<>]/g, (c) => `{'${c}'}`);
const MSG = {
  required: 'Обязательное поле',
  number: 'Введите число',
  date: 'Некорректная дата',
  email: 'Некорректный адрес почты',
  option: 'Выберите значение из списка',
  digits: 'Допустимы только цифры',
  letters: 'Допустимы только буквы',
  alnum: 'Допустимы только буквы и цифры',
  pwdMix: 'Пароль должен содержать и буквы, и цифры',
  pattern: 'Значение не соответствует формату',
};
const RE = {
  digits: '^\\d+$',
  letters: '^[A-Za-zА-Яа-яЁё\\s-]+$',
  alnum: '^[A-Za-zА-Яа-яЁё0-9]+$',
  hasLetter: '[A-Za-zА-Яа-яЁё]',
  hasDigit: '\\d',
  date: '^\\d{4}-\\d{2}-\\d{2}$',
};
const jsRe = (src) => `/${src.replace(/\//g, '\\/')}/`;
const fullRe = (p) => jsRe(`^(?:${p})$`);

// ---------- общее ----------
export function componentName(title) {
  const RU = 'а:a б:b в:v г:g д:d е:e ё:e ж:zh з:z и:i й:y к:k л:l м:m н:n о:o п:p р:r с:s т:t у:u ф:f х:h ц:ts ч:ch ш:sh щ:sch ъ: ы:y ь: э:e ю:yu я:ya';
  const map = Object.fromEntries(RU.split(' ').map((p) => p.split(':')));
  const words = [...(title || '').toLowerCase()].map((c) => map[c] ?? c).join('').split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  const name = words.slice(0, 3).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^[A-Z]/.test(name) ? `${name}Form` : `Form${name}`;
}

function inputs(schema) {
  return schema.fields.filter((f) => FIELD_TYPES[f.type].input);
}

// Условие «если — то» в виде JS-выражения; acc(id) — как обратиться к значению поля.
// Составное условие (`and`) — все части через &&
function condExpr(c, acc, qq = q) {
  if (!c.and?.length) return clauseExpr(c, acc, qq);
  return [c, ...c.and].map((x) => `(${clauseExpr(x, acc, qq)})`).join(' && ');
}

function clauseExpr(c, acc, qq = q) {
  const a = acc(c.field);
  const v = c.value ?? '';
  switch (c.operator) {
    case 'equals': return `${a} === ${qq(String(v))}`;
    case 'notEquals': return `${a} !== ${qq(String(v))}`;
    case 'contains': return `String(${a} ?? '').toLowerCase().includes(${qq(String(v).toLowerCase())})`;
    case 'empty': return `!${a}`;
    case 'notEmpty': return `!!${a}`;
    // пустое значение не сравниваем: Number('') === 0
    case 'gt': return `${a} != null && String(${a}) !== '' && Number(${a}) > ${Number(v) || 0}`;
    case 'lt': return `${a} != null && String(${a}) !== '' && Number(${a}) < ${Number(v) || 0}`;
    case 'checked': return `${a} === true`;
    case 'unchecked': return `${a} !== true`;
    default: return 'false';
  }
}

const or = (parts) => (parts.length === 1 ? parts[0] : parts.map((p) => `(${p})`).join(' || '));

// Логика поля: когда видно, когда обязательно, когда заблокировано
function logic(f, acc, qq = q) {
  const conds = f.conditions || [];
  const fieldsOf = (c) => [c.field, ...(c.and || []).map((a) => a.field)];
  const by = (action) => conds.filter((c) => c.action === action).map((c) => condExpr(c, acc, qq));
  const shows = by('show');
  const hides = by('hide');
  const requires = by('require');
  const disables = by('disable');
  let visible = null;
  if (shows.length) visible = or(shows);
  if (hides.length) visible = `${visible ? `(${visible}) && ` : ''}!(${or(hides)})`;
  const deps = [...new Set(conds.flatMap(fieldsOf))];
  return {
    visible,
    require: requires.length ? or(requires) : null,
    disabled: disables.length ? or(disables) : null,
    dynamic: Boolean(visible || requires.length || disables.length),
    deps,
  };
}

// Логика поля с учётом группы (section): поле видно, только если видна и его группа
function fieldLogic(schema, f, acc, qq = q) {
  const own = logic(f, acc, qq);
  const secId = sectionOf(schema.fields)[f.id];
  const sec = secId && schema.fields.find((x) => x.id === secId);
  if (!sec) return own;
  const g = logic(sec, acc, qq);
  if (!g.visible) return own;
  const visible = own.visible ? `(${g.visible}) && (${own.visible})` : g.visible;
  return { ...own, visible, dynamic: true, deps: [...new Set([...g.deps, ...own.deps])] };
}

const emptyOf = (f) => (f.type === 'checkbox' ? 'false' : f.type === 'image' ? 'null' : "''");

function imageMimes(f) {
  const formats = f.rules?.formats?.length ? f.rules.formats : Object.keys(IMAGE_FORMATS);
  return { formats, mimes: formats.map((x) => IMAGE_FORMATS[x]) };
}

function initialValue(f) {
  if (f.defaultValue !== undefined) return q(f.defaultValue);
  if (f.type === 'checkbox') return 'false';
  if (f.type === 'image') return 'null';
  return "''";
}

// ---------- Zod (общий для React и Vue) ----------
function zodField(f, optional) {
  const r = f.rules || {};
  const m = (fallback) => q(r.errorMessage || fallback);
  const req = f.required && !optional;
  const textish = ['text', 'textarea', 'password', 'email'].includes(f.type);
  let s;
  if (textish || f.type === 'date') {
    s = 'z.string()';
    if (req) s += `.min(1, ${q(MSG.required)})`;
    if (textish) {
      if (r.minLength) s += `.min(${r.minLength}, ${m(`Минимум символов: ${r.minLength}`)})`;
      if (r.maxLength) s += `.max(${r.maxLength}, ${m(`Максимум символов: ${r.maxLength}`)})`;
      const ct = r.contentType || 'any';
      if (ct === 'digits') s += `.regex(${jsRe(RE.digits)}, ${m(MSG.digits)})`;
      if (ct === 'letters') s += `.regex(${jsRe(RE.letters)}, ${m(MSG.letters)})`;
      if (ct === 'alphanumeric') {
        s += `.regex(${jsRe(RE.alnum)}, ${m(MSG.alnum)})`;
        if (f.type === 'password') s += `.regex(${jsRe(RE.hasLetter)}, ${m(MSG.pwdMix)}).regex(${jsRe(RE.hasDigit)}, ${m(MSG.pwdMix)})`;
      }
      if (f.type === 'email') s += `.email(${m(MSG.email)})`;
      if (r.pattern) s += `.regex(${fullRe(r.pattern)}, ${m(MSG.pattern)})`;
    } else {
      s += `.regex(${jsRe(RE.date)}, ${q(MSG.date)})`;
      if (r.minDate) s += `.refine((d) => d >= ${q(r.minDate)}, ${m(`Дата не раньше ${r.minDate}`)})`;
      if (r.maxDate) s += `.refine((d) => d <= ${q(r.maxDate)}, ${m(`Дата не позже ${r.maxDate}`)})`;
    }
    return req ? s : `${s}.or(z.literal('')).optional()`;
  }
  if (f.type === 'number') {
    let n = `z.number({ message: ${q(MSG.number)} })`;
    if (r.min != null && r.min !== '') n += `.min(${r.min}, ${m(`Значение должно быть не меньше ${r.min}`)})`;
    if (r.max != null && r.max !== '') n += `.max(${r.max}, ${m(`Значение должно быть не больше ${r.max}`)})`;
    if (!req) n += '.optional()';
    return `z.preprocess(toNumber, ${n})`;
  }
  if (f.type === 'select') {
    const s2 = `z.enum([${(f.options || []).map(q).join(', ')}], { message: ${q(MSG.option)} })`;
    return req ? s2 : `${s2}.or(z.literal('')).optional()`;
  }
  if (f.type === 'checkbox') {
    return req ? `z.literal(true, { message: ${q(MSG.required)} })` : 'z.boolean().optional()';
  }
  if (f.type === 'image') {
    const { formats, mimes } = imageMimes(f);
    let s2 = 'z.any()';
    if (req) s2 += `.refine((v) => !!fileOf(v), ${q(MSG.required)})`;
    s2 += `.refine((v) => !fileOf(v) || ${q(mimes)}.includes(fileOf(v)!.type), ${m(`Допустимые форматы: ${formats.map((x) => x.toUpperCase()).join(', ')}`)})`;
    if (r.maxSizeMb) s2 += `.refine((v) => !fileOf(v) || fileOf(v)!.size <= ${Math.round(r.maxSizeMb * 1048576)}, ${m(`Файл больше ${r.maxSizeMb} МБ`)})`;
    return s2;
  }
  return 'z.any()';
}

function zodSchema(schema) {
  const acc = (id) => `v.${id}`;
  const list = inputs(schema);
  const hasImage = list.some((f) => f.type === 'image');
  const hasNumber = list.some((f) => f.type === 'number');
  const lines = [];
  const checks = [];
  for (const f of list) {
    const L = fieldLogic(schema, f, acc);
    lines.push(`  ${f.id}: ${zodField(f, L.dynamic)},`);
    if (!L.dynamic) continue;
    const when = [];
    if (L.visible) when.push(L.visible);
    if (L.disabled) when.push(`!(${L.disabled})`);
    const needed = f.required && L.require ? `true` : f.required ? 'true' : L.require;
    if (needed) {
      const cond = [...when, needed === 'true' ? null : `(${needed})`].filter(Boolean).join(' && ') || 'true';
      checks.push(`  if (${cond} && isEmpty(v.${f.id})) ctx.addIssue({ code: 'custom', path: [${q(f.id)}], message: ${q(MSG.required)} });`);
    }
  }
  const helpers = [];
  if (hasNumber) helpers.push("const toNumber = (x: unknown) => (x === '' || x == null || Number.isNaN(x) ? undefined : Number(x));");
  if (hasImage) helpers.push('const fileOf = (v: unknown): File | undefined => (typeof FileList !== \'undefined\' && v instanceof FileList ? v[0] : v instanceof File ? v : undefined);');
  if (checks.length) helpers.push(`const isEmpty = (x: unknown) => x === undefined || x === null || x === '' || x === false${hasImage ? ' || (typeof FileList !== \'undefined\' && x instanceof FileList && x.length === 0)' : ''};`);
  let out = `${helpers.join('\n')}${helpers.length ? '\n\n' : ''}export const schema = z.object({\n${lines.join('\n')}\n})`;
  if (checks.length) out += `.superRefine((v, ctx) => {\n  // логика «если — то»\n${checks.join('\n')}\n})`;
  return `${out};`;
}

function layout(f) {
  return `{ flex: '0 0 ${f.width || 100}%', maxWidth: '${f.width || 100}%', padding: 8, boxSizing: 'border-box' }`;
}

function htmlAttrs(f) {
  const r = f.rules || {};
  const a = [];
  if (f.placeholder && !['checkbox', 'image', 'date'].includes(f.type)) a.push(`placeholder={${q(f.placeholder)}}`);
  if (f.type === 'image') a.push(`accept=${q(imageMimes(f).mimes.join(','))}`);
  if (r.maxLength && ['text', 'textarea', 'password', 'email'].includes(f.type)) a.push(`maxLength={${r.maxLength}}`);
  return a;
}

const INPUT_TYPE = { text: 'text', number: 'number', email: 'email', password: 'password', date: 'date', image: 'file', checkbox: 'checkbox' };

function header(schema, deps, extra = '') {
  return `// Сгенерировано в ISANDS Forms из формы «${String(schema.title).replace(/\n/g, ' ')}».\n// Зависимости: npm i ${deps}${extra}\n`;
}

// Заголовок, текст и группа полей в JSX; группа рисуется как заголовок с линией
function jsxDecor(f, L, pad) {
  const base = "flex: '0 0 100%', padding: 8, margin: 0";
  let el;
  if (f.type === 'paragraph') el = `<p style={{ ${base} }}>${jt(f.label)}</p>`;
  else if (f.type === 'section' && !f.label) el = `<hr style={{ flex: '0 0 100%' }} />`;
  else if (f.type === 'section') el = `<h3 style={{ ${base}, borderTop: '1px solid #ccc' }}>${jt(f.label)}</h3>`;
  else el = `<h3 style={{ ${base} }}>${jt(f.label)}</h3>`;
  return L.visible ? `${pad}{(${L.visible}) && ${el}}` : `${pad}${el}`;
}

// ---------- React Hook Form + Zod ----------
export function toReactHookForm(schema) {
  const name = componentName(schema.title);
  const acc = (id) => `v.${id}`;
  const blocks = [];
  for (const f of schema.fields) {
    const L = fieldLogic(schema, f, acc);
    if (!FIELD_TYPES[f.type].input) { blocks.push(jsxDecor(f, L, '        ')); continue; }
    const reqMark = f.required || L.require ? ' *' : '';
    const regOpts = [];
    if (f.type === 'number') regOpts.push('valueAsNumber: true');
    if (L.disabled) regOpts.push(`disabled: ${L.disabled}`);
    const reg = `{...register(${q(f.id)}${regOpts.length ? `, { ${regOpts.join(', ')} }` : ''})}`;
    const attrs = [`id=${q(f.id)}`, ...htmlAttrs(f)].join(' ');
    let control;
    if (f.type === 'textarea') control = `<textarea ${attrs} rows={4} ${reg} />`;
    else if (f.type === 'select') {
      control = `<select ${attrs} ${reg}>\n            <option value="">${jt(f.placeholder || '— выберите —')}</option>\n${(f.options || []).map((o) => `            <option value={${q(o)}}>${jt(o)}</option>`).join('\n')}\n          </select>`;
    } else control = `<input ${attrs} type="${INPUT_TYPE[f.type]}" ${reg} />`;
    const label = f.type === 'checkbox'
      ? `<label>\n            ${control} ${jt(f.label)}${reqMark}\n          </label>`
      : `<label htmlFor=${q(f.id)}>${jt(f.label)}${reqMark}</label>\n          ${control}`;
    let block = `        <div style={${layout(f)}}>\n          ${label}\n${f.help ? `          <small>${jt(f.help)}</small>\n` : ''}          {errors.${f.id} && <p role="alert" style={{ color: 'crimson' }}>{String(errors.${f.id}?.message)}</p>}\n        </div>`;
    if (L.visible) block = `        {(${L.visible}) && (\n${block.replace(/^/gm, '  ')}\n        )}`;
    blocks.push(block);
  }
  const usesWatch = schema.fields.some((f) => fieldLogic(schema, f, acc).dynamic);
  return `${header(schema, 'react-hook-form zod @hookform/resolvers')}import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

${zodSchema(schema)}

type FormInput = z.input<typeof schema>;
export type FormValues = z.output<typeof schema>;

export default function ${name}({ onSubmit = async (data: FormValues) => console.log(data) }: { onSubmit?: (data: FormValues) => void | Promise<unknown> }) {
  const { register, handleSubmit, ${usesWatch ? 'watch, ' : ''}formState: { errors, isSubmitting${schema.settings?.disableSubmitUntilValid ? ', isValid' : ''} } } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    shouldUnregister: true, // скрытые поля не попадают в ответ
  });
${usesWatch ? '  const v = watch();\n' : ''}
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <h2>${jt(schema.title)}</h2>
${schema.description ? `      <p>${jt(schema.description)}</p>\n` : ''}      <div style={{ display: 'flex', flexWrap: 'wrap', margin: -8 }}>
${blocks.join('\n')}
      </div>
      <button type="submit" disabled={isSubmitting${schema.settings?.disableSubmitUntilValid ? ' || !isValid' : ''}}>${jt(schema.settings?.submitLabel || 'Отправить')}</button>
    </form>
  );
}
`;
}

// ---------- Formik + Yup ----------
function yupField(f) {
  const r = f.rules || {};
  const m = (fallback) => q(r.errorMessage || fallback);
  const textish = ['text', 'textarea', 'password', 'email'].includes(f.type);
  let s;
  if (textish || f.type === 'date') {
    s = 'Yup.string().transform(emptyToUndefined)';
    if (textish) {
      if (r.minLength) s += `.min(${r.minLength}, ${m(`Минимум символов: ${r.minLength}`)})`;
      if (r.maxLength) s += `.max(${r.maxLength}, ${m(`Максимум символов: ${r.maxLength}`)})`;
      const ct = r.contentType || 'any';
      if (ct === 'digits') s += `.matches(${jsRe(RE.digits)}, ${m(MSG.digits)})`;
      if (ct === 'letters') s += `.matches(${jsRe(RE.letters)}, ${m(MSG.letters)})`;
      if (ct === 'alphanumeric') {
        s += `.matches(${jsRe(RE.alnum)}, ${m(MSG.alnum)})`;
        if (f.type === 'password') s += `.matches(${jsRe(RE.hasLetter)}, ${m(MSG.pwdMix)}).matches(${jsRe(RE.hasDigit)}, ${m(MSG.pwdMix)})`;
      }
      if (f.type === 'email') s += `.email(${m(MSG.email)})`;
      if (r.pattern) s += `.matches(${fullRe(r.pattern)}, ${m(MSG.pattern)})`;
    } else {
      s += `.matches(${jsRe(RE.date)}, ${q(MSG.date)})`;
      if (r.minDate) s += `.test('minDate', ${m(`Дата не раньше ${r.minDate}`)}, (d) => !d || d >= ${q(r.minDate)})`;
      if (r.maxDate) s += `.test('maxDate', ${m(`Дата не позже ${r.maxDate}`)}, (d) => !d || d <= ${q(r.maxDate)})`;
    }
  } else if (f.type === 'number') {
    s = `Yup.number().transform((v, orig) => (orig === '' ? undefined : v)).typeError(${q(MSG.number)})`;
    if (r.min != null && r.min !== '') s += `.min(${r.min}, ${m(`Значение должно быть не меньше ${r.min}`)})`;
    if (r.max != null && r.max !== '') s += `.max(${r.max}, ${m(`Значение должно быть не больше ${r.max}`)})`;
  } else if (f.type === 'select') {
    s = `Yup.string().transform(emptyToUndefined).oneOf([${(f.options || []).map(q).join(', ')}], ${q(MSG.option)})`;
  } else if (f.type === 'checkbox') {
    s = 'Yup.boolean()';
  } else if (f.type === 'image') {
    const { formats, mimes } = imageMimes(f);
    s = `Yup.mixed<File>().nullable().test('format', ${m(`Допустимые форматы: ${formats.map((x) => x.toUpperCase()).join(', ')}`)}, (file) => !file || ${q(mimes)}.includes(file.type))`;
    if (r.maxSizeMb) s += `.test('size', ${m(`Файл больше ${r.maxSizeMb} МБ`)}, (file) => !file || file.size <= ${Math.round(r.maxSizeMb * 1048576)})`;
  } else s = 'Yup.mixed()';
  return s;
}

const yupRequired = (f) => (f.type === 'checkbox' ? `.oneOf([true], ${q(MSG.required)})` : `.required(${q(MSG.required)})`);

export function toFormik(schema) {
  const name = componentName(schema.title);
  const list = inputs(schema);
  const shapes = list.map((f) => {
    let s = yupField(f);
    const L = fieldLogic(schema, f, (id) => id);
    if (!L.dynamic) return `  ${f.id}: ${s}${f.required ? yupRequired(f) : ''},`;
    // зависимость от других полей: Yup.when с функцией
    const visible = [L.visible, L.disabled ? `!(${L.disabled})` : null].filter(Boolean).join(' && ') || 'true';
    const needed = f.required ? 'true' : L.require || 'false';
    s += `.when([${L.deps.map(q).join(', ')}], ([${L.deps.join(', ')}], s) => {\n    if (!(${visible})) return s.strip(); // поле скрыто или заблокировано\n    return ${needed === 'false' ? 's' : needed === 'true' ? `s${yupRequired(f)}` : `(${needed}) ? s${yupRequired(f)} : s`};\n  })`;
    return `  ${f.id}: ${s},`;
  });
  const init = list.map((f) => `  ${f.id}: ${f.type === 'image' ? 'null as File | null' : f.type === 'number' && f.defaultValue === undefined ? "'' as number | ''" : initialValue(f)},`);
  const acc = (id) => `values.${id}`;
  const blocks = [];
  for (const f of schema.fields) {
    const L = fieldLogic(schema, f, acc);
    if (!FIELD_TYPES[f.type].input) { blocks.push(jsxDecor(f, L, '            ')); continue; }
    const reqMark = f.required || L.require ? ' *' : '';
    const dis = L.disabled ? ` disabled={${L.disabled}}` : '';
    const attrs = [`id=${q(f.id)}`, `name=${q(f.id)}`, ...htmlAttrs(f)].join(' ') + dis;
    let control;
    if (f.type === 'textarea') control = `<Field as="textarea" ${attrs} rows={4} />`;
    else if (f.type === 'select') {
      control = `<Field as="select" ${attrs}>\n                <option value="">${jt(f.placeholder || '— выберите —')}</option>\n${(f.options || []).map((o) => `                <option value={${q(o)}}>${jt(o)}</option>`).join('\n')}\n              </Field>`;
    } else if (f.type === 'image') {
      control = `<input id=${q(f.id)} type="file" ${htmlAttrs(f).join(' ')}${dis} onChange={(e) => setFieldValue(${q(f.id)}, e.currentTarget.files?.[0] ?? null)} />`;
    } else control = `<Field ${attrs} type="${INPUT_TYPE[f.type]}" />`;
    const label = f.type === 'checkbox'
      ? `<label>\n                ${control} ${jt(f.label)}${reqMark}\n              </label>`
      : `<label htmlFor=${q(f.id)}>${jt(f.label)}${reqMark}</label>\n              ${control}`;
    let block = `            <div style={${layout(f)}}>\n              ${label}\n${f.help ? `              <small>${jt(f.help)}</small>\n` : ''}              <ErrorMessage name=${q(f.id)} render={(msg) => <p role="alert" style={{ color: 'crimson' }}>{msg}</p>} />\n            </div>`;
    if (L.visible) block = `            {(${L.visible}) && (\n${block.replace(/^/gm, '  ')}\n            )}`;
    blocks.push(block);
  }
  const usesValues = schema.fields.some((f) => fieldLogic(schema, f, acc).dynamic);
  const usesSet = list.some((f) => f.type === 'image');
  // скрытое поле очищается: его значение не уходит в ответ и не влияет на другие условия
  const clears = list.map((f) => [f, fieldLogic(schema, f, acc)]).filter(([, L]) => L.visible)
    .map(([f, L]) => `    if (!(${L.visible}) && values.${f.id} !== ${emptyOf(f)}) setFieldValue(${q(f.id)}, ${emptyOf(f)}, false);`);
  const clearHidden = clears.length ? `
// Скрытое поле очищается сразу: в ответ попадают только видимые поля
function ClearHidden() {
  const { values, setFieldValue } = useFormikContext<typeof initialValues>();
  useEffect(() => {
${clears.join('\n')}
  }, [values, setFieldValue]);
  return null;
}
` : '';
  const renderArgs = ['isSubmitting', usesValues && 'values', usesSet && 'setFieldValue', schema.settings?.disableSubmitUntilValid && 'isValid', schema.settings?.disableSubmitUntilValid && 'dirty'].filter(Boolean);
  return `${header(schema, 'formik yup')}${clears.length ? "import { useEffect } from 'react';\n" : ''}import { Formik, Form, Field, ErrorMessage${clears.length ? ', useFormikContext' : ''} } from 'formik';
import * as Yup from 'yup';

const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);

export const validationSchema = Yup.object({
${shapes.join('\n')}
});

export const initialValues = {
${init.join('\n')}
};

export type SubmitValues = Yup.InferType<typeof validationSchema>;
${clearHidden}
export default function ${name}({ onSubmit = async (data: SubmitValues) => console.log(data) }: { onSubmit?: (data: SubmitValues) => void | Promise<unknown> }) {
  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={async (values) => { await onSubmit(validationSchema.cast(values, { stripUnknown: true })); }}
    >
      {({ ${renderArgs.join(', ')} }) => (
        <Form noValidate>
${clears.length ? '          <ClearHidden />\n' : ''}          <h2>${jt(schema.title)}</h2>
${schema.description ? `          <p>${jt(schema.description)}</p>\n` : ''}          <div style={{ display: 'flex', flexWrap: 'wrap', margin: -8 }}>
${blocks.join('\n')}
          </div>
          <button type="submit" disabled={isSubmitting${schema.settings?.disableSubmitUntilValid ? ' || !(isValid && dirty)' : ''}}>${jt(schema.settings?.submitLabel || 'Отправить')}</button>
        </Form>
      )}
    </Formik>
  );
}
`;
}

// ---------- Vue 3 + VeeValidate + Zod ----------
const sq = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toVeeValidate(schema) {
  const list = inputs(schema);
  const acc = (id) => `values.${id}`;
  const defs = list.filter((f) => f.type !== 'image').map((f) => `const [${f.id}, ${f.id}Attrs] = defineField(${q(f.id)});`);
  const blocks = [];
  for (const f of schema.fields) {
    const L = fieldLogic(schema, f, acc, sq);
    if (!FIELD_TYPES[f.type].input) {
      const vIf = L.visible ? ` v-if="${esc(L.visible)}"` : '';
      if (f.type === 'paragraph') blocks.push(`      <p class="full"${vIf}>${esc(f.label)}</p>`);
      else if (f.type === 'section' && !f.label) blocks.push(`      <hr class="full"${vIf} />`);
      else blocks.push(`      <h3 class="full${f.type === 'section' ? ' section' : ''}"${vIf}>${esc(f.label)}</h3>`);
      continue;
    }
    const reqMark = f.required || L.require ? ' *' : '';
    const vIf = L.visible ? ` v-if="${esc(L.visible)}"` : '';
    const dis = L.disabled ? ` :disabled="${esc(L.disabled)}"` : '';
    const ph = f.placeholder && !['checkbox', 'image', 'date'].includes(f.type) ? ` placeholder="${esc(f.placeholder)}"` : '';
    const ml = f.rules?.maxLength && ['text', 'textarea', 'password', 'email'].includes(f.type) ? ` maxlength="${f.rules.maxLength}"` : '';
    const bind = `v-model${f.type === 'number' ? '.number' : ''}="${f.id}" v-bind="${f.id}Attrs"`;
    let control;
    if (f.type === 'textarea') control = `<textarea id="${f.id}" rows="4" ${bind}${ph}${ml}${dis} />`;
    else if (f.type === 'select') {
      control = `<select id="${f.id}" ${bind}${dis}>\n          <option value="">${esc(f.placeholder || '— выберите —')}</option>\n${(f.options || []).map((o) => `          <option value="${esc(o)}">${esc(o)}</option>`).join('\n')}\n        </select>`;
    } else if (f.type === 'image') {
      control = `<input id="${f.id}" type="file" accept="${imageMimes(f).mimes.join(',')}"${dis} @change="(e) => setFieldValue('${f.id}', (e.target as HTMLInputElement).files?.[0])" />`;
    } else control = `<input id="${f.id}" type="${INPUT_TYPE[f.type]}" ${bind}${ph}${ml}${dis} />`;
    const label = f.type === 'checkbox'
      ? `<label>${control} ${esc(f.label)}${reqMark}</label>`
      : `<label for="${f.id}">${esc(f.label)}${reqMark}</label>\n        ${control}`;
    blocks.push(`      <div class="field" style="flex-basis: ${f.width || 100}%; max-width: ${f.width || 100}%"${vIf}>\n        ${label}\n${f.help ? `        <small>${esc(f.help)}</small>\n` : ''}        <p v-if="errors.${f.id}" role="alert" class="error">{{ errors.${f.id} }}</p>\n      </div>`);
  }
  // обязательные список и флажок не заполняем заранее: их тип в схеме не допускает '' и false
  const init = list
    .filter((f) => f.type !== 'image' && !(f.required && ['select', 'checkbox'].includes(f.type) && f.defaultValue === undefined))
    .map((f) => `    ${f.id}: ${initialValue(f)},`);
  const vClears = list.map((f) => [f, fieldLogic(schema, f, acc, sq)]).filter(([, L]) => L.visible)
    .map(([f, L]) => `  if (!(${L.visible}) && values.${f.id} != null && values.${f.id} !== '') setFieldValue('${f.id}', undefined);`);
  const needSet = vClears.length > 0 || list.some((f) => f.type === 'image');
  const dis = schema.settings?.disableSubmitUntilValid;
  return `<!--
  Сгенерировано в ISANDS Forms из формы «${esc(schema.title)}».
  Зависимости: npm i vue vee-validate @vee-validate/zod zod@3
-->
<script setup lang="ts">
${vClears.length ? "import { watch } from 'vue';\n" : ''}import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';

${zodSchema(schema)}

const emit = defineEmits<{ submit: [data: z.infer<typeof schema>] }>();

const { defineField, handleSubmit, errors, values, isSubmitting${needSet ? ', setFieldValue' : ''}${dis ? ', meta' : ''} } = useForm({
  validationSchema: toTypedSchema(schema),
  initialValues: {
${init.join('\n')}
  },
});
${defs.join('\n')}

${vClears.length ? `// Скрытое поле очищается сразу: в ответ попадают только видимые поля
watch(values, () => {
${vClears.join('\n')}
}, { deep: true });
` : ''}
const onSubmit = handleSubmit((data) => emit('submit', data));
</script>

<template>
  <form novalidate @submit="onSubmit">
    <h2>${esc(schema.title)}</h2>
${schema.description ? `    <p>${esc(schema.description)}</p>\n` : ''}    <div class="grid">
${blocks.join('\n')}
    </div>
    <button type="submit" :disabled="isSubmitting${dis ? ' || !meta.valid' : ''}">${esc(schema.settings?.submitLabel || 'Отправить')}</button>
  </form>
</template>

<style scoped>
.grid { display: flex; flex-wrap: wrap; margin: -8px; }
.field, .full { padding: 8px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; }
.full { flex: 0 0 100%; margin: 0; }
.section { border-top: 1px solid #ccc; }
.error { color: crimson; margin: 0; }
</style>
`;
}

// ---------- JSON Schema (draft 2020-12) ----------
// Правило целиком: главное условие и все из `and`
function jsonCond(c, fields) {
  if (!c.and?.length) return jsonClause(c, fields);
  return { allOf: [c, ...c.and].map((x) => jsonClause(x, fields)) };
}

function jsonClause(c, fields) {
  const src = fields.find((f) => f.id === c.field);
  const v = c.value ?? '';
  const val = src?.type === 'number' ? Number(v) : String(v);
  const prop = (s) => ({ properties: { [c.field]: s }, required: [c.field] });
  const isStr = !['number', 'checkbox', 'image'].includes(src?.type);
  switch (c.operator) {
    case 'equals': return prop({ const: val });
    case 'notEquals': return { not: prop({ const: val }) };
    case 'contains': return prop({ type: 'string', pattern: String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') });
    case 'empty': return { not: prop(isStr ? { type: 'string', minLength: 1 } : {}) };
    case 'notEmpty': return prop(isStr ? { type: 'string', minLength: 1 } : {});
    case 'gt': return prop({ type: 'number', exclusiveMinimum: Number(v) || 0 });
    case 'lt': return prop({ type: 'number', exclusiveMaximum: Number(v) || 0 });
    case 'checked': return prop({ const: true });
    case 'unchecked': return { not: prop({ const: true }) };
    default: return {};
  }
}

const anyOf = (list) => (list.length === 1 ? list[0] : { anyOf: list });

export function toJsonSchema(schema) {
  const props = {};
  const required = [];
  const allOf = [];
  for (const f of inputs(schema)) {
    const r = f.rules || {};
    const p = { title: f.label };
    if (f.help) p.description = f.help;
    const textish = ['text', 'textarea', 'password', 'email'].includes(f.type);
    if (textish || f.type === 'date') {
      p.type = 'string';
      if (f.type === 'email') p.format = 'email';
      if (f.type === 'date') p.format = 'date';
      if (f.type === 'password') p.writeOnly = true;
      if (r.minLength) p.minLength = r.minLength;
      else if (f.required && textish) p.minLength = 1;
      if (r.maxLength) p.maxLength = r.maxLength;
      const patterns = [];
      const ct = r.contentType || 'any';
      if (textish && ct === 'digits') patterns.push(RE.digits);
      if (textish && ct === 'letters') patterns.push(RE.letters);
      if (textish && ct === 'alphanumeric') patterns.push(f.type === 'password' ? `^(?=.*${RE.hasLetter})(?=.*\\d)[A-Za-zА-Яа-яЁё0-9]+$` : RE.alnum);
      if (r.pattern) patterns.push(`^(?:${r.pattern})$`);
      if (patterns.length === 1) p.pattern = patterns[0];
      else if (patterns.length > 1) p.allOf = patterns.map((x) => ({ pattern: x }));
      if (r.minDate) p.formatMinimum = r.minDate;
      if (r.maxDate) p.formatMaximum = r.maxDate;
    } else if (f.type === 'number') {
      p.type = 'number';
      if (r.min != null && r.min !== '') p.minimum = Number(r.min);
      if (r.max != null && r.max !== '') p.maximum = Number(r.max);
    } else if (f.type === 'select') {
      p.type = 'string';
      p.enum = f.options || [];
    } else if (f.type === 'checkbox') {
      p.type = 'boolean';
      if (f.required) p.const = true;
    } else if (f.type === 'image') {
      const { mimes } = imageMimes(f);
      p.type = 'object';
      p.required = ['name', 'type', 'size', 'dataUrl'];
      p.properties = {
        name: { type: 'string' },
        type: { enum: mimes },
        size: r.maxSizeMb ? { type: 'integer', maximum: Math.round(r.maxSizeMb * 1048576) } : { type: 'integer' },
        dataUrl: { type: 'string', contentEncoding: 'base64' },
      };
    }
    props[f.id] = p;

    const conds = f.conditions || [];
    const secId = sectionOf(schema.fields)[f.id];
    const secConds = (secId && schema.fields.find((x) => x.id === secId).conditions) || [];
    const pick = (list, action) => list.filter((c) => c.action === action).map((c) => jsonCond(c, schema.fields));
    // когда поле видно: выполнено хотя бы одно «показать» (своё и группы) и ни одно «скрыть»
    const visibleParts = [];
    for (const list of [conds, secConds]) {
      const shows = pick(list, 'show');
      const hides = pick(list, 'hide');
      if (shows.length) visibleParts.push(anyOf(shows));
      if (hides.length) visibleParts.push({ not: anyOf(hides) });
    }
    const visibleWhen = visibleParts.length ? (visibleParts.length === 1 ? visibleParts[0] : { allOf: visibleParts }) : null;
    const requires = pick(conds, 'require');
    const conditional = visibleWhen || conds.some((c) => c.action === 'disable');
    if (f.required && !conditional) required.push(f.id);
    // обязательность при выполнении условия
    const reqWhen = [];
    if (requires.length) reqWhen.push(visibleWhen ? { allOf: [visibleWhen, anyOf(requires)] } : anyOf(requires));
    if (f.required && visibleWhen) reqWhen.push(visibleWhen);
    for (const cond of reqWhen) allOf.push({ if: cond, then: { required: [f.id] } });
    // скрытое поле не должно присылаться
    if (visibleWhen) allOf.push({ if: { not: visibleWhen }, then: { not: { required: [f.id] } } });
  }
  const out = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: schema.title,
    ...(schema.description ? { description: schema.description } : {}),
    type: 'object',
    properties: props,
    ...(required.length ? { required } : {}),
    ...(allOf.length ? { allOf } : {}),
  };
  return `${JSON.stringify(out, null, 2)}\n`;
}

export const EXPORTERS = {
  rhf: { label: 'React Hook Form + Zod', ext: 'tsx', install: 'npm i react-hook-form zod @hookform/resolvers', build: toReactHookForm },
  formik: { label: 'Formik + Yup', ext: 'tsx', install: 'npm i formik yup', build: toFormik },
  vee: { label: 'Vue + VeeValidate', ext: 'vue', install: 'npm i vee-validate @vee-validate/zod zod@3', build: toVeeValidate },
  jsonschema: { label: 'JSON Schema', ext: 'schema.json', install: null, build: toJsonSchema },
};
