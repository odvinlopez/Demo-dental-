/* Inventario: productos, movimientos, alertas y consumo por servicio */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { tab: 'productos', q: '', cat: '', prov: '', estado: '', tablaP: {}, tablaM: {}, mq: '', mTipo: '', mDesde: '', mHasta: '', abierto: null, svc: '' };
  var CATS = ['Anestesia', 'Desechables', 'Restauración', 'Endodoncia', 'Ortodoncia', 'Higiene y prevención', 'Instrumental', 'Esterilización', 'Cirugía e implantes', 'Blanqueamiento', 'Radiología'];
  var UNIDADES = ['unidad', 'par', 'caja', 'cartucho', 'jeringa', 'frasco', 'kit', 'set', 'ml', 'litro', 'blíster', 'rollo', 'tira', 'dosis', 'vial'];

  function categorias() {
    var s = {}; CATS.forEach(function (c) { s[c] = 1; }); S.get('productos').forEach(function (p) { if (p.categoria) s[p.categoria] = 1; });
    return Object.keys(s).sort();
  }
  function puedeEditar() { return App.user.rol !== 'odontologo'; }

  /* ---------- Formulario de producto ---------- */
  function formProducto(p) {
    var provs = S.get('proveedores');
    var fields = [
      { name: 'codigo', label: 'Código', required: true, size: 'third', validate: function (v) { return S.get('productos').some(function (x) { return x.codigo.toLowerCase() === v.toLowerCase() && (!p || x.id !== p.id); }) ? 'Ya existe un producto con ese código.' : ''; } },
      { name: 'nombre', label: 'Nombre del producto', required: true, size: 'full' },
      { name: 'categoria', label: 'Categoría', required: true, list: 'dl-cats', datalist: categorias(), size: 'third' },
      { name: 'unidad', label: 'Unidad de medida', required: true, list: 'dl-uni', datalist: UNIDADES, size: 'third' },
      { name: 'stock', label: p ? 'Stock actual' : 'Stock inicial', type: 'number', required: true, min: 0, step: 'any', size: 'third', readonly: !!p, help: p ? 'Usa un movimiento de entrada, salida o ajuste para cambiarlo.' : 'Se registrará como entrada inicial.' },
      { name: 'stockMin', label: 'Stock mínimo', type: 'number', required: true, min: 0, step: 'any', size: 'third' },
      { name: 'costo', label: 'Costo unitario (Q)', type: 'money', required: true, min: 0, size: 'third' },
      { name: 'lote', label: 'Lote', size: 'third' },
      { name: 'vencimiento', label: 'Fecha de vencimiento', type: 'date', size: 'third', help: 'Déjalo vacío si no vence.' },
      { name: 'proveedorId', label: 'Proveedor', type: 'select', empty: 'Sin proveedor', options: provs.map(function (x) { return { value: x.id, label: x.nombre }; }) },
      { name: 'ubicacion', label: 'Ubicación', placeholder: 'Gabinete A1, bodega…' },
      { name: 'activo', label: 'Estado', type: 'checkbox', text: 'Producto activo', default: true }
    ];
    UI.formModal({
      title: p ? 'Editar producto' : 'Nuevo producto', size: 'lg', fields: fields, values: p || { activo: true, unidad: 'unidad', stock: 0, stockMin: 1, costo: '' },
      onDelete: p && App.user.rol === 'admin' ? function (m) {
        UI.confirm('¿Eliminar «' + p.nombre + '»? Su historial de movimientos se conservará.', { danger: true, ok: 'Eliminar' }).then(function (ok) {
          if (!ok) return; S.remove('productos', p.id); m.close(); UI.toast('Producto eliminado.', 'success'); App.go('inventario');
        });
      } : null,
      onSubmit: function (v) {
        if (p) { delete v.stock; S.update('productos', p.id, v); UI.toast('Producto actualizado.', 'success'); }
        else {
          var ini = +v.stock || 0; v.stock = 0;
          var nuevo = S.add('productos', v);
          if (ini > 0) D.aplicarMovimientos([{ productoId: nuevo.id, tipo: 'entrada', cantidad: ini, motivo: 'Stock inicial', lote: v.lote, vencimiento: v.vencimiento }]);
          UI.toast('Producto «' + v.nombre + '» creado.', 'success');
        }
        App.refresh();
      }
    });
  }

  /* ---------- Movimiento ---------- */
  function formMovimiento(prodId, tipo) {
    var prods = S.get('productos').filter(function (p) { return p.activo !== false || p.id === prodId; });
    var motivos = { entrada: ['Compra a proveedor', 'Donación / muestra médica', 'Devolución', 'Otro'], salida: ['Uso en consultorio', 'Producto vencido', 'Dañado / defectuoso', 'Préstamo', 'Otro'], ajuste: ['Conteo físico', 'Corrección de error', 'Otro'] };
    var fields = [
      { name: 'productoId', label: 'Producto', type: 'select', required: true, size: 'full', options: prods.map(function (p) { return { value: p.id, label: p.codigo + ' · ' + p.nombre + ' (stock ' + U.n(p.stock) + ' ' + p.unidad + ')' }; }) },
      { name: 'tipo', label: 'Tipo de movimiento', type: 'select', required: true, size: 'third', options: [{ value: 'entrada', label: 'Entrada (+)' }, { value: 'salida', label: 'Salida (−)' }, { value: 'ajuste', label: 'Ajuste (conteo)' }] },
      { name: 'cantidad', label: 'Cantidad', type: 'number', min: 0, step: 'any', size: 'third', validate: function (v, all) {
        if (all.tipo === 'ajuste') return '';
        if (!(v > 0)) return 'Ingresa una cantidad mayor a 0.';
        var p = S.getById('productos', all.productoId);
        if (all.tipo === 'salida' && p && v > +p.stock) return 'No hay stock suficiente (disponible: ' + U.n(p.stock) + ').';
        return '';
      } },
      { name: 'nuevoStock', label: 'Stock contado', type: 'number', min: 0, step: 'any', size: 'third', validate: function (v, all) { return all.tipo === 'ajuste' && (v === '' || v < 0) ? 'Indica el stock real contado.' : ''; } },
      { name: 'motivo', label: 'Motivo', type: 'select', required: true, options: [] },
      { name: 'referencia', label: 'Referencia / documento', placeholder: 'Factura, OC, nota…' },
      { name: 'lote', label: 'Lote (entrada)', size: 'third' },
      { name: 'vencimiento', label: 'Vencimiento (entrada)', type: 'date', size: 'third' },
      { name: 'costo', label: 'Costo unitario (entrada)', type: 'money', min: 0, size: 'third' },
      { name: 'detalle', label: 'Observaciones', size: 'full' },
      { name: 'preview', type: 'html', html: '<div class="alert" id="mov-prev"></div>' }
    ];
    UI.formModal({
      title: 'Registrar movimiento', size: 'lg', fields: fields, values: { productoId: prodId || (prods[0] || {}).id, tipo: tipo || 'entrada' }, submitLabel: 'Registrar',
      onOpen: function (m) {
        var f = function (n) { return m.el.querySelector('[name=' + n + ']'); };
        function sync() {
          var t = f('tipo').value, p = S.getById('productos', f('productoId').value);
          f('motivo').innerHTML = motivos[t].map(function (x) { return '<option>' + x + '</option>'; }).join('');
          ['lote', 'vencimiento', 'costo'].forEach(function (n) { m.el.querySelector('[data-field=' + n + ']').style.display = t === 'entrada' ? '' : 'none'; });
          m.el.querySelector('[data-field=cantidad]').style.display = t === 'ajuste' ? 'none' : '';
          m.el.querySelector('[data-field=nuevoStock]').style.display = t === 'ajuste' ? '' : 'none';
          if (p && t === 'entrada') { if (!f('lote').value) f('lote').value = p.lote || ''; if (!f('vencimiento').value) f('vencimiento').value = p.vencimiento || ''; if (!f('costo').value) f('costo').value = p.costo; }
          if (p && t === 'ajuste' && f('nuevoStock').value === '') f('nuevoStock').value = p.stock;
          prev();
        }
        function prev() {
          var t = f('tipo').value, p = S.getById('productos', f('productoId').value); if (!p) return;
          var c = +f('cantidad').value || 0, n = t === 'entrada' ? +p.stock + c : t === 'salida' ? +p.stock - c : +f('nuevoStock').value;
          m.el.querySelector('#mov-prev').innerHTML = icon('info') + '<div>Stock actual: <b>' + U.n(p.stock) + ' ' + esc(p.unidad) + '</b> → resultante: <b>' + U.n(Math.max(0, n)) + ' ' + esc(p.unidad) + '</b>' + (n <= +p.stockMin ? ' <span class="badge warning">bajo mínimo (' + U.n(p.stockMin) + ')</span>' : '') + '</div>';
        }
        f('tipo').onchange = sync; f('productoId').onchange = function () { f('lote').value = ''; f('vencimiento').value = ''; f('costo').value = ''; f('nuevoStock').value = ''; sync(); };
        f('cantidad').oninput = prev; f('nuevoStock').oninput = prev;
        sync();
      },
      onSubmit: function (v) {
        var mov = { productoId: v.productoId, tipo: v.tipo, cantidad: v.cantidad, motivo: v.motivo + (v.detalle ? ': ' + v.detalle : ''), referencia: v.referencia };
        if (v.tipo === 'ajuste') mov.nuevoStock = v.nuevoStock;
        if (v.tipo === 'entrada') { mov.lote = v.lote; mov.vencimiento = v.vencimiento; mov.costo = v.costo; }
        var r = D.aplicarMovimientos([mov])[0];
        var p = S.getById('productos', v.productoId);
        UI.toast('Movimiento registrado. Nuevo stock de ' + p.nombre + ': ' + U.n(p.stock) + ' ' + p.unidad + '.', 'success');
        if (r && +p.stock <= +p.stockMin) UI.toast('«' + p.nombre + '» quedó bajo el mínimo.', 'warn');
        App.refresh();
      }
    });
  }

  /* ---------- Detalle de producto ---------- */
  function detalle(id, onClose) {
    var p = S.getById('productos', id); if (!p) { UI.toast('Producto no encontrado.', 'warn'); return; }
    var prov = S.getById('proveedores', p.proveedorId);
    var movs = S.get('movimientos').filter(function (m) { return m.productoId === id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var cfg = D.cfg();
    var acciones = [{ label: 'Cerrar', action: 'close' }];
    if (puedeEditar()) acciones.unshift({ label: 'Editar', icon: 'edit', left: true, action: function () { formProducto(p); } });
    acciones.unshift({ label: 'Movimiento', icon: 'sliders', cls: 'primary', action: function () { formMovimiento(p.id); } });
    UI.modal({
      title: p.nombre, subtitle: p.codigo, size: 'xl', onClose: onClose,
      body: '<div class="mini-stats"><div class="mini-stat"><div class="label">Stock actual</div><div class="value">' + U.n(p.stock) + ' <span class="small muted">' + esc(p.unidad) + '</span></div>' + D.stockBadge(p) + '</div>' +
        '<div class="mini-stat"><div class="label">Stock mínimo</div><div class="value">' + U.n(p.stockMin) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Costo unitario</div><div class="value">' + U.q(p.costo) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Valor en inventario</div><div class="value">' + U.q(p.stock * p.costo) + '</div></div>' +
        '<div class="mini-stat"><div class="label">Vencimiento</div><div class="value" style="font-size:15px">' + (p.vencimiento ? U.fecha(p.vencimiento) : 'No vence') + '</div>' + (p.vencimiento ? D.vencBadge(p, cfg.panel.diasAlertaVencimiento) : '') + '</div></div>' +
        '<dl class="dl" style="margin-bottom:16px"><dt>Categoría</dt><dd>' + esc(p.categoria) + '</dd><dt>Lote</dt><dd>' + esc(p.lote || '—') + '</dd><dt>Proveedor</dt><dd>' + esc(prov ? prov.nombre + ' · ' + prov.telefono : '—') + '</dd><dt>Ubicación</dt><dd>' + esc(p.ubicacion || '—') + '</dd></dl>' +
        '<h3 style="margin-bottom:8px">Historial de movimientos</h3><div class="card" id="det-movs"></div>',
      actions: acciones,
      onOpen: function (m) {
        UI.table(m.el.querySelector('#det-movs'), {
          rows: movs, pageSize: 8, empty: 'Sin movimientos.',
          columns: [
            { key: 'fecha', label: 'Fecha', render: function (r) { return U.fechaHora(r.fecha); } },
            { key: 'tipo', label: 'Tipo', render: tipoBadge },
            { key: 'cantidad', label: 'Cantidad', num: true, render: cantidadFmt },
            { key: 'stockResultante', label: 'Stock', num: true, render: function (r) { return U.n(r.stockResultante); } },
            { key: 'motivo', label: 'Motivo', render: function (r) { return esc(r.motivo) + (r.referencia ? '<div class="small muted">Ref. ' + esc(r.referencia) + '</div>' : ''); } },
            { key: 'usuario', label: 'Usuario' }
          ]
        });
      }
    });
  }
  function tipoBadge(r) { return '<span class="badge ' + ({ entrada: 'success', salida: 'danger', ajuste: 'info' }[r.tipo]) + '">' + ({ entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste' }[r.tipo]) + '</span>'; }
  function cantidadFmt(r) { var s = r.tipo === 'entrada' ? '+' : r.tipo === 'salida' ? '−' : (r.cantidad >= 0 ? '+' : '−'); return '<b style="color:' + (s === '+' ? 'var(--success)' : 'var(--critical)') + '">' + s + U.n(Math.abs(r.cantidad)) + '</b>'; }

  /* ---------- Pestaña productos ---------- */
  function tabProductos(box) {
    var cfg = D.cfg(), dias = cfg.panel.diasAlertaVencimiento;
    var prods = S.get('productos'), provs = U.byId(S.get('proveedores'));
    var rows = prods.filter(function (p) {
      if (st.cat && p.categoria !== st.cat) return false;
      if (st.prov && p.proveedorId !== st.prov) return false;
      if (st.estado === 'bajo' && !(+p.stock <= +p.stockMin)) return false;
      if (st.estado === 'agotado' && +p.stock > 0) return false;
      if (st.estado === 'porVencer' && D.estadoVenc(p, dias) !== 'porVencer') return false;
      if (st.estado === 'vencido' && D.estadoVenc(p, dias) !== 'vencido') return false;
      if (st.estado === 'inactivo' && p.activo !== false) return false;
      if (st.estado !== 'inactivo' && p.activo === false && st.estado) return false;
      return U.match(st.q, [p.nombre, p.codigo, p.lote, p.ubicacion, p.categoria]);
    });
    box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Nombre, código, lote o ubicación…') +
      '<select id="f-cat"><option value="">Todas las categorías</option>' + categorias().map(function (c) { return '<option' + (st.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<select id="f-prov"><option value="">Todos los proveedores</option>' + S.get('proveedores').map(function (p) { return '<option value="' + p.id + '"' + (st.prov === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>'; }).join('') + '</select>' +
      '<select id="f-est"><option value="">Todos los estados</option><option value="bajo">Bajo mínimo</option><option value="agotado">Agotados</option><option value="porVencer">Por vencer</option><option value="vencido">Vencidos</option><option value="inactivo">Inactivos</option></select>' +
      '<span class="spacer"></span><button class="btn sm" id="exp">' + icon('download', 'sm') + 'CSV</button></div></div><div id="tbl"></div></div>';
    box.querySelector('#f-est').value = st.estado;
    UI.table(box.querySelector('#tbl'), {
      rows: rows, state: st.tablaP, pageSize: 25, sort: { key: 'nombre' },
      rowClass: function (r) { return +r.stock <= 0 || D.estadoVenc(r, dias) === 'vencido' ? 'row-danger' : (+r.stock <= +r.stockMin || D.estadoVenc(r, dias) ? 'row-warn' : ''); },
      onRow: function (r) { detalle(r.id); },
      columns: [
        { key: 'codigo', label: 'Código', render: function (r) { return '<span class="mono">' + esc(r.codigo) + '</span>'; } },
        { key: 'nombre', label: 'Producto', cls: 'wide', render: function (r) { return '<b>' + esc(r.nombre) + '</b>' + (r.activo === false ? ' <span class="badge">Inactivo</span>' : '') + '<div class="small muted">' + esc(r.categoria) + ' · ' + esc(r.ubicacion || 'sin ubicación') + '</div>'; } },
        { key: 'stock', label: 'Stock', num: true, cls: 'nowrap', sort: function (r) { return +r.stock; }, render: function (r) {
          var pct = Math.min(100, r.stockMin ? r.stock / (r.stockMin * 2) * 100 : 100);
          return '<b>' + U.n(r.stock) + '</b> <span class="small muted">' + esc(r.unidad) + '</span><span class="stockbar"><i class="' + (+r.stock <= +r.stockMin ? 'low' : pct < 75 ? 'mid' : '') + '" style="width:' + pct + '%"></i></span>';
        } },
        { key: 'stockMin', label: 'Mín.', num: true, render: function (r) { return U.n(r.stockMin); } },
        { key: 'estadoS', label: 'Estado', sort: function (r) { return { agotado: 0, bajo: 1, ok: 2 }[D.estadoStock(r)]; }, render: D.stockBadge },
        { key: 'lote', label: 'Lote', render: function (r) { return '<span class="mono">' + esc(r.lote || '—') + '</span>'; } },
        { key: 'vencimiento', label: 'Vence', cls: 'nowrap', sort: function (r) { return r.vencimiento || '9999'; }, render: function (r) { return D.vencBadge(r, dias); } },
        { key: 'proveedor', label: 'Proveedor', sort: function (r) { return (provs[r.proveedorId] || {}).nombre || ''; }, render: function (r) { return '<span class="small">' + esc((provs[r.proveedorId] || {}).nombre || '—') + '</span>'; } },
        { key: 'costo', label: 'Costo', num: true, render: function (r) { return U.q(r.costo); } },
        { key: 'valor', label: 'Valor', num: true, sort: function (r) { return r.stock * r.costo; }, render: function (r) { return U.q(r.stock * r.costo); } },
        { label: '', cls: 'actions', render: function () {
          return '<button class="btn xs" data-act="entrada" title="Entrada">' + icon('arrowDown', 'sm') + '</button> <button class="btn xs" data-act="salida" title="Salida">' + icon('arrowUp', 'sm') + '</button> ' +
            '<button class="btn xs" data-act="ajuste" title="Ajuste">' + icon('sliders', 'sm') + '</button>' + (puedeEditar() ? ' <button class="btn xs ghost" data-act="editar" title="Editar">' + icon('edit', 'sm') + '</button>' : '');
        } }
      ],
      footer: function (rs) { return '<tr><td colspan="9">Valor total de ' + rs.length + ' productos</td><td class="num">' + U.q(U.sum(rs, function (r) { return r.stock * r.costo; })) + '</td><td></td></tr>'; },
      onAction: function (act, r) { if (act === 'editar') formProducto(r); else formMovimiento(r.id, act); }
    });
    var s = box.querySelector('[data-search]');
    s.oninput = U.debounce(function () { st.q = s.value; st.tablaP.page = 0; tabProductos(box); var i = box.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    box.querySelector('#f-cat').onchange = function (e) { st.cat = e.target.value; st.tablaP.page = 0; tabProductos(box); };
    box.querySelector('#f-prov').onchange = function (e) { st.prov = e.target.value; st.tablaP.page = 0; tabProductos(box); };
    box.querySelector('#f-est').onchange = function (e) { st.estado = e.target.value; st.tablaP.page = 0; tabProductos(box); };
    box.querySelector('#exp').onclick = function () {
      U.csv('inventario-' + U.hoy() + '.csv', rows, [
        { label: 'Código', key: 'codigo' }, { label: 'Producto', key: 'nombre' }, { label: 'Categoría', key: 'categoria' }, { label: 'Unidad', key: 'unidad' },
        { label: 'Stock', key: 'stock' }, { label: 'Stock mínimo', key: 'stockMin' }, { label: 'Estado', value: function (r) { return D.estadoStock(r); } },
        { label: 'Lote', key: 'lote' }, { label: 'Vencimiento', key: 'vencimiento' }, { label: 'Proveedor', value: function (r) { return (provs[r.proveedorId] || {}).nombre || ''; } },
        { label: 'Costo unitario', key: 'costo' }, { label: 'Valor', value: function (r) { return U.round2(r.stock * r.costo); } }, { label: 'Ubicación', key: 'ubicacion' }
      ]);
    };
  }

  /* ---------- Pestaña movimientos ---------- */
  function tabMovimientos(box) {
    var prods = U.byId(S.get('productos'));
    var rows = S.get('movimientos').filter(function (m) {
      var p = prods[m.productoId] || {};
      if (st.mTipo && m.tipo !== st.mTipo) return false;
      var f = U.toYmd(m.fecha);
      if (st.mDesde && f < st.mDesde) return false;
      if (st.mHasta && f > st.mHasta) return false;
      return U.match(st.mq, [p.nombre, p.codigo, m.motivo, m.referencia, m.usuario]);
    });
    box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.mq, 'Producto, motivo, referencia…') +
      '<select id="m-tipo"><option value="">Todos los tipos</option><option value="entrada">Entradas</option><option value="salida">Salidas</option><option value="ajuste">Ajustes</option></select>' +
      '<label class="small muted">Desde</label><input type="date" id="m-desde" value="' + st.mDesde + '"><label class="small muted">Hasta</label><input type="date" id="m-hasta" value="' + st.mHasta + '">' +
      '<span class="spacer"></span><button class="btn sm" id="exp">' + icon('download', 'sm') + 'CSV</button></div></div><div id="tbl"></div></div>';
    box.querySelector('#m-tipo').value = st.mTipo;
    UI.table(box.querySelector('#tbl'), {
      rows: rows, state: st.tablaM, pageSize: 25, sort: { key: 'fecha', dir: 'desc' },
      columns: [
        { key: 'fecha', label: 'Fecha', render: function (r) { return U.fechaHora(r.fecha); } },
        { key: 'producto', label: 'Producto', sort: function (r) { return (prods[r.productoId] || {}).nombre || ''; }, render: function (r) { var p = prods[r.productoId]; return p ? '<a href="#/inventario/' + p.id + '">' + esc(p.nombre) + '</a><div class="small muted mono">' + esc(p.codigo) + '</div>' : '<span class="muted">(eliminado)</span>'; } },
        { key: 'tipo', label: 'Tipo', render: tipoBadge },
        { key: 'cantidad', label: 'Cantidad', num: true, render: cantidadFmt },
        { key: 'stockResultante', label: 'Stock ant. → nuevo', num: true, render: function (r) { return '<span class="muted">' + U.n(r.stockAnterior) + '</span> → <b>' + U.n(r.stockResultante) + '</b>'; } },
        { key: 'motivo', label: 'Motivo', render: function (r) { return esc(r.motivo) + (r.referencia ? '<div class="small muted">Ref. ' + esc(r.referencia) + '</div>' : ''); } },
        { key: 'usuario', label: 'Usuario' }
      ]
    });
    var s = box.querySelector('[data-search]');
    s.oninput = U.debounce(function () { st.mq = s.value; st.tablaM.page = 0; tabMovimientos(box); var i = box.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    box.querySelector('#m-tipo').onchange = function (e) { st.mTipo = e.target.value; st.tablaM.page = 0; tabMovimientos(box); };
    box.querySelector('#m-desde').onchange = function (e) { st.mDesde = e.target.value; tabMovimientos(box); };
    box.querySelector('#m-hasta').onchange = function (e) { st.mHasta = e.target.value; tabMovimientos(box); };
    box.querySelector('#exp').onclick = function () {
      U.csv('movimientos-inventario-' + U.hoy() + '.csv', rows, [
        { label: 'Fecha', value: function (r) { return U.fechaHora(r.fecha); } }, { label: 'Código', value: function (r) { return (prods[r.productoId] || {}).codigo; } },
        { label: 'Producto', value: function (r) { return (prods[r.productoId] || {}).nombre; } }, { label: 'Tipo', key: 'tipo' }, { label: 'Cantidad', key: 'cantidad' },
        { label: 'Stock anterior', key: 'stockAnterior' }, { label: 'Stock resultante', key: 'stockResultante' }, { label: 'Motivo', key: 'motivo' }, { label: 'Referencia', key: 'referencia' }, { label: 'Usuario', key: 'usuario' }
      ]);
    };
  }

  /* ---------- Pestaña alertas ---------- */
  function tabAlertas(box) {
    var dias = D.cfg().panel.diasAlertaVencimiento;
    var prods = S.get('productos').filter(function (p) { return p.activo !== false; }), provs = U.byId(S.get('proveedores'));
    var bajos = prods.filter(function (p) { return +p.stock <= +p.stockMin; });
    var venc = prods.filter(function (p) { return D.estadoVenc(p, dias); });
    box.innerHTML = '<div class="card mb"><div class="card-head"><div><h3>Stock bajo el mínimo</h3><div class="sub">' + bajos.length + ' producto(s). Cantidad sugerida = 2 × mínimo − stock actual.</div></div>' +
      (App.puede('proveedores') && bajos.length ? '<button class="btn primary sm" id="gen-oc">' + icon('cart', 'sm') + 'Generar órdenes de compra</button>' : '') + '</div><div id="t-bajos"></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Vencidos y próximos a vencer</h3><div class="sub">Ventana de alerta: ' + dias + ' días (configurable en Configuración).</div></div></div><div id="t-venc"></div></div>';
    UI.table(box.querySelector('#t-bajos'), {
      rows: bajos, pageSize: 0, sort: { key: 'ratio' }, empty: 'Ningún producto bajo el mínimo.', emptyIcon: 'checkCircle', onRow: function (r) { detalle(r.id); },
      columns: [
        { key: 'nombre', label: 'Producto', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted">' + esc(r.codigo) + ' · ' + esc(r.categoria) + '</div>'; } },
        { key: 'ratio', label: 'Stock / mínimo', num: true, sort: function (r) { return r.stockMin ? r.stock / r.stockMin : 0; }, render: function (r) { return '<b style="color:var(--critical)">' + U.n(r.stock) + '</b> / ' + U.n(r.stockMin) + ' ' + esc(r.unidad); } },
        { key: 'sugerido', label: 'Sugerido', num: true, sort: function (r) { return sugerido(r); }, render: function (r) { return '<b>' + U.n(sugerido(r)) + '</b>'; } },
        { key: 'prov', label: 'Proveedor', render: function (r) { return esc((provs[r.proveedorId] || {}).nombre || 'Sin proveedor'); } },
        { key: 'costoEst', label: 'Costo estimado', num: true, sort: function (r) { return sugerido(r) * r.costo; }, render: function (r) { return U.q(sugerido(r) * r.costo); } },
        { label: '', cls: 'actions', render: function () { return '<button class="btn xs" data-act="entrada">' + icon('arrowDown', 'sm') + 'Entrada</button>'; } }
      ],
      onAction: function (a, r) { formMovimiento(r.id, 'entrada'); }
    });
    UI.table(box.querySelector('#t-venc'), {
      rows: venc, pageSize: 0, sort: { key: 'vencimiento' }, empty: 'Nada vencido ni próximo a vencer.', emptyIcon: 'checkCircle', onRow: function (r) { detalle(r.id); },
      columns: [
        { key: 'nombre', label: 'Producto', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted">' + esc(r.codigo) + '</div>'; } },
        { key: 'lote', label: 'Lote', render: function (r) { return '<span class="mono">' + esc(r.lote || '—') + '</span>'; } },
        { key: 'vencimiento', label: 'Vencimiento', render: function (r) { return U.fecha(r.vencimiento) + ' ' + D.vencBadge(r, dias); } },
        { key: 'stock', label: 'Stock afectado', num: true, render: function (r) { return U.n(r.stock) + ' ' + esc(r.unidad); } },
        { key: 'valor', label: 'Valor en riesgo', num: true, sort: function (r) { return r.stock * r.costo; }, render: function (r) { return U.q(r.stock * r.costo); } },
        { label: '', cls: 'actions', render: function (r) { return D.estadoVenc(r, dias) === 'vencido' && puedeEditar() && r.stock > 0 ? '<button class="btn xs danger" data-act="baja">Dar de baja</button>' : ''; } }
      ],
      onAction: function (a, r) {
        UI.confirm('Se registrará una salida de ' + U.n(r.stock) + ' ' + r.unidad + ' de «' + r.nombre + '» por vencimiento.', { ok: 'Dar de baja', danger: true }).then(function (ok) {
          if (!ok) return;
          D.aplicarMovimientos([{ productoId: r.id, tipo: 'salida', cantidad: r.stock, motivo: 'Producto vencido (lote ' + (r.lote || '—') + ')' }]);
          UI.toast('Producto dado de baja.', 'success'); App.refresh();
        });
      }
    });
    var gen = box.querySelector('#gen-oc');
    if (gen) gen.onclick = function () { Proveedores.generarDesdeBajos(); };
  }
  function sugerido(p) { return Math.max(Math.ceil(+p.stockMin * 2 - +p.stock), Math.ceil(+p.stockMin) || 1); }

  /* ---------- Pestaña consumo por servicio ---------- */
  function tabConsumo(box) {
    var servs = S.get('servicios'), prods = S.get('productos'), pm = U.byId(prods);
    if (!st.svc || !servs.some(function (s) { return s.id === st.svc; })) st.svc = (servs[0] || {}).id;
    var sv = servs.filter(function (s) { return s.id === st.svc; })[0];
    var editable = puedeEditar();
    function costo(s) { return U.sum(s.insumos || [], function (i) { return (pm[i.productoId] || {}).costo * i.cantidad || 0; }); }
    box.innerHTML = '<div class="grid" style="grid-template-columns:300px 1fr"><div class="card"><div class="card-head"><h3>Servicios</h3></div><ul class="list">' +
      servs.map(function (s) { return '<li class="clickable" data-svc="' + s.id + '" style="' + (s.id === st.svc ? 'background:var(--primary-50)' : '') + '"><div style="flex:1"><b>' + esc(s.nombre) + '</b><div class="meta">' + (s.insumos || []).length + ' insumos · costo ' + U.q(costo(s)) + '</div></div>' + icon('chevronRight', 'sm') + '</li>'; }).join('') + '</ul></div>' +
      (sv ? '<div class="card"><div class="card-head"><div><h3>' + esc(sv.nombre) + '</h3><div class="sub">Insumos que se descuentan automáticamente al completar una cita de este servicio.</div></div>' + (editable ? '<button class="btn sm" id="add-ins">' + icon('plus', 'sm') + 'Agregar insumo</button>' : '') + '</div>' +
        '<div class="table-wrap"><table class="table items-table"><thead><tr><th>Insumo</th><th class="num" style="width:130px">Cantidad</th><th class="num">Costo</th><th></th></tr></thead><tbody id="ins-body"></tbody></table></div>' +
        '<div class="card-body"><div class="row between"><div class="muted small">Precio del servicio: <b>' + U.q(sv.precioDesde) + '</b> · Costo insumos: <b id="c-tot"></b> · Margen bruto: <b id="c-mar"></b></div>' +
        (editable ? '<button class="btn primary" id="save-ins">' + icon('check') + 'Guardar configuración</button>' : '') + '</div></div></div>' : '') + '</div>';
    box.querySelectorAll('[data-svc]').forEach(function (li) { li.onclick = function () { st.svc = li.getAttribute('data-svc'); tabConsumo(box); }; });
    if (!sv) return;
    var items = (sv.insumos || []).map(function (i) { return Object.assign({}, i); });
    var opts = prods.map(function (p) { return '<option value="' + p.id + '">' + esc(p.codigo + ' · ' + p.nombre) + '</option>'; }).join('');
    function pintar() {
      var tb = box.querySelector('#ins-body');
      tb.innerHTML = items.length ? items.map(function (i, k) {
        var p = pm[i.productoId] || {};
        return '<tr><td><select data-k="' + k + '" data-f="productoId"' + (editable ? '' : ' disabled') + '>' + opts + '</select></td><td class="num"><input type="number" min="0" step="any" data-k="' + k + '" data-f="cantidad" value="' + i.cantidad + '" style="text-align:right"' + (editable ? '' : ' disabled') + '><div class="small muted">' + esc(p.unidad || '') + '</div></td>' +
          '<td class="num">' + U.q((p.costo || 0) * i.cantidad) + '</td><td class="actions">' + (editable ? '<button class="btn xs ghost" data-rm="' + k + '">' + icon('trash', 'sm') + '</button>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="4">' + UI.empty('Sin insumos configurados.', 'box') + '</td></tr>';
      items.forEach(function (i, k) { tb.querySelector('select[data-k="' + k + '"]').value = i.productoId; });
      var c = U.sum(items, function (i) { return ((pm[i.productoId] || {}).costo || 0) * i.cantidad; });
      box.querySelector('#c-tot').textContent = U.q(c);
      box.querySelector('#c-mar').textContent = U.q(sv.precioDesde - c) + ' (' + (sv.precioDesde ? Math.round((sv.precioDesde - c) / sv.precioDesde * 100) : 0) + '%)';
    }
    pintar();
    if (!editable) return;
    var tb = box.querySelector('#ins-body');
    tb.onchange = function (e) { var k = e.target.getAttribute('data-k'); if (k === null) return; var f = e.target.getAttribute('data-f'); items[+k][f] = f === 'cantidad' ? +e.target.value : e.target.value; pintar(); };
    tb.onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { items.splice(+b.getAttribute('data-rm'), 1); pintar(); } };
    box.querySelector('#add-ins').onclick = function () { items.push({ productoId: prods[0].id, cantidad: 1 }); pintar(); };
    box.querySelector('#save-ins').onclick = function () {
      var malos = items.filter(function (i) { return !(i.cantidad > 0); });
      if (malos.length) { UI.toast('Las cantidades deben ser mayores a 0.', 'error'); return; }
      S.update('servicios', sv.id, { insumos: items });
      UI.toast('Consumo de «' + sv.nombre + '» guardado.', 'success'); tabConsumo(box);
    };
  }

  /* ---------- Render ---------- */
  function render(el, params) {
    var prods = S.get('productos').filter(function (p) { return p.activo !== false; });
    var dias = D.cfg().panel.diasAlertaVencimiento;
    var bajos = prods.filter(function (p) { return +p.stock <= +p.stockMin; }).length;
    var venc = prods.filter(function (p) { return D.estadoVenc(p, dias); }).length;
    var valor = U.sum(prods, function (p) { return p.stock * p.costo; });
    var hace30 = U.addDays(U.hoy(), -30);
    var pm = U.byId(S.get('productos'));
    var consumo30 = U.sum(S.get('movimientos').filter(function (m) { return m.tipo === 'salida' && U.toYmd(m.fecha) >= hace30; }), function (m) { return m.cantidad * ((pm[m.productoId] || {}).costo || 0); });
    el.innerHTML = '<div class="page-head"><div><h1>Inventario</h1><p>Productos, insumos y movimientos de stock</p></div><div class="row">' +
      '<button class="btn" id="mov">' + icon('sliders') + 'Registrar movimiento</button>' + (puedeEditar() ? '<button class="btn primary" id="nuevo">' + icon('plus') + 'Nuevo producto</button>' : '') + '</div></div>' +
      '<div class="mini-stats"><div class="mini-stat"><div class="label">Productos activos</div><div class="value">' + prods.length + '</div></div>' +
      '<div class="mini-stat"><div class="label">Valor del inventario</div><div class="value">' + U.q0(valor) + '</div></div>' +
      '<div class="mini-stat"><div class="label">Bajo mínimo</div><div class="value" style="color:' + (bajos ? 'var(--warning)' : 'inherit') + '">' + bajos + '</div></div>' +
      '<div class="mini-stat"><div class="label">Vencidos / por vencer</div><div class="value" style="color:' + (venc ? 'var(--warning)' : 'inherit') + '">' + venc + '</div></div>' +
      '<div class="mini-stat"><div class="label">Consumo últimos 30 días</div><div class="value">' + U.q0(consumo30) + '</div></div></div>' +
      UI.tabs([{ id: 'productos', label: 'Productos', icon: 'box' }, { id: 'movimientos', label: 'Movimientos', icon: 'list' }, { id: 'alertas', label: 'Alertas', icon: 'alert', count: bajos + venc || '', countCls: 'warning' }, { id: 'consumo', label: 'Consumo por servicio', icon: 'tooth' }], st.tab) +
      '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; render(el); });
    el.querySelector('#mov').onclick = function () { formMovimiento(); };
    var n = el.querySelector('#nuevo'); if (n) n.onclick = function () { formProducto(null); };
    var box = el.querySelector('#tab');
    ({ productos: tabProductos, movimientos: tabMovimientos, alertas: tabAlertas, consumo: tabConsumo })[st.tab](box);
    if (params && params[0] && params[0] !== st.abierto) {
      st.abierto = params[0];
      detalle(params[0], function () { st.abierto = null; history.replaceState(null, '', '#/inventario'); });
    }
  }

  window.Inventario = { movimiento: formMovimiento, detalle: detalle, sugerido: sugerido };
  App.modulo({ id: 'inventario', titulo: 'Inventario', icono: 'box', seccion: 'gestion', deps: ['productos', 'movimientos', 'proveedores', 'servicios', 'config'], render: render });
})();
