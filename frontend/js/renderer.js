window.FormApp = {
  state: {},
  currentContract: null,

  // Инициализация стартовых значений (например, первый элемент enum или пустой массив)
  initDefaults(schema) {
    const props = schema?.properties || {};
    for (const [key, prop] of Object.entries(props)) {
      if (this.state[key] === undefined) {
        if (Array.isArray(prop.enum) && prop.enum.length > 0) {
          this.state[key] = prop.enum[0];
        } else if (prop.type === 'boolean') {
          this.state[key] = false;
        } else if (prop.type === 'repeater') {
          this.state[key] = [];
        }
      }
    }
  },

  // Рекурсивный рендер узлов UI-схемы
  renderNode(uiNode, dataSchema) {
    if (!uiNode) return null;

    if (uiNode.type === 'VerticalLayout' || uiNode.type === 'Group') {
      const container = document.createElement('div');
      if (uiNode.type === 'Group') {
        container.className = 'form-section';
        if (uiNode.label) {
          const title = document.createElement('div');
          title.className = 'form-section-title';
          title.textContent = uiNode.label;
          container.appendChild(title);
        }
      }

      const inner = document.createElement('div');
      if (uiNode.columns && uiNode.columns > 1) {
        inner.className = 'grid-layout';
        inner.style.gridTemplateColumns = `repeat(${uiNode.columns}, 1fr)`;
      }

      (uiNode.elements || []).forEach(child => {
        const childEl = this.renderNode(child, dataSchema);
        if (childEl) inner.appendChild(childEl);
      });
      container.appendChild(inner);
      return container;
    }

    if (uiNode.type === 'Control') {
      const key = uiNode.scope;
      const prop = dataSchema?.properties?.[key];
      if (!prop) return null;

      const renderer = window.FieldRegistry[prop.type];
      if (!renderer) return null;

      const group = document.createElement('div');
      group.className = 'form-group';

      if (prop.type !== 'boolean') {
        const label = document.createElement('label');
        label.textContent = prop.title || key;
        if ((dataSchema.required || []).includes(key)) {
          const star = document.createElement('span');
          star.className = 'req-star';
          star.textContent = '*';
          label.appendChild(star);
        }
        group.appendChild(label);
      }

      const control = renderer(
        key,
        prop,
        this.state[key],
        newVal => { this.state[key] = newVal; },
        () => this.render()
      );
      control.dataset.fieldPath = key;
      group.appendChild(control);

      const errDiv = document.createElement('div');
      errDiv.className = 'field-error';
      errDiv.id = `err-${key}`;
      group.appendChild(errDiv);

      return group;
    }
    return null;
  },

  // Главная перерисовка формы
  render() {
    const editor = document.getElementById('schemaEditor');
    const errorBanner = document.getElementById('schemaError');
    const formEl = document.getElementById('dynamicForm');

    try {
      this.currentContract = JSON.parse(editor.value);
      errorBanner.textContent = '';
    } catch (e) {
      errorBanner.textContent = 'Ошибка JSON: ' + e.message;
      return;
    }

    this.initDefaults(this.currentContract.schema);
    formEl.innerHTML = '';

    if (this.currentContract.title) {
      const h1 = document.createElement('h1');
      h1.className = 'form-title';
      h1.textContent = this.currentContract.title;
      formEl.appendChild(h1);
    }

    const rootNode = this.renderNode(this.currentContract.uischema, this.currentContract.schema);
    if (rootNode) formEl.appendChild(rootNode);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn-primary';
    submitBtn.textContent = 'Сохранить и проверить';
    formEl.appendChild(submitBtn);
  }
};

// Обработка отправки формы (связь с модулем validation.js Ромы)
document.getElementById('dynamicForm').addEventListener('submit', e => {
  e.preventDefault();
  const resultBox = document.getElementById('resultOutput');

  // Очищаем старые ошибки
  document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
  document.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));

  // Вызываем валидацию Ромы (если она уже подключена в validation.js)
  let errors = {};
  if (typeof window.validateForm === 'function') {
    errors = window.validateForm(FormApp.state, FormApp.currentContract.schema);
  }

  const errorKeys = Object.keys(errors);
  if (errorKeys.length > 0) {
    errorKeys.forEach(path => {
      const input = document.querySelector(`[data-field-path="${path}"]`);
      if (input) input.classList.add('invalid');
      const errEl = document.getElementById(`err-${path.replace(/\./g, '-')}`);
      if (errEl) errEl.textContent = errors[path];
    });
    resultBox.hidden = true;
    return;
  }

  resultBox.hidden = false;
  resultBox.innerHTML =
    `<strong>Итоговый JSON ответов:</strong>\n` +
    `<button type="button" class="btn btn-secondary btn-sm" style="margin: 8px 0" onclick="StorageManager.downloadJson(FormApp.state, 'answers.json')">💾 Скачать ответы (.json)</button>\n` +
    JSON.stringify(FormApp.state, null, 2);
});