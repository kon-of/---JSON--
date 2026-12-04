// Каталог шаблонов форм: заявки, анкеты, опросы.
import { createField, emptySchema, exampleSchema, normalizeSchema } from './schema.js';

export const CATEGORIES = {
  request: 'Заявки',
  profile: 'Анкеты',
  survey: 'Опросы',
  events: 'Мероприятия',
  orders: 'Заказы и услуги',
  education: 'Обучение',
  hr: 'HR и офис',
};

function f(type, props) {
  const base = createField(type);
  return { ...base, ...props, rules: { ...base.rules, ...(props.rules || {}) } };
}

function form(title, description, fields, submitLabel = 'Отправить') {
  const s = emptySchema();
  return normalizeSchema({ ...s, title, description, settings: { ...s.settings, submitLabel }, fields });
}

const RATING = ['1 — очень плохо', '2', '3', '4', '5 — отлично'];

export const TEMPLATES = [
  {
    id: 'access-request',
    category: 'request',
    title: 'Заявка на доступ к системе',
    description: 'Сотрудник запрашивает доступ, роль «Другое» открывает дополнительное поле.',
    build: exampleSchema,
  },
  {
    id: 'applicant',
    category: 'request',
    title: 'Заявка физического или юридического лица',
    description: 'Динамическая форма: поля и целые группы появляются в зависимости от ответов, скрытые значения очищаются.',
    build: () => form('Заявка на обслуживание', 'Выберите тип заявителя — форма подстроится под ответ.', [
      f('select', { id: 'applicantType', label: 'Тип заявителя', options: ['Физическое лицо', 'Юридическое лицо'], required: true, width: 50 }),
      f('text', { id: 'kpp', label: 'КПП компании', required: true, width: 50, rules: { pattern: '\\d{9}', errorMessage: 'КПП — 9 цифр' }, conditions: [
        { field: 'applicantType', operator: 'equals', value: 'Юридическое лицо', action: 'show' },
      ] }),
      f('text', { id: 'fullName', label: 'ФИО', required: true, width: 50 }),
      f('number', { id: 'age', label: 'Возраст', width: 25, rules: { min: 0, max: 120 }, conditions: [
        { field: 'applicantType', operator: 'equals', value: 'Физическое лицо', action: 'show' },
      ] }),
      f('select', { id: 'status', label: 'Статус', options: ['Работаю', 'Студент', 'Пенсионер'], width: 25, conditions: [
        { field: 'applicantType', operator: 'equals', value: 'Физическое лицо', action: 'show' },
      ] }),
      f('text', { id: 'guardian', label: 'ФИО законного представителя', required: true, help: 'Нужно для студентов младше 18 лет', conditions: [
        { field: 'status', operator: 'equals', value: 'Студент', and: [{ field: 'age', operator: 'lt', value: '18' }], action: 'show' },
      ] }),
      f('section', { id: 'companySection', label: 'Сведения о компании', conditions: [
        { field: 'applicantType', operator: 'equals', value: 'Юридическое лицо', action: 'show' },
      ] }),
      f('text', { id: 'companyName', label: 'Название организации', required: true, width: 50 }),
      f('text', { id: 'inn', label: 'ИНН', required: true, width: 50, rules: { pattern: '\\d{10}', errorMessage: 'ИНН организации — 10 цифр' } }),
      f('section', { id: 'contactsSection', label: 'Контакты' }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('checkbox', { id: 'agree', label: 'Согласен(на) на обработку персональных данных', required: true }),
    ], 'Отправить заявку'),
  },
  {
    id: 'callback',
    category: 'request',
    title: 'Заявка на обратный звонок',
    description: 'Короткая форма для сайта: имя, телефон, удобное время.',
    build: () => form('Заказать обратный звонок', 'Оставьте телефон — мы перезвоним в течение рабочего дня.', [
      f('text', { id: 'name', label: 'Как к вам обращаться', required: true, width: 50, rules: { minLength: 2, maxLength: 60, contentType: 'letters' } }),
      f('text', { id: 'phone', label: 'Телефон', placeholder: '+79991234567', required: true, width: 50, rules: { pattern: '\\+7\\d{10}', errorMessage: 'Формат: +7XXXXXXXXXX' } }),
      f('select', { id: 'time', label: 'Удобное время', options: ['Утро (9–12)', 'День (12–15)', 'Вечер (15–18)'], width: 50 }),
      f('textarea', { id: 'topic', label: 'Тема вопроса', size: 'sm', rules: { maxLength: 300 } }),
      f('checkbox', { id: 'agree', label: 'Согласен(на) на обработку персональных данных', required: true }),
    ], 'Перезвоните мне'),
  },
  {
    id: 'candidate',
    category: 'profile',
    title: 'Анкета соискателя',
    description: 'Данные кандидата, опыт, резюме-фото и ожидания по зарплате.',
    build: () => form('Анкета соискателя', 'Заполните анкету, и HR свяжется с вами.', [
      f('heading', { id: 'h_personal', label: 'Личные данные' }),
      f('text', { id: 'lastName', label: 'Фамилия', required: true, width: 33, rules: { contentType: 'letters' } }),
      f('text', { id: 'firstName', label: 'Имя', required: true, width: 33, rules: { contentType: 'letters' } }),
      f('date', { id: 'birthDate', label: 'Дата рождения', width: 33, rules: { minDate: '1940-01-01' } }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'phone', label: 'Телефон', width: 50, rules: { pattern: '\\+7\\d{10}', errorMessage: 'Формат: +7XXXXXXXXXX' } }),
      f('image', { id: 'photo', label: 'Фото', rules: { formats: ['png', 'jpg'], maxSizeMb: 2 } }),
      f('heading', { id: 'h_work', label: 'Опыт и ожидания' }),
      f('select', { id: 'position', label: 'Желаемая должность', options: ['Аналитик', 'Разработчик', 'Тестировщик', 'Другое'], required: true, width: 50 }),
      f('text', { id: 'positionOther', label: 'Какая должность', width: 50, conditions: [
        { field: 'position', operator: 'equals', value: 'Другое', action: 'show' },
        { field: 'position', operator: 'equals', value: 'Другое', action: 'require' },
      ] }),
      f('number', { id: 'experience', label: 'Опыт, лет', width: 50, rules: { min: 0, max: 60 } }),
      f('number', { id: 'salary', label: 'Ожидаемая зарплата, ₽', width: 50, rules: { min: 0 } }),
      f('textarea', { id: 'about', label: 'О себе', rules: { maxLength: 1000 } }),
    ]),
  },
  {
    id: 'event',
    category: 'events',
    title: 'Регистрация на мероприятие',
    description: 'Участник, формат участия; для онлайна не спрашиваем город.',
    build: () => form('Регистрация на мероприятие', '', [
      f('text', { id: 'fullName', label: 'ФИО', required: true, rules: { minLength: 3 } }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'company', label: 'Компания', width: 50 }),
      f('select', { id: 'format', label: 'Формат участия', options: ['Очно', 'Онлайн'], required: true, width: 50 }),
      f('text', { id: 'city', label: 'Город', width: 50, conditions: [
        { field: 'format', operator: 'equals', value: 'Очно', action: 'show' },
        { field: 'format', operator: 'equals', value: 'Очно', action: 'require' },
      ] }),
      f('checkbox', { id: 'news', label: 'Присылать новости о следующих мероприятиях' }),
    ], 'Зарегистрироваться'),
  },
  {
    id: 'satisfaction',
    category: 'survey',
    title: 'Опрос удовлетворённости',
    description: 'Оценка от 1 до 5; при низкой оценке просим рассказать, что не так.',
    build: () => form('Как вам наш сервис?', 'Опрос займёт меньше минуты.', [
      f('select', { id: 'rating', label: 'Общая оценка', options: RATING, required: true }),
      f('textarea', { id: 'problem', label: 'Что пошло не так?', conditions: [
        { field: 'rating', operator: 'equals', value: RATING[0], action: 'show' },
        { field: 'rating', operator: 'equals', value: '2', action: 'show' },
      ] }),
      f('select', { id: 'recommend', label: 'Порекомендуете нас знакомым?', options: ['Да', 'Скорее да', 'Скорее нет', 'Нет'], width: 50 }),
      f('select', { id: 'channel', label: 'Как вы о нас узнали?', options: ['Поиск', 'Соцсети', 'Знакомые', 'Другое'], width: 50 }),
      f('textarea', { id: 'comment', label: 'Комментарий', size: 'sm' }),
    ]),
  },
  {
    id: 'feedback',
    category: 'survey',
    title: 'Обратная связь',
    description: 'Тип обращения, текст и скриншот проблемы.',
    build: () => form('Обратная связь', '', [
      f('select', { id: 'kind', label: 'Тип обращения', options: ['Вопрос', 'Ошибка', 'Предложение'], required: true, width: 50 }),
      f('email', { id: 'email', label: 'Почта для ответа', width: 50 }),
      f('textarea', { id: 'message', label: 'Сообщение', required: true, size: 'lg', rules: { minLength: 10, maxLength: 2000 } }),
      f('image', { id: 'screenshot', label: 'Скриншот', rules: { formats: ['png', 'jpg', 'webp'], maxSizeMb: 5 }, conditions: [
        { field: 'kind', operator: 'equals', value: 'Ошибка', action: 'show' },
      ] }),
    ]),
  },
  // ---------- заявки ----------
  {
    id: 'vacation',
    category: 'request',
    title: 'Заявление на отпуск',
    description: 'Даты отпуска, вид отпуска и замещающий сотрудник.',
    build: () => form('Заявление на отпуск', '', [
      f('text', { id: 'fullName', label: 'ФИО', required: true, width: 50, rules: { minLength: 3 } }),
      f('text', { id: 'department', label: 'Отдел', width: 50 }),
      f('select', { id: 'kind', label: 'Вид отпуска', options: ['Ежегодный оплачиваемый', 'Без сохранения зарплаты', 'Учебный'], required: true }),
      f('date', { id: 'from', label: 'С', required: true, width: 50 }),
      f('date', { id: 'to', label: 'По', required: true, width: 50 }),
      f('text', { id: 'deputy', label: 'Кто замещает', width: 50 }),
      f('textarea', { id: 'comment', label: 'Комментарий', size: 'sm' }),
    ], 'Отправить заявление'),
  },
  {
    id: 'it-ticket',
    category: 'request',
    title: 'Заявка в техподдержку',
    description: 'Категория, срочность и скриншот; для «Доступа» спрашиваем систему.',
    build: () => form('Заявка в техподдержку', 'Опишите проблему как можно подробнее.', [
      f('email', { id: 'email', label: 'Рабочая почта', required: true, width: 50 }),
      f('select', { id: 'category', label: 'Категория', options: ['Оборудование', 'Программы', 'Доступ', 'Сеть'], required: true, width: 50 }),
      f('text', { id: 'system', label: 'К какой системе нужен доступ', conditions: [
        { field: 'category', operator: 'equals', value: 'Доступ', action: 'show' },
        { field: 'category', operator: 'equals', value: 'Доступ', action: 'require' },
      ] }),
      f('select', { id: 'priority', label: 'Срочность', options: ['Низкая', 'Средняя', 'Высокая', 'Критическая'], width: 50 }),
      f('text', { id: 'room', label: 'Кабинет', width: 50, rules: { maxLength: 10 } }),
      f('textarea', { id: 'details', label: 'Описание', required: true, rules: { minLength: 10, maxLength: 2000 } }),
      f('image', { id: 'screenshot', label: 'Скриншот', rules: { formats: ['png', 'jpg', 'webp'], maxSizeMb: 5 } }),
    ], 'Создать заявку'),
  },
  {
    id: 'partnership',
    category: 'request',
    title: 'Заявка на партнёрство',
    description: 'Компания, ИНН, сайт и формат сотрудничества.',
    build: () => form('Стать партнёром', '', [
      f('text', { id: 'company', label: 'Компания', required: true, width: 50 }),
      f('text', { id: 'inn', label: 'ИНН', required: true, width: 50, rules: { pattern: '\\d{10}|\\d{12}', errorMessage: 'ИНН — 10 или 12 цифр' } }),
      f('text', { id: 'contact', label: 'Контактное лицо', required: true, width: 50, rules: { contentType: 'letters' } }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'site', label: 'Сайт', placeholder: 'https://', rules: { pattern: 'https?://.+', errorMessage: 'Адрес должен начинаться с http:// или https://' } }),
      f('select', { id: 'format', label: 'Формат сотрудничества', options: ['Реселлер', 'Интегратор', 'Технологический партнёр', 'Другое'], width: 50 }),
      f('textarea', { id: 'proposal', label: 'Ваше предложение', rules: { maxLength: 1500 } }),
    ]),
  },
  // ---------- анкеты ----------
  {
    id: 'client-card',
    category: 'profile',
    title: 'Анкета клиента',
    description: 'Контакты, день рождения и предпочтительный способ связи.',
    build: () => form('Анкета клиента', 'Заполните, чтобы получать персональные предложения.', [
      f('text', { id: 'lastName', label: 'Фамилия', required: true, width: 50, rules: { contentType: 'letters' } }),
      f('text', { id: 'firstName', label: 'Имя', required: true, width: 50, rules: { contentType: 'letters' } }),
      f('date', { id: 'birthday', label: 'День рождения', width: 50 }),
      f('select', { id: 'gender', label: 'Пол', options: ['Мужской', 'Женский', 'Не указывать'], width: 50 }),
      f('select', { id: 'channel', label: 'Как с вами связаться', options: ['Почта', 'Телефон', 'Мессенджер'], required: true, width: 50 }),
      f('email', { id: 'email', label: 'Почта', width: 50, conditions: [{ field: 'channel', operator: 'equals', value: 'Почта', action: 'require' }] }),
      f('text', { id: 'phone', label: 'Телефон', width: 50, rules: { pattern: '\\+7\\d{10}', errorMessage: 'Формат: +7XXXXXXXXXX' }, conditions: [{ field: 'channel', operator: 'notEquals', value: 'Почта', action: 'require' }] }),
      f('checkbox', { id: 'promo', label: 'Хочу получать акции и скидки' }),
    ]),
  },
  {
    id: 'medical',
    category: 'profile',
    title: 'Анкета пациента',
    description: 'Данные пациента, полис, аллергии; при «Да» просим уточнить.',
    build: () => form('Анкета пациента', '', [
      f('text', { id: 'fullName', label: 'ФИО', required: true, rules: { minLength: 3 } }),
      f('date', { id: 'birthDate', label: 'Дата рождения', required: true, width: 50, rules: { minDate: '1900-01-01' } }),
      f('text', { id: 'policy', label: 'Номер полиса ОМС', width: 50, rules: { maxLength: 16, contentType: 'digits' } }),
      f('select', { id: 'allergy', label: 'Есть аллергии?', options: ['Нет', 'Да'], required: true, width: 50 }),
      f('textarea', { id: 'allergyDetails', label: 'На что аллергия', size: 'sm', conditions: [
        { field: 'allergy', operator: 'equals', value: 'Да', action: 'show' },
        { field: 'allergy', operator: 'equals', value: 'Да', action: 'require' },
      ] }),
      f('textarea', { id: 'complaints', label: 'Жалобы', rules: { maxLength: 1000 } }),
      f('checkbox', { id: 'agree', label: 'Согласен(на) на обработку медицинских данных', required: true }),
    ]),
  },
  // ---------- опросы ----------
  {
    id: 'nps',
    category: 'survey',
    title: 'Индекс лояльности (NPS)',
    description: 'Оценка от 0 до 10 и вопрос «почему» для критиков.',
    build: () => form('Насколько вероятно, что вы порекомендуете нас?', '', [
      f('number', { id: 'score', label: 'Оценка от 0 до 10', required: true, rules: { min: 0, max: 10 } }),
      f('textarea', { id: 'why', label: 'Что нам стоит улучшить?', conditions: [
        { field: 'score', operator: 'lt', value: '7', action: 'show' },
        { field: 'score', operator: 'lt', value: '7', action: 'require' },
      ] }),
      f('textarea', { id: 'like', label: 'Что вам понравилось больше всего?', conditions: [
        { field: 'score', operator: 'gt', value: '8', action: 'show' },
      ] }),
    ], 'Ответить'),
  },
  {
    id: 'employee-survey',
    category: 'survey',
    title: 'Опрос вовлечённости сотрудников',
    description: 'Анонимный опрос о нагрузке, команде и руководстве.',
    build: () => form('Опрос вовлечённости', 'Опрос анонимный, ответы видит только HR.', [
      f('select', { id: 'workload', label: 'Как вы оцениваете нагрузку?', options: ['Низкая', 'Нормальная', 'Высокая', 'Чрезмерная'], required: true, width: 50 }),
      f('select', { id: 'team', label: 'Атмосфера в команде', options: RATING, required: true, width: 50 }),
      f('select', { id: 'manager', label: 'Поддержка руководителя', options: RATING, width: 50 }),
      f('select', { id: 'growth', label: 'Видите ли вы перспективы роста?', options: ['Да', 'Скорее да', 'Скорее нет', 'Нет'], width: 50 }),
      f('textarea', { id: 'ideas', label: 'Что бы вы изменили?', size: 'sm' }),
    ]),
  },
  {
    id: 'product-research',
    category: 'survey',
    title: 'Исследование продукта',
    description: 'Как часто пользуются, какие функции важны, чего не хватает.',
    build: () => form('Помогите нам стать лучше', '', [
      f('select', { id: 'frequency', label: 'Как часто вы пользуетесь продуктом?', options: ['Каждый день', 'Раз в неделю', 'Раз в месяц', 'Реже'], required: true }),
      f('select', { id: 'feature', label: 'Самая полезная функция', options: ['Конструктор', 'Шаблоны', 'Экспорт кода', 'Другое'], width: 50 }),
      f('text', { id: 'featureOther', label: 'Какая', width: 50, conditions: [{ field: 'feature', operator: 'equals', value: 'Другое', action: 'show' }] }),
      f('textarea', { id: 'missing', label: 'Чего не хватает?', rules: { maxLength: 1000 } }),
      f('email', { id: 'email', label: 'Почта, если готовы к интервью', width: 50 }),
    ]),
  },
  // ---------- мероприятия ----------
  {
    id: 'webinar',
    category: 'events',
    title: 'Регистрация на вебинар',
    description: 'Минимум полей: имя, почта, вопрос спикеру.',
    build: () => form('Регистрация на вебинар', 'Ссылку на трансляцию пришлём на почту.', [
      f('text', { id: 'name', label: 'Имя', required: true, width: 50 }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('textarea', { id: 'question', label: 'Вопрос спикеру', size: 'sm', rules: { maxLength: 500 } }),
      f('checkbox', { id: 'record', label: 'Прислать запись после эфира' }),
    ], 'Зарегистрироваться'),
  },
  {
    id: 'speaker',
    category: 'events',
    title: 'Заявка спикера',
    description: 'Тема доклада, уровень аудитории, длительность.',
    build: () => form('Стать спикером', '', [
      f('text', { id: 'fullName', label: 'ФИО', required: true, width: 50 }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'topic', label: 'Тема доклада', required: true, rules: { minLength: 5, maxLength: 120 } }),
      f('select', { id: 'level', label: 'Уровень аудитории', options: ['Начинающие', 'Средний', 'Эксперты'], width: 50 }),
      f('number', { id: 'duration', label: 'Длительность, мин', width: 50, rules: { min: 10, max: 90 } }),
      f('textarea', { id: 'abstract', label: 'Тезисы', required: true, rules: { minLength: 50, maxLength: 2000 } }),
      f('image', { id: 'photo', label: 'Фото для афиши', rules: { formats: ['png', 'jpg'], maxSizeMb: 5 } }),
    ], 'Отправить заявку'),
  },
  {
    id: 'booking',
    category: 'events',
    title: 'Бронирование переговорной',
    description: 'Дата, время, число участников и нужна ли техника.',
    build: () => form('Бронирование переговорной', '', [
      f('select', { id: 'room', label: 'Переговорная', options: ['Малая (4)', 'Средняя (8)', 'Большая (20)'], required: true, width: 50 }),
      f('date', { id: 'date', label: 'Дата', required: true, width: 50 }),
      f('text', { id: 'time', label: 'Время', placeholder: '14:00–15:00', required: true, width: 50, rules: { pattern: '\\d{2}:\\d{2}–\\d{2}:\\d{2}', errorMessage: 'Формат: 14:00–15:00' } }),
      f('number', { id: 'people', label: 'Участников', width: 50, rules: { min: 1, max: 20 } }),
      f('checkbox', { id: 'video', label: 'Нужна видеосвязь' }),
    ], 'Забронировать'),
  },
  // ---------- заказы и услуги ----------
  {
    id: 'order',
    category: 'orders',
    title: 'Оформление заказа',
    description: 'Товар, количество, доставка; адрес только для курьера.',
    build: () => form('Оформление заказа', '', [
      f('select', { id: 'product', label: 'Товар', options: ['Базовый', 'Стандарт', 'Премиум'], required: true, width: 50 }),
      f('number', { id: 'qty', label: 'Количество', required: true, width: 50, rules: { min: 1, max: 100 } }),
      f('select', { id: 'delivery', label: 'Доставка', options: ['Самовывоз', 'Курьер'], required: true, width: 50 }),
      f('date', { id: 'date', label: 'Желаемая дата', width: 50 }),
      f('textarea', { id: 'address', label: 'Адрес доставки', size: 'sm', conditions: [
        { field: 'delivery', operator: 'equals', value: 'Курьер', action: 'show' },
        { field: 'delivery', operator: 'equals', value: 'Курьер', action: 'require' },
      ] }),
      f('text', { id: 'phone', label: 'Телефон', required: true, width: 50, rules: { pattern: '\\+7\\d{10}', errorMessage: 'Формат: +7XXXXXXXXXX' } }),
      f('email', { id: 'email', label: 'Почта для чека', width: 50 }),
    ], 'Оформить'),
  },
  {
    id: 'calc',
    category: 'orders',
    title: 'Расчёт стоимости проекта',
    description: 'Тип проекта, бюджет, сроки и ТЗ во вложении.',
    build: () => form('Рассчитать стоимость', 'Ответим с оценкой в течение двух дней.', [
      f('select', { id: 'type', label: 'Что нужно сделать', options: ['Сайт', 'Мобильное приложение', 'Интеграция', 'Другое'], required: true }),
      f('number', { id: 'budget', label: 'Бюджет, ₽', width: 50, rules: { min: 0 } }),
      f('date', { id: 'deadline', label: 'Желаемый срок', width: 50 }),
      f('textarea', { id: 'task', label: 'Кратко о задаче', required: true, rules: { minLength: 20, maxLength: 3000 } }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'company', label: 'Компания', width: 50 }),
    ], 'Получить расчёт'),
  },
  {
    id: 'return',
    category: 'orders',
    title: 'Возврат товара',
    description: 'Номер заказа, причина, фото дефекта при браке.',
    build: () => form('Заявление на возврат', '', [
      f('text', { id: 'orderNo', label: 'Номер заказа', required: true, width: 50, rules: { contentType: 'digits', minLength: 6, maxLength: 10 } }),
      f('date', { id: 'bought', label: 'Дата покупки', required: true, width: 50 }),
      f('select', { id: 'reason', label: 'Причина', options: ['Не подошёл', 'Брак', 'Пришёл не тот товар'], required: true }),
      f('image', { id: 'defect', label: 'Фото дефекта', rules: { formats: ['png', 'jpg', 'webp'], maxSizeMb: 10 }, conditions: [
        { field: 'reason', operator: 'equals', value: 'Брак', action: 'show' },
        { field: 'reason', operator: 'equals', value: 'Брак', action: 'require' },
      ] }),
      f('select', { id: 'refund', label: 'Как вернуть деньги', options: ['На карту', 'На баланс магазина'], width: 50 }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
    ], 'Оформить возврат'),
  },
  // ---------- обучение ----------
  {
    id: 'course-signup',
    category: 'education',
    title: 'Запись на курс',
    description: 'Курс, уровень подготовки, удобный формат занятий.',
    build: () => form('Запись на курс', '', [
      f('text', { id: 'fullName', label: 'ФИО', required: true }),
      f('select', { id: 'course', label: 'Курс', options: ['Python', 'Аналитика данных', 'Frontend', 'Управление проектами'], required: true, width: 50 }),
      f('select', { id: 'level', label: 'Уровень', options: ['С нуля', 'Есть база', 'Продвинутый'], width: 50 }),
      f('select', { id: 'format', label: 'Формат', options: ['Онлайн', 'Очно'], width: 50 }),
      f('date', { id: 'start', label: 'Когда удобно начать', width: 50 }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('text', { id: 'phone', label: 'Телефон', width: 50, rules: { pattern: '\\+7\\d{10}', errorMessage: 'Формат: +7XXXXXXXXXX' } }),
    ], 'Записаться'),
  },
  {
    id: 'quiz',
    category: 'education',
    title: 'Тест после обучения',
    description: 'Короткая проверка знаний с вопросами-вариантами.',
    build: () => form('Проверка знаний', 'Выберите правильные ответы.', [
      f('text', { id: 'name', label: 'Имя', required: true, width: 50 }),
      f('email', { id: 'email', label: 'Почта', required: true, width: 50 }),
      f('select', { id: 'q1', label: '1. Какой тег задаёт поле ввода в HTML?', options: ['<div>', '<input>', '<span>'], required: true }),
      f('select', { id: 'q2', label: '2. Что проверяет регулярное выражение \\d+?', options: ['Буквы', 'Цифры', 'Пробелы'], required: true }),
      f('select', { id: 'q3', label: '3. Как называется перетаскивание элементов?', options: ['Drag and drop', 'Copy-paste', 'Scroll'], required: true }),
    ], 'Завершить тест'),
  },
  {
    id: 'course-feedback',
    category: 'education',
    title: 'Отзыв о курсе',
    description: 'Оценка преподавателя, материалов и пожелания.',
    build: () => form('Отзыв о курсе', '', [
      f('select', { id: 'teacher', label: 'Преподаватель', options: RATING, required: true, width: 50 }),
      f('select', { id: 'materials', label: 'Материалы', options: RATING, required: true, width: 50 }),
      f('select', { id: 'again', label: 'Пошли бы на следующий курс?', options: ['Да', 'Нет'], width: 50 }),
      f('textarea', { id: 'wish', label: 'Пожелания', size: 'sm' }),
    ]),
  },
  // ---------- HR и офис ----------
  {
    id: 'onboarding',
    category: 'hr',
    title: 'Анкета нового сотрудника',
    description: 'Данные для оформления, размер одежды и техника на рабочее место.',
    build: () => form('Добро пожаловать в команду!', 'Заполните анкету до первого рабочего дня.', [
      f('text', { id: 'fullName', label: 'ФИО', required: true }),
      f('date', { id: 'firstDay', label: 'Первый рабочий день', required: true, width: 50 }),
      f('text', { id: 'position', label: 'Должность', required: true, width: 50 }),
      f('select', { id: 'laptop', label: 'Ноутбук', options: ['Windows', 'macOS', 'Linux'], width: 50 }),
      f('select', { id: 'size', label: 'Размер футболки', options: ['S', 'M', 'L', 'XL', 'XXL'], width: 50 }),
      f('image', { id: 'photo', label: 'Фото для пропуска', required: true, rules: { formats: ['jpg', 'png'], maxSizeMb: 3 } }),
    ], 'Готово'),
  },
  {
    id: 'expense',
    category: 'hr',
    title: 'Авансовый отчёт',
    description: 'Сумма, дата и фото чека для возмещения расходов.',
    build: () => form('Возмещение расходов', '', [
      f('select', { id: 'kind', label: 'Тип расхода', options: ['Такси', 'Командировка', 'Представительские', 'Другое'], required: true, width: 50 }),
      f('number', { id: 'amount', label: 'Сумма, ₽', required: true, width: 50, rules: { min: 1 } }),
      f('date', { id: 'date', label: 'Дата расхода', required: true, width: 50 }),
      f('text', { id: 'project', label: 'Проект', width: 50 }),
      f('image', { id: 'receipt', label: 'Фото чека', required: true, rules: { formats: ['jpg', 'png', 'webp'], maxSizeMb: 10 } }),
      f('textarea', { id: 'note', label: 'Пояснение', size: 'sm', conditions: [{ field: 'kind', operator: 'equals', value: 'Другое', action: 'require' }] }),
    ], 'Отправить на согласование'),
  },
  {
    id: 'exit-interview',
    category: 'hr',
    title: 'Выходное интервью',
    description: 'Причина ухода и что могли бы улучшить.',
    build: () => form('Выходное интервью', 'Спасибо за работу! Ответы помогут нам стать лучше.', [
      f('select', { id: 'reason', label: 'Основная причина ухода', options: ['Зарплата', 'Рост', 'Руководитель', 'Переезд', 'Другое'], required: true }),
      f('textarea', { id: 'reasonOther', label: 'Расскажите подробнее', size: 'sm', conditions: [{ field: 'reason', operator: 'equals', value: 'Другое', action: 'show' }] }),
      f('select', { id: 'return', label: 'Вернулись бы к нам?', options: ['Да', 'Возможно', 'Нет'], width: 50 }),
      f('select', { id: 'recommend', label: 'Посоветуете нас как работодателя?', options: ['Да', 'Нет'], width: 50 }),
      f('textarea', { id: 'advice', label: 'Что нам улучшить?' }),
    ]),
  },
];
