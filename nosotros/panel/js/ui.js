/* Componentes de interfaz: toasts, modales, formularios, tablas, pestañas, impresión */
(function (g) {
  'use strict';
  var esc = U.esc;
  var UI = {};

  /* ---------- Toasts ---------- */
  UI.toast = function (msg, type, opts) {
    opts = opts || {};
    var box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    var ic = { success: 'checkCircle', error: 'xCircle', warn: 'alert', web: 'globe' }[type] || 'info';
    t.innerHTML = icon(ic) + '<div class="t-body">' + (opts.title ? '<b>' + esc(opts.title) + '</b>' : '') + esc(msg) +
      (opts.action ? '<div style="margin-top:8px"><button class="btn xs primary t-act">' + esc(opts.action.label) + '</button></div>' : '') +
      '</div><button class="t-close" aria-label="Cerrar">&times;</button>';
    box.appendChild(t);
    function close() { t.style.transition = 'opacity .2s'; t.style.opacity = 0; setTimeout(function () { t.remove(); }, 200); }
    t.querySelector('.t-close').onclick = close;
    if (opts.action) t.querySelector('.t-act').onclick = function () { opts.action.fn(); close(); };
    setTimeout(close, opts.duration || (opts.action ? 9000 : 3800));
  };

  /* ---------- Modal ---------- */
  var abiertos = [];
  UI.modal = function (o) {
    var root = document.createElement('div');
    root.className = 'modal-root';
    root.innerHTML = '<div class="modal ' + (o.size || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '">' +
      '<div class="modal-head"><h2>' + esc(o.title) + (o.subtitle ? ' <span class="muted small" style="font-weight:500">' + esc(o.subtitle) + '</span>' : '') + '</h2>' +
      '<button class="btn ghost icon-only" data-close aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + (o.body || '') + '</div>' +
      (o.actions && o.actions.length ? '<div class="modal-foot"><div class="left"></div></div>' : '') + '</div>';
    document.body.appendChild(root);
    var m = { el: root, body: root.querySelector('.modal-body') };
    m.close = function () {
      root.remove();
      abiertos = abiertos.filter(function (x) { return x !== m; });
      document.removeEventListener('keydown', onKey);
      if (o.onClose) o.onClose();
    };
    function onKey(e) { if (e.key === 'Escape' && abiertos[abiertos.length - 1] === m) m.close(); }
    document.addEventListener('keydown', onKey);
    root.addEventListener('mousedown', function (e) { if (e.target === root) m.close(); });
    root.querySelector('[data-close]').onclick = m.close;
    if (o.actions) {
      var foot = root.querySelector('.modal-foot');
      o.actions.forEach(function (a) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.cls || '');
        b.innerHTML = (a.icon ? icon(a.icon) : '') + esc(a.label);
        if (a.id) b.id = a.id;
        b.onclick = function () {
          if (a.action === 'close' || !a.action) return m.close();
          var r = a.action(m);
          if (r !== false) m.close();
        };
        (a.left ? foot.querySelector('.left') : foot).appendChild(b);
      });
    }
    abiertos.push(m);
    if (o.onOpen) o.onOpen(m);
    var f = root.querySelector('input:not([type=hidden]):not([readonly]),select,textarea');
    if (f && o.autofocus !== false) setTimeout(function () { try { f.focus(); } catch (e) { /* */ } }, 30);
    return m;
  };
  UI.hayModal = function () { return abiertos.length > 0; };

  UI.confirm = function (msg, opts) {
    opts = opts || {};
    return new Promise(function (res) {
      var hecho = false;
      UI.modal({
        title: opts.title || 'Confirmar', size: 'sm', autofocus: false,
        body: '<p>' + esc(msg) + '</p>',
        onClose: function () { if (!hecho) res(false); },
        actions: [
          { label: 'Cancelar', action: 'close' },
          { label: opts.ok || 'Aceptar', cls: opts.danger ? 'danger solid' : 'primary', action: function () { hecho = true; res(true); } }
        ]
      });
    });
  };

  /* ---------- Formularios ---------- */
  function opts(list) { return (list || []).map(function (o) { return typeof o === 'object' ? o : { value: o, label: o }; }); }
  UI.field = function (f, v) {
    var id = 'f_' + f.name + '_' + Math.random().toString(36).slice(2, 6);
    var val = v === undefined || v === null ? (f.default !== undefined ? f.default : '') : v;
    var attrs = (f.required ? ' required' : '') + (f.min !== undefined ? ' min="' + f.min + '"' : '') + (f.max !== undefined ? ' max="' + f.max + '"' : '') +
      (f.step !== undefined ? ' step="' + f.step + '"' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') +
      (f.readonly ? ' readonly' : '') + (f.disabled ? ' disabled' : '') + (f.attrs || '');
    var input;
    if (f.type === 'select') {
      input = '<select id="' + id + '" name="' + f.name + '"' + attrs + '>' + (f.empty !== undefined ? '<option value="">' + esc(f.empty) + '</option>' : '') +
        opts(f.options).map(function (o) { return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(val) ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select>';
    } else if (f.type === 'textarea') {
      input = '<textarea id="' + id + '" name="' + f.name + '"' + attrs + (f.rows ? ' rows="' + f.rows + '"' : '') + '>' + esc(val) + '</textarea>';
    } else if (f.type === 'checkbox' || f.type === 'switch') {
      input = '<label class="check"><span class="switch"><input type="checkbox" id="' + id + '" name="' + f.name + '"' + (val ? ' checked' : '') + attrs + '><span></span></span>' + esc(f.text || '') + '</label>';
    } else if (f.type === 'html') {
      return '<div class="field ' + (f.size || 'full') + '">' + (f.label ? '<label>' + esc(f.label) + '</label>' : '') + f.html + '</div>';
    } else {
      var t = f.type === 'money' ? 'number' : (f.type || 'text');
      if (f.type === 'money' && f.step === undefined) attrs += ' step="0.01"';
      input = '<input id="' + id + '" type="' + t + '" name="' + f.name + '" value="' + esc(val) + '"' + attrs + (f.list ? ' list="' + f.list + '"' : '') + ' autocomplete="off">';
      if (f.datalist) input += '<datalist id="' + f.list + '">' + f.datalist.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist>';
    }
    return '<div class="field ' + (f.size || '') + '" data-field="' + f.name + '">' +
      (f.label ? '<label for="' + id + '">' + esc(f.label) + (f.required ? ' <span class="req">*</span>' : '') + '</label>' : '') +
      input + (f.help ? '<span class="help">' + esc(f.help) + '</span>' : '') + '<span class="err"></span></div>';
  };
  UI.form = function (fields, values) {
    values = values || {};
    return '<form class="form-grid" novalidate onsubmit="return false">' + fields.map(function (f) { return UI.field(f, values[f.name]); }).join('') + '</form>';
  };
  /** Lee y valida. Devuelve {ok, values} y marca errores en pantalla. */
  UI.readForm = function (root, fields) {
    var values = {}, ok = true, primero = null;
    fields.forEach(function (f) {
      if (f.type === 'html') return;
      var el = root.querySelector('[name="' + f.name + '"]');
      if (!el) return;
      var v;
      if (f.type === 'checkbox' || f.type === 'switch') v = el.checked;
      else if (f.type === 'number' || f.type === 'money') v = el.value === '' ? '' : +el.value;
      else v = el.value.trim();
      values[f.name] = v;
    });
    fields.forEach(function (f) {
      if (f.type === 'html') return;
      var wrap = root.querySelector('[data-field="' + f.name + '"]');
      if (!wrap) return;
      var v = values[f.name], err = '';
      if (f.required && (v === '' || v === null || v === undefined)) err = 'Este campo es obligatorio.';
      else if ((f.type === 'number' || f.type === 'money') && v !== '') {
        if (isNaN(v)) err = 'Número inválido.';
        else if (f.min !== undefined && v < f.min) err = 'Debe ser mayor o igual a ' + f.min + '.';
        else if (f.max !== undefined && v > f.max) err = 'Debe ser menor o igual a ' + f.max + '.';
      } else if (f.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) err = 'Correo electrónico inválido.';
      else if (f.type === 'tel' && v && !/^[+\d][\d\s\-()]{6,}$/.test(v)) err = 'Teléfono inválido.';
      if (!err && f.validate) err = f.validate(v, values) || '';
      wrap.classList.toggle('invalid', !!err);
      var e = wrap.querySelector('.err'); if (e) e.textContent = err;
      if (err) { ok = false; if (!primero) primero = wrap.querySelector('input,select,textarea'); }
    });
    if (primero) primero.focus();
    return { ok: ok, values: values };
  };
  /** Modal con formulario. onSubmit(values, modal) → false para mantener abierto. */
  UI.formModal = function (o) {
    var actions = [{ label: 'Cancelar', action: 'close' }];
    if (o.onDelete) actions.unshift({ label: 'Eliminar', cls: 'danger', icon: 'trash', left: true, action: function (m) { o.onDelete(m); return false; } });
    (o.extraActions || []).forEach(function (a) { actions.push(a); });
    actions.push({
      label: o.submitLabel || 'Guardar', cls: 'primary', icon: 'check', id: 'modal-submit',
      action: function (m) {
        var r = UI.readForm(m.el, o.fields);
        if (!r.ok) return false;
        return o.onSubmit(r.values, m);
      }
    });
    return UI.modal({
      title: o.title, subtitle: o.subtitle, size: o.size, onOpen: function (m) {
        m.el.querySelector('form').addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); m.el.querySelector('#modal-submit').click(); }
        });
        if (o.onOpen) o.onOpen(m);
      },
      body: (o.before || '') + UI.form(o.fields, o.values) + (o.after || ''), actions: actions
    });
  };

  /* ---------- Tabla de datos con orden y paginación ---------- */
  UI.table = function (container, o) {
    var st = o.state || {};
    if (st.page === undefined) st.page = 0;
    if (!st.sortKey && o.sort) { st.sortKey = o.sort.key; st.sortDir = o.sort.dir || 'asc'; }
    var cols = o.columns;
    function valor(c, r) { return c.sort ? c.sort(r) : r[c.key]; }
    function render() {
      var rows = o.rows.slice();
      if (st.sortKey) {
        var c = cols.filter(function (x) { return x.key === st.sortKey; })[0];
        if (c) rows.sort(function (a, b) {
          var x = valor(c, a), y = valor(c, b);
          if (typeof x === 'string') x = U.norm(x); if (typeof y === 'string') y = U.norm(y);
          if (x === y) return 0; if (x === undefined || x === null || x === '') return 1; if (y === undefined || y === null || y === '') return -1;
          return (x < y ? -1 : 1) * (st.sortDir === 'desc' ? -1 : 1);
        });
      }
      var ps = o.pageSize || 25, pages = Math.max(1, Math.ceil(rows.length / ps));
      if (st.page >= pages) st.page = pages - 1;
      var vis = o.pageSize === 0 ? rows : rows.slice(st.page * ps, st.page * ps + ps);
      var h = '<div class="table-wrap"><table class="table"><thead><tr>' + cols.map(function (c) {
        var sortable = c.key && c.sortable !== false;
        return '<th class="' + (c.num ? 'num ' : '') + (sortable ? 'sortable' : '') + '" ' + (sortable ? 'data-sort="' + c.key + '"' : '') + '>' + esc(c.label || '') +
          (st.sortKey === c.key ? ' <span class="arrow">' + (st.sortDir === 'desc' ? '▼' : '▲') + '</span>' : '') + '</th>';
      }).join('') + '</tr></thead><tbody>';
      if (!vis.length) h += '<tr><td colspan="' + cols.length + '"><div class="empty">' + icon(o.emptyIcon || 'search') + '<div>' + esc(o.empty || 'No hay registros que coincidan.') + '</div></div></td></tr>';
      vis.forEach(function (r) {
        h += '<tr data-id="' + esc(r.id) + '" class="' + (o.onRow ? 'clickable ' : '') + (o.rowClass ? o.rowClass(r) || '' : '') + '">' + cols.map(function (c) {
          return '<td class="' + (c.num ? 'num ' : '') + (c.cls || '') + '">' + (c.render ? c.render(r) : esc(r[c.key])) + '</td>';
        }).join('') + '</tr>';
      });
      h += '</tbody>' + (o.footer ? '<tfoot>' + o.footer(rows) + '</tfoot>' : '') + '</table></div>';
      if (o.pageSize !== 0 && rows.length > ps) {
        h += '<div class="pager"><span>' + (st.page * ps + 1) + '–' + Math.min(rows.length, st.page * ps + ps) + ' de ' + rows.length + '</span><span class="row">' +
          '<button class="btn xs" data-pg="-1"' + (st.page === 0 ? ' disabled' : '') + '>' + icon('chevronLeft', 'sm') + ' Anterior</button>' +
          '<span>Página ' + (st.page + 1) + ' / ' + pages + '</span>' +
          '<button class="btn xs" data-pg="1"' + (st.page >= pages - 1 ? ' disabled' : '') + '>Siguiente ' + icon('chevronRight', 'sm') + '</button></span></div>';
      } else if (rows.length && o.showCount !== false) {
        h += '<div class="pager"><span>' + rows.length + ' registro' + (rows.length === 1 ? '' : 's') + '</span></div>';
      }
      container.innerHTML = h;
    }
    container.onclick = function (e) {
      var th = e.target.closest('th[data-sort]');
      if (th) { var k = th.getAttribute('data-sort'); if (st.sortKey === k) st.sortDir = st.sortDir === 'asc' ? 'desc' : 'asc'; else { st.sortKey = k; st.sortDir = 'asc'; } render(); return; }
      var pg = e.target.closest('[data-pg]');
      if (pg) { st.page += +pg.getAttribute('data-pg'); render(); return; }
      var tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      var id = tr.getAttribute('data-id');
      var row = o.rows.filter(function (r) { return String(r.id) === id; })[0];
      var act = e.target.closest('[data-act]');
      if (act && (act.tagName === 'INPUT' || act.tagName === 'SELECT')) return;
      if (act) { e.stopPropagation(); if (o.onAction) o.onAction(act.getAttribute('data-act'), row, act); return; }
      if (e.target.closest('input,select,label,a,button')) return;
      if (o.onRow) o.onRow(row);
    };
    container.onchange = function (e) {
      var tr = e.target.closest('tr[data-id]'); var act = e.target.closest('[data-act]');
      if (!tr || !act || !o.onAction) return;
      var id = tr.getAttribute('data-id');
      o.onAction(act.getAttribute('data-act'), o.rows.filter(function (r) { return String(r.id) === id; })[0], act);
    };
    render();
    return { render: render, setRows: function (r) { o.rows = r; render(); } };
  };

  /* ---------- Pestañas ---------- */
  UI.tabs = function (items, activo) {
    return '<div class="tabs" role="tablist">' + items.map(function (t) {
      return '<button role="tab" data-tab="' + t.id + '" class="' + (t.id === activo ? 'active' : '') + '">' + (t.icon ? icon(t.icon, 'sm') : '') + esc(t.label) +
        (t.count ? ' <span class="badge ' + (t.countCls || '') + '">' + t.count + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  };
  UI.bindTabs = function (root, fn) {
    root.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { fn(b.getAttribute('data-tab')); }; });
  };

  UI.empty = function (msg, ic) { return '<div class="empty">' + icon(ic || 'info') + '<div>' + esc(msg) + '</div></div>'; };
  UI.switchHtml = function (act, checked, label) {
    return '<label class="switch" title="' + esc(label || '') + '"><input type="checkbox" data-act="' + act + '"' + (checked ? ' checked' : '') + '><span></span></label>';
  };
  UI.searchBox = function (val, ph) {
    return '<div class="search">' + icon('search', 'sm') + '<input type="search" data-search value="' + esc(val || '') + '" placeholder="' + esc(ph || 'Buscar…') + '"></div>';
  };

  /* ---------- Impresión ---------- */
  UI.print = function (html) {
    var area = document.getElementById('print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.innerHTML = html;
    document.body.classList.add('printing');
    var fin = function () { document.body.classList.remove('printing'); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    setTimeout(function () { window.print(); setTimeout(fin, 500); }, 50);
  };

  g.UI = UI;
})(window);
