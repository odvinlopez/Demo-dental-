/* Proveedores y órdenes de compra */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { tab: 'ordenes', q: '', estado: '', tabla: {}, tablaO: {} };
  var ESTADOS_OC = { borrador: 'Borrador', enviada: 'Enviada', recibida: 'Recibida', cancelada: 'Cancelada' };

  function formProveedor(p) {
    var fields = [
      { name: 'nombre', label: 'Nombre / razón social', required: true, size: 'full' },
      { name: 'contacto', label: 'Persona de contacto' },
      { name: 'nit', label: 'NIT' },
      { name: 'telefono', label: 'Teléfono', type: 'tel', required: true },
      { name: 'email', label: 'Correo', type: 'email' },
      { name: 'direccion', label: 'Dirección', size: 'full' },
      { name: 'diasEntrega', label: 'Días de entrega', type: 'number', min: 0, max: 60, size: 'third' },
      { name: 'notas', label: 'Condiciones / notas', size: 'full', type: 'textarea', rows: 2 }
    ];
    UI.formModal({
      title: p ? 'Editar proveedor' : 'Nuevo proveedor', size: 'lg', fields: fields, values: p || { diasEntrega: 3 },
      onDelete: p ? function (m) {
        var usado = S.get('productos').some(function (x) { return x.proveedorId === p.id; });
        UI.confirm(usado ? 'Hay productos asociados a este proveedor; quedarán sin proveedor. ¿Eliminar?' : '¿Eliminar a ' + p.nombre + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) {
          if (!ok) return; S.remove('proveedores', p.id); m.close(); UI.toast('Proveedor eliminado.', 'success'); App.refresh();
        });
      } : null,
      onSubmit: function (v) {
        if (p) S.update('proveedores', p.id, v); else S.add('proveedores', v);
        UI.toast('Proveedor guardado.', 'success'); App.refresh();
      }
    });
  }

  /* ---------- Orden de compra: editor ---------- */
  function editarOrden(o) {
    o = o ? JSON.parse(JSON.stringify(o)) : { proveedorId: (S.get('proveedores')[0] || {}).id, fecha: U.hoy(), items: [], notas: '', estado: 'borrador' };
    var prods = S.get('productos'), pm = U.byId(prods);
    var provs = S.get('proveedores');
    var body = '<div class="form-grid"><div class="field"><label>Proveedor <span class="req">*</span></label><select id="oc-prov">' + provs.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field quarter"><label>Fecha</label><input type="date" id="oc-fecha" value="' + o.fecha + '"></div><div class="field quarter"><label>Número</label><input readonly value="' + esc(o.numero || D.siguienteNumero('ordenes', 'OC-', 4)) + '"></div>' +
      '<div class="field full"><label>Notas</label><input id="oc-notas" value="' + esc(o.notas || '') + '"></div></div>' +
      '<div class="row between" style="margin:16px 0 8px"><h3>Productos</h3><div class="row"><label class="check small"><input type="checkbox" id="solo-prov" checked>Solo productos de este proveedor</label><button class="btn sm" id="oc-add">' + icon('plus', 'sm') + 'Agregar línea</button></div></div>' +
      '<div class="card"><table class="table items-table"><thead><tr><th>Producto</th><th class="num" style="width:110px">Cantidad</th><th class="num" style="width:130px">Costo unit.</th><th class="num">Subtotal</th><th></th></tr></thead><tbody id="oc-items"></tbody></table></div>' +
      '<div class="total-box"><span>Total de la orden</span><b id="oc-total"></b></div>';
    UI.modal({
      title: o.id ? 'Editar orden ' + o.numero : 'Nueva orden de compra', size: 'xl', body: body,
      actions: [{ label: 'Cancelar', action: 'close' }, {
        label: 'Guardar borrador', cls: 'primary', icon: 'check', action: function (m) {
          leer(m);
          if (!o.proveedorId) { UI.toast('Selecciona un proveedor.', 'error'); return false; }
          if (!o.items.length) { UI.toast('Agrega al menos un producto.', 'error'); return false; }
          if (o.items.some(function (i) { return !(i.cantidad > 0) || !(i.costo >= 0) || !i.productoId; })) { UI.toast('Revisa cantidades y costos de cada línea.', 'error'); return false; }
          o.total = U.round2(U.sum(o.items, function (i) { return i.cantidad * i.costo; }));
          if (o.id) S.update('ordenes', o.id, o);
          else { o.numero = D.siguienteNumero('ordenes', 'OC-', 4); S.add('ordenes', o); }
          UI.toast('Orden ' + o.numero + ' guardada.', 'success'); st.tab = 'ordenes'; App.refresh();
        }
      }],
      onOpen: function (m) {
        var sel = m.el.querySelector('#oc-prov'); sel.value = o.proveedorId || '';
        function opciones() {
          var solo = m.el.querySelector('#solo-prov').checked;
          return prods.filter(function (p) { return !solo || p.proveedorId === sel.value; }).map(function (p) { return '<option value="' + p.id + '">' + esc(p.codigo + ' · ' + p.nombre) + ' (stock ' + U.n(p.stock) + ')</option>'; }).join('');
        }
        function pintar() {
          var ops = opciones();
          var tb = m.el.querySelector('#oc-items');
          tb.innerHTML = o.items.length ? o.items.map(function (i, k) {
            var extra = pm[i.productoId] && ops.indexOf('value="' + i.productoId + '"') < 0 ? '<option value="' + i.productoId + '">' + esc(pm[i.productoId].nombre) + '</option>' : '';
            return '<tr><td><select data-k="' + k + '" data-f="productoId"><option value="">— Selecciona —</option>' + extra + ops + '</select></td>' +
              '<td class="num"><input type="number" min="1" step="any" data-k="' + k + '" data-f="cantidad" value="' + i.cantidad + '" style="text-align:right"></td>' +
              '<td class="num"><input type="number" min="0" step="0.01" data-k="' + k + '" data-f="costo" value="' + i.costo + '" style="text-align:right"></td>' +
              '<td class="num">' + U.q(i.cantidad * i.costo) + '</td><td><button class="btn xs ghost" data-rm="' + k + '">' + icon('trash', 'sm') + '</button></td></tr>';
          }).join('') : '<tr><td colspan="5">' + UI.empty('Agrega productos a la orden.', 'cart') + '</td></tr>';
          o.items.forEach(function (i, k) { tb.querySelector('select[data-k="' + k + '"]').value = i.productoId || ''; });
          m.el.querySelector('#oc-total').textContent = U.q(U.sum(o.items, function (i) { return i.cantidad * i.costo; }));
        }
        var tb = m.el.querySelector('#oc-items');
        tb.onchange = function (e) {
          var k = e.target.getAttribute('data-k'); if (k === null) return;
          var f = e.target.getAttribute('data-f'), it = o.items[+k];
          if (f === 'productoId') { it.productoId = e.target.value; var p = pm[it.productoId]; if (p) { it.costo = p.costo; if (!it.cantidad) it.cantidad = Inventario.sugerido(p); } }
          else it[f] = +e.target.value;
          pintar();
        };
        tb.onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { o.items.splice(+b.getAttribute('data-rm'), 1); pintar(); } };
        m.el.querySelector('#oc-add').onclick = function () { o.items.push({ productoId: '', cantidad: 1, costo: 0 }); pintar(); };
        sel.onchange = function () { o.proveedorId = sel.value; pintar(); };
        m.el.querySelector('#solo-prov').onchange = pintar;
        pintar();
      }
    });
    function leer(m) {
      o.proveedorId = m.el.querySelector('#oc-prov').value;
      o.fecha = m.el.querySelector('#oc-fecha').value || U.hoy();
      o.notas = m.el.querySelector('#oc-notas').value;
    }
  }

  function ordenHtml(o) {
    var c = D.cfg(), prov = S.getById('proveedores', o.proveedorId) || {}, pm = U.byId(S.get('productos'));
    return '<div class="recibo" style="max-width:720px"><div class="r-head"><div><h2 style="margin:0">' + esc(c.nombre) + '</h2><div>' + esc(c.direccion) + '</div><div>NIT ' + esc(c.panel.nit || '') + '</div></div>' +
      '<div style="text-align:right"><div style="font-size:18px;font-weight:800">ORDEN DE COMPRA</div><div>' + esc(o.numero) + '</div><div>' + U.fecha(o.fecha) + '</div><div>' + ESTADOS_OC[o.estado] + '</div></div></div>' +
      '<div><b>Proveedor:</b> ' + esc(prov.nombre || '—') + ' · NIT ' + esc(prov.nit || '—') + '<br>' + esc(prov.contacto || '') + ' · ' + esc(prov.telefono || '') + ' · ' + esc(prov.email || '') + '</div>' +
      '<table><thead><tr><th>Código</th><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo</th><th class="num">Subtotal</th></tr></thead><tbody>' +
      o.items.map(function (i) { var p = pm[i.productoId] || {}; return '<tr><td>' + esc(p.codigo || '') + '</td><td>' + esc(p.nombre || '(eliminado)') + '</td><td class="num">' + U.n(i.cantidad) + ' ' + esc(p.unidad || '') + '</td><td class="num">' + U.q(i.costo) + '</td><td class="num">' + U.q(i.cantidad * i.costo) + '</td></tr>'; }).join('') +
      '</tbody></table><div class="r-total">Total: ' + U.q(o.total) + '</div>' + (o.notas ? '<p>Notas: ' + esc(o.notas) + '</p>' : '') + '</div>';
  }

  function verOrden(id) {
    var o = S.getById('ordenes', id); if (!o) return;
    var acc = [{ label: 'Imprimir', icon: 'printer', left: true, action: function () { UI.print(ordenHtml(o)); return false; } }];
    if (o.estado === 'borrador') {
      acc.push({ label: 'Eliminar', icon: 'trash', cls: 'danger', left: true, action: function () { UI.confirm('¿Eliminar la orden ' + o.numero + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('ordenes', o.id); UI.toast('Orden eliminada.', 'success'); App.refresh(); } }); } });
      acc.push({ label: 'Editar', icon: 'edit', action: function () { editarOrden(o); } });
      acc.push({ label: 'Marcar como enviada', cls: 'primary', icon: 'truck', action: function () { S.update('ordenes', o.id, { estado: 'enviada', fechaEnvio: U.hoy() }); UI.toast('Orden ' + o.numero + ' enviada al proveedor.', 'success'); App.refresh(); } });
    }
    if (o.estado === 'enviada') {
      acc.push({ label: 'Cancelar orden', cls: 'danger', left: true, action: function () { S.update('ordenes', o.id, { estado: 'cancelada' }); UI.toast('Orden cancelada.', 'success'); App.refresh(); } });
      acc.push({ label: 'Recibir mercadería', cls: 'primary', icon: 'download', action: function () { recibir(o); } });
    }
    acc.push({ label: 'Cerrar', action: 'close' });
    UI.modal({ title: 'Orden ' + o.numero, size: 'lg', body: '<div class="row" style="margin-bottom:12px"><span class="badge ' + o.estado + '">' + ESTADOS_OC[o.estado] + '</span>' + (o.fechaRecepcion ? '<span class="muted small">Recibida el ' + U.fecha(o.fechaRecepcion) + '</span>' : '') + '</div>' + ordenHtml(o), actions: acc });
  }

  function recibir(o) {
    var pm = U.byId(S.get('productos'));
    var body = '<p>Confirma las cantidades recibidas. Se sumarán al stock y se registrarán como entradas.</p><div class="card"><table class="table items-table"><thead><tr><th>Producto</th><th class="num">Pedido</th><th class="num" style="width:110px">Recibido</th><th style="width:130px">Lote</th><th style="width:150px">Vencimiento</th></tr></thead><tbody>' +
      o.items.map(function (i, k) { var p = pm[i.productoId] || {}; return '<tr><td>' + esc(p.nombre || '(eliminado)') + '</td><td class="num">' + U.n(i.cantidad) + '</td><td><input type="number" min="0" step="any" data-k="' + k + '" data-f="rec" value="' + i.cantidad + '" style="text-align:right"></td>' +
        '<td><input data-k="' + k + '" data-f="lote" value="' + esc(p.lote || '') + '"></td><td><input type="date" data-k="' + k + '" data-f="venc" value="' + esc(p.vencimiento || '') + '"></td></tr>'; }).join('') + '</tbody></table></div>';
    UI.modal({
      title: 'Recibir orden ' + o.numero, size: 'xl', body: body,
      actions: [{ label: 'Cancelar', action: 'close' }, {
        label: 'Confirmar recepción', cls: 'primary', icon: 'check', action: function (m) {
          var movs = [];
          o.items.forEach(function (i, k) {
            var g = function (f) { return m.el.querySelector('[data-k="' + k + '"][data-f="' + f + '"]').value; };
            var cant = +g('rec');
            if (cant > 0 && pm[i.productoId]) movs.push({ productoId: i.productoId, tipo: 'entrada', cantidad: cant, motivo: 'Recepción orden de compra ' + o.numero, referencia: o.id, lote: g('lote'), vencimiento: g('venc'), costo: i.costo });
          });
          D.aplicarMovimientos(movs, function (db) {
            var x = db.ordenes.filter(function (q) { return q.id === o.id; })[0];
            if (x) { x.estado = 'recibida'; x.fechaRecepcion = U.hoy(); }
          });
          UI.toast('Mercadería recibida: ' + movs.length + ' producto(s) actualizados en inventario.', 'success'); App.refresh();
        }
      }]
    });
  }

  function generarDesdeBajos() {
    var prods = S.get('productos').filter(function (p) { return p.activo !== false && +p.stock <= +p.stockMin; });
    var abiertas = S.get('ordenes').filter(function (o) { return o.estado === 'borrador' || o.estado === 'enviada'; });
    var enCurso = {}; abiertas.forEach(function (o) { o.items.forEach(function (i) { enCurso[i.productoId] = o.numero; }); });
    var omitidos = prods.filter(function (p) { return enCurso[p.id]; });
    var sinProv = prods.filter(function (p) { return !enCurso[p.id] && !p.proveedorId; });
    var porProv = U.groupBy(prods.filter(function (p) { return !enCurso[p.id] && p.proveedorId; }), 'proveedorId');
    var provs = U.byId(S.get('proveedores'));
    var keys = Object.keys(porProv);
    if (!keys.length) { UI.toast('No hay productos pendientes de pedir' + (omitidos.length ? ' (' + omitidos.length + ' ya están en órdenes abiertas).' : '.'), 'warn'); return; }
    UI.confirm('Se crearán ' + keys.length + ' orden(es) en borrador para ' + keys.map(function (k) { return (provs[k] || {}).nombre; }).join(', ') + '.' + (omitidos.length ? ' Se omiten ' + omitidos.length + ' producto(s) que ya están en órdenes abiertas.' : '') + (sinProv.length ? ' ' + sinProv.length + ' producto(s) no tienen proveedor.' : ''), { title: 'Generar órdenes de compra', ok: 'Generar' }).then(function (ok) {
      if (!ok) return;
      var base = +(D.siguienteNumero('ordenes', '', 4)) || 1;
      keys.forEach(function (k, idx) {
        var items = porProv[k].map(function (p) { return { productoId: p.id, cantidad: Inventario.sugerido(p), costo: p.costo }; });
        var n = String(base + idx); while (n.length < 4) n = '0' + n;
        S.add('ordenes', { numero: 'OC-' + n, proveedorId: k, fecha: U.hoy(), estado: 'borrador', items: items, total: U.round2(U.sum(items, function (i) { return i.cantidad * i.costo; })), notas: 'Generada automáticamente desde alertas de stock bajo.', fechaRecepcion: '' });
      });
      UI.toast(keys.length + ' orden(es) de compra creadas en borrador.', 'success');
      st.tab = 'ordenes'; st.estado = '';
      App.go('proveedores');
    });
  }

  function render(el) {
    var provs = S.get('proveedores'), ordenes = S.get('ordenes'), prods = S.get('productos');
    var pm = U.byId(provs);
    var abiertas = ordenes.filter(function (o) { return o.estado === 'borrador' || o.estado === 'enviada'; });
    el.innerHTML = '<div class="page-head"><div><h1>Proveedores y compras</h1><p>' + provs.length + ' proveedores · ' + abiertas.length + ' órdenes abiertas por ' + U.q(U.sum(abiertas, 'total')) + '</p></div><div class="row">' +
      '<button class="btn" id="gen">' + icon('sparkles') + 'Generar desde stock bajo</button><button class="btn" id="np">' + icon('plus') + 'Proveedor</button><button class="btn primary" id="no">' + icon('cart') + 'Nueva orden</button></div></div>' +
      UI.tabs([{ id: 'ordenes', label: 'Órdenes de compra', icon: 'cart', count: abiertas.length || '' }, { id: 'proveedores', label: 'Proveedores', icon: 'truck' }], st.tab) + '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; render(el); });
    el.querySelector('#gen').onclick = generarDesdeBajos;
    el.querySelector('#np').onclick = function () { formProveedor(); };
    el.querySelector('#no').onclick = function () { editarOrden(); };
    var box = el.querySelector('#tab');
    if (st.tab === 'proveedores') {
      var rows = provs.filter(function (p) { return U.match(st.q, [p.nombre, p.contacto, p.email, p.nit]); });
      box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Buscar proveedor…') + '</div></div><div id="tbl"></div></div>';
      UI.table(box.querySelector('#tbl'), {
        rows: rows, state: st.tabla, sort: { key: 'nombre' }, onRow: formProveedor,
        columns: [
          { key: 'nombre', label: 'Proveedor', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted">NIT ' + esc(r.nit || '—') + '</div>'; } },
          { key: 'contacto', label: 'Contacto', render: function (r) { return esc(r.contacto || '—') + '<div class="small muted">' + esc(r.telefono || '') + ' · ' + esc(r.email || '') + '</div>'; } },
          { key: 'productos', label: 'Productos', num: true, sort: function (r) { return prods.filter(function (p) { return p.proveedorId === r.id; }).length; }, render: function (r) { return prods.filter(function (p) { return p.proveedorId === r.id; }).length; } },
          { key: 'compras', label: 'Comprado (recibido)', num: true, sort: function (r) { return U.sum(ordenes.filter(function (o) { return o.proveedorId === r.id && o.estado === 'recibida'; }), 'total'); }, render: function (r) { return U.q(U.sum(ordenes.filter(function (o) { return o.proveedorId === r.id && o.estado === 'recibida'; }), 'total')); } },
          { key: 'diasEntrega', label: 'Entrega', num: true, render: function (r) { return (r.diasEntrega || 0) + ' días'; } },
          { label: '', cls: 'actions', render: function () { return '<button class="btn xs ghost" data-act="ed">' + icon('edit', 'sm') + '</button>'; } }
        ],
        onAction: function (a, r) { formProveedor(r); }
      });
      var s = box.querySelector('[data-search]'); s.oninput = U.debounce(function () { st.q = s.value; render(el); var i = el.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    } else {
      var lista = ordenes.filter(function (o) { return !st.estado || o.estado === st.estado; });
      box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar"><select id="f-est"><option value="">Todos los estados</option>' + Object.keys(ESTADOS_OC).map(function (k) { return '<option value="' + k + '"' + (st.estado === k ? ' selected' : '') + '>' + ESTADOS_OC[k] + '</option>'; }).join('') + '</select></div></div><div id="tbl"></div></div>';
      UI.table(box.querySelector('#tbl'), {
        rows: lista, state: st.tablaO, sort: { key: 'fecha', dir: 'desc' }, onRow: function (r) { verOrden(r.id); }, empty: 'No hay órdenes de compra.', emptyIcon: 'cart',
        columns: [
          { key: 'numero', label: 'N.º', render: function (r) { return '<b class="mono">' + esc(r.numero) + '</b>'; } },
          { key: 'fecha', label: 'Fecha', render: function (r) { return U.fecha(r.fecha); } },
          { key: 'prov', label: 'Proveedor', sort: function (r) { return (pm[r.proveedorId] || {}).nombre; }, render: function (r) { return esc((pm[r.proveedorId] || {}).nombre || '—'); } },
          { key: 'items', label: 'Líneas', num: true, sort: function (r) { return r.items.length; }, render: function (r) { return r.items.length; } },
          { key: 'total', label: 'Total', num: true, render: function (r) { return U.q(r.total); } },
          { key: 'estado', label: 'Estado', render: function (r) { return '<span class="badge ' + r.estado + '">' + ESTADOS_OC[r.estado] + '</span>'; } },
          { label: '', cls: 'actions', render: function (r) { return r.estado === 'enviada' ? '<button class="btn xs primary" data-act="rec">Recibir</button>' : r.estado === 'borrador' ? '<button class="btn xs" data-act="env">Enviar</button>' : ''; } }
        ],
        onAction: function (a, r) {
          if (a === 'rec') recibir(r);
          if (a === 'env') { S.update('ordenes', r.id, { estado: 'enviada', fechaEnvio: U.hoy() }); UI.toast('Orden ' + r.numero + ' enviada.', 'success'); App.refresh(); }
        }
      });
      box.querySelector('#f-est').onchange = function (e) { st.estado = e.target.value; render(el); };
    }
  }

  window.Proveedores = { generarDesdeBajos: generarDesdeBajos, verOrden: verOrden };
  App.modulo({ id: 'proveedores', titulo: 'Proveedores y compras', icono: 'truck', seccion: 'gestion', roles: ['admin', 'recepcion'], deps: ['proveedores', 'ordenes', 'productos'], render: render });
})();
