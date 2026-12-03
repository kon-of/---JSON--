window.FieldRegistry = {
  // Текст, email, пароль, дата или выпадающий список (если есть enum)
  string(key, prop, value, onChange) {
    if (Array.isArray(prop.enum)) {
      const select = document.createElement('select');
      prop.enum.forEach(optionVal => {
        const opt = document.createElement('option');
        opt.value = optionVal;
        opt.textContent = optionVal;
        if (value === optionVal) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener('change', e => onChange(e.target.value));
      return select;
    }

    const input = document.createElement('input');
    const formatMap = { email: 'email', date: 'date', password: 'password' };
    input.type = formatMap[prop.format] || 'text';
    input.placeholder = prop.placeholder || '';
    input.value = value ?? '';
    input.addEventListener('input', e => onChange(e.target.value));
    return input;
  },

  // Числовое поле
  number(key, prop, value, onChange) {
    const input = document.createElement('input');
    input.type = 'number';
    input.placeholder = prop.placeholder || '';
    input.value = value ?? '';
    input.addEventListener('input', e => {
      onChange(e.target.value === '' ? '' : Number(e.target.value));
    });
    return input;
  },

  // Флаг / переключатель
  boolean(key, prop, value, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'checkbox-wrap';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(value);
    input.addEventListener('change', e => onChange(e.target.checked));
    wrap.append(input, document.createTextNode(prop.title || key));
    return wrap;
  },

  // Изображение по URL
  image(key, prop) {
    const img = document.createElement('img');
    img.className = 'schema-img';
    img.src = prop.url || '';
    img.alt = prop.title || 'Изображение';
    return img;
  },

  // Простая статическая таблица
  table(key, prop) {
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    (prop.columns || []).forEach(colName => {
      const th = document.createElement('th');
      th.textContent = colName;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    (prop.rows || []).forEach(row => {
      const tr = document.createElement('tr');
      row.forEach(cell => {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  },

  // Блок с повторяющимися строками (добавление/удаление по кнопке)
  repeater(key, prop, value, onChange, rerenderCallback) {
    const wrapper = document.createElement('div');
    const rows = Array.isArray(value) ? value : [];
    const itemProps = prop.properties || {};
    const colKeys = Object.keys(itemProps);

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    colKeys.forEach(cKey => {
      const th = document.createElement('th');
      th.textContent = itemProps[cKey].title || cKey;
      trHead.appendChild(th);
    });
    const thAct = document.createElement('th');
    thAct.style.width = '40px';
    trHead.appendChild(thAct);
    thead.appendChild(trHead);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    rows.forEach((rowObj, rowIdx) => {
      const tr = document.createElement('tr');
      colKeys.forEach(cKey => {
        const td = document.createElement('td');
        const subProp = itemProps[cKey];
        const renderer = window.FieldRegistry[subProp.type];
        if (renderer) {
          const ctrl = renderer(cKey, subProp, rowObj[cKey], newVal => {
            rows[rowIdx][cKey] = newVal;
            onChange(rows);
          });
          ctrl.dataset.fieldPath = `${key}.${rowIdx}.${cKey}`;
          td.appendChild(ctrl);
        }
        const err = document.createElement('div');
        err.className = 'field-error';
        err.id = `err-${key}-${rowIdx}-${cKey}`;
        td.appendChild(err);
        tr.appendChild(td);
      });

      const tdDel = document.createElement('td');
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-danger';
      btnDel.textContent = '✕';
      btnDel.onclick = () => {
        rows.splice(rowIdx, 1);
        onChange(rows);
        rerenderCallback();
      };
      tdDel.appendChild(btnDel);
      tr.appendChild(tdDel);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrapper.appendChild(table);

    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'btn btn-secondary';
    btnAdd.style.marginTop = '8px';
    btnAdd.textContent = `+ Добавить ${prop.itemLabel || 'строку'}`;
    btnAdd.onclick = () => {
      const emptyRow = {};
      colKeys.forEach(cKey => {
        emptyRow[cKey] = Array.isArray(itemProps[cKey].enum) ? itemProps[cKey].enum[0] : '';
      });
      rows.push(emptyRow);
      onChange(rows);
      rerenderCallback();
    };
    wrapper.appendChild(btnAdd);
    return wrapper;
  }
};
