window.StorageManager = {
  defaultSchema: {
    title: "Заявка на доступ к информационной системе",
    schema: {
      type: "object",
      required: ["fullName", "email"],
      properties: {
        fullName: { type: "string", title: "ФИО сотрудника", minLength: 3, placeholder: "Иванов Иван Иванович" },
        email: { type: "string", format: "email", title: "Рабочая почта", placeholder: "user@isands.ru" },
        role: { type: "string", title: "Роль в системе", enum: ["Системный аналитик", "Разработчик", "Администратор"] },
        experience: { type: "number", title: "Стаж (лет)", minimum: 0, maximum: 50 },
        isUrgent: { type: "boolean", title: "Срочный доступ" },
        systems: {
          type: "repeater",
          title: "Список запрашиваемых модулей",
          itemLabel: "модуль",
          required: ["moduleName"],
          properties: {
            moduleName: { type: "string", title: "Название модуля", minLength: 2 },
            accessLevel: { type: "string", title: "Права", enum: ["Чтение", "Редактирование"] }
          }
        }
      }
    },
    uischema: {
      type: "VerticalLayout",
      elements: [
        {
          type: "Group",
          label: "Данные пользователя",
          columns: 2,
          elements: [
            { type: "Control", scope: "fullName" },
            { type: "Control", scope: "email" },
            { type: "Control", scope: "role" },
            { type: "Control", scope: "experience" },
            { type: "Control", scope: "isUrgent" }
          ]
        },
        {
          type: "Group",
          label: "Настройка прав",
          columns: 1,
          elements: [
            { type: "Control", scope: "systems" }
          ]
        }
      ]
    }
  },

  downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  init() {
    const editor = document.getElementById('schemaEditor');
    editor.value = JSON.stringify(this.defaultSchema, null, 2);

    // Живое обновление при редактировании текста
    editor.addEventListener('input', () => FormApp.render());

    // Скачать текущую схему
    document.getElementById('btnDownloadSchema').addEventListener('click', () => {
      if (FormApp.currentContract) {
        this.downloadJson(FormApp.currentContract, 'form-schema.json');
      }
    });

    // Загрузить схему из файла
    const inputSchema = document.getElementById('inputSchemaFile');
    document.getElementById('btnLoadSchema').addEventListener('click', () => inputSchema.click());
    inputSchema.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        editor.value = ev.target.result;
        FormApp.state = {}; // сбрасываем старые ответы под новую схему
        FormApp.render();
      };
      reader.readAsText(file);
    });

    // Повторно открыть сохранённые ответы в форме
    const inputAnswers = document.getElementById('inputAnswersFile');
    document.getElementById('btnLoadAnswers').addEventListener('click', () => inputAnswers.click());
    inputAnswers.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          FormApp.state = JSON.parse(ev.target.result);
          FormApp.render();
        } catch (err) {
          alert('Некорректный JSON файл ответов');
        }
      };
      reader.readAsText(file);
    });

    // Первый рендер при запуске страницы
    FormApp.render();
  }
};

window.addEventListener('DOMContentLoaded', () => StorageManager.init());