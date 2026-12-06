/* Facturación y caja: cobros, presupuestos, saldos por paciente, cierre de caja, recibos */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { tab: 'cobros', periodo: 'mes', metodo: '', q: '', tabla: {}, tablaP: {}, estadoP: '', fechaCierre: U.hoy() };
  var F = {};

  function pacOptions(sel) {
    return '<option value="">— Selecciona paciente —</option>' + U.sortBy(S.get('pacientes'), function (p) { return U.norm(D.nombrePac(p)); }).map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(D.nombrePac(p)) + ' · ' + esc(p.telefono || '') + '</option>';
    }).join('');
  }
  function odoOptions(sel) { return '<option value="">—</option>' + D.odontologos().map(function (o) { return '<option value="' + o.id + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.nombre) + '</option>'; }).join(''); }

  /** Editor de líneas reutilizable (cobro y presupuesto) */
  function itemsEditor(m, items, onChange) {
    var servs = S.get('servicios');
    var sm = U.byId(servs);
    var tb = m.el.querySelector('#items');
    function pintar() {
      tb.innerHTML = items.map(function (i, k) {
        return '<tr><td><select data-k="' + k + '" data-f="servicioId"><option value="">Otro concepto</option>' + servs.map(function (s) { return '<option value="' + s.id + '"' + (s.id === i.servicioId ? ' selected' : '') + '>' + esc(s.nombre) + '</option>'; }).join('') + '</select></td>' +
          '<td><input data-k="' + k + '" data-f="descripcion" value="' + esc(i.descripcion) + '" placeholder="Descripción"></td>' +
          '<td class="num"><input type="number" min="1" step="1" data-k="' + k + '" data-f="cantidad" value="' + i.cantidad + '" style="text-align:right;width:70px"></td>' +
          '<td class="num"><input type="number" min="0" step="0.01" data-k="' + k + '" data-f="precio" value="' + i.precio + '" style="text-align:right;width:110px"></td>' +
          '<td class="num">' + U.q(i.cantidad * i.precio) + '</td><td><button class="btn xs ghost" data-rm="' + k + '"' + (items.length < 2 ? ' disabled' : '') + '>' + icon('trash', 'sm') + '</button></td></tr>';
      }).join('');
      onChange();
    }
    tb.onchange = function (e) {
      var k = e.target.getAttribute('data-k'); if (k === null) return;
      var f = e.target.getAttribute('data-f'), it = items[+k];
      if (f === 'servicioId') { it.servicioId = e.target.value; var s = sm[it.servicioId]; if (s) { it.descripcion = s.nombre; it.precio = s.precioDesde; } }
      else it[f] = f === 'descripcion' ? e.target.value : +e.target.value;
      pintar();
    };
    tb.onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b && !b.disabled) { items.splice(+b.getAttribute('data-rm'), 1); pintar(); } };
    m.el.querySelector('#add-item').onclick = function () { items.push({ servicioId: '', descripcion: '', cantidad: 1, precio: 0 }); pintar(); };
    pintar();
    return pintar;
  }
  var ITEMS_TABLE = '<div class="row between" style="margin:14px 0 8px"><h3>Detalle</h3><button class="btn sm" id="add-item">' + icon('plus', 'sm') + 'Agregar línea</button></div>' +
    '<div class="card table-wrap"><table class="table items-table"><thead><tr><th style="width:200px">Servicio</th><th>Descripción</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th><th></th></tr></thead><tbody id="items"></tbody></table></div>';

  /* ---------- Cobro ---------- */
  F.nuevoCobro = function (pre) {
    pre = pre || {};
    var cfg = D.cfg();
    var sv = pre.servicioId ? S.getById('servicios', pre.servicioId) : null;
    var items = [{ servicioId: sv ? sv.id : '', descripcion: sv ? sv.nombre : '', cantidad: 1, precio: sv ? sv.precioDesde : 0 }];
    var body = '<div class="form-grid">' +
      '<div class="field" data-field="pac"><label>Paciente <span class="req">*</span></label><select id="c-pac">' + pacOptions(pre.pacienteId) + '</select><span class="err"></span></div>' +
      '<div class="field quarter"><label>Fecha</label><input type="date" id="c-fecha" value="' + U.hoy() + '" max="' + U.hoy() + '"></div>' +
      '<div class="field quarter"><label>Odontólogo</label><select id="c-odo">' + odoOptions(pre.odontologoId) + '</select></div>' +
      '<div class="field full" id="pres-wrap"></div></div>' + ITEMS_TABLE +
      '<div class="form-grid" style="margin-top:14px"><div class="field quarter"><label>Descuento (Q)</label><input type="number" min="0" step="0.01" id="c-desc" value="0"></div>' +
      '<div class="field quarter"><label>Método de pago</label><select id="c-met">' + cfg.panel.metodosPago.map(function (m) { return '<option value="' + m + '">' + D.metodoLabel(m) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Referencia (boleta, voucher, transferencia)</label><input id="c-ref" placeholder="Opcional"></div></div>' +
      '<div class="total-box"><span class="muted" id="c-sub"></span><span>Total a cobrar</span><b id="c-total"></b></div><div class="field" data-field="total" style="align-items:flex-end"><span class="err"></span></div>';
    var pintar;
    UI.modal({
      title: 'Nuevo cobro', size: 'xl', body: body, autofocus: !pre.pacienteId,
      actions: [{ label: 'Cancelar', action: 'close' }, {
        label: 'Registrar cobro', cls: 'primary', icon: 'check', id: 'c-save', action: function (m) {
          var g = function (id) { return m.el.querySelector(id); };
          var pac = g('#c-pac').value, desc = +g('#c-desc').value || 0;
          var bruto = U.sum(items, function (i) { return i.cantidad * i.precio; });
          var total = U.round2(bruto - desc);
          var ok = true;
          m.el.querySelector('[data-field=pac]').classList.toggle('invalid', !pac);
          m.el.querySelector('[data-field=pac] .err').textContent = pac ? '' : 'Selecciona el paciente.';
          var errT = '';
          if (items.some(function (i) { return !i.descripcion || !(i.cantidad > 0) || i.precio < 0; })) errT = 'Cada línea necesita descripción, cantidad y precio.';
          else if (!(total > 0)) errT = 'El total debe ser mayor a Q0.00.';
          else if (desc < 0 || desc > bruto) errT = 'Descuento inválido.';
          var presId = g('#c-pres') ? g('#c-pres').value : '';
          if (!errT && presId) { var pr = S.getById('presupuestos', presId); var saldo = pr.total - D.abonadoPresupuesto(presId); if (total > saldo + 0.001) errT = 'El abono supera el saldo del presupuesto (' + U.q(saldo) + ').'; }
          var tw = m.el.querySelector('[data-field=total]'); tw.classList.toggle('invalid', !!errT); tw.querySelector('.err').textContent = errT;
          if (!pac || errT) ok = false;
          if (!ok) return false;
          var f = g('#c-fecha').value || U.hoy();
          var fecha = f === U.hoy() ? new Date().toISOString() : new Date(U.parse(f).setHours(12)).toISOString();
          var pago = S.add('pagos', {
            numero: D.siguienteNumero('pagos', 'R-'), fecha: fecha, pacienteId: pac, citaId: pre.citaId || null, presupuestoId: presId || null,
            odontologoId: g('#c-odo').value, items: items.map(function (i) { return { servicioId: i.servicioId, descripcion: i.descripcion, cantidad: i.cantidad, precio: i.precio }; }),
            descuento: desc, total: total, metodo: g('#c-met').value, referencia: g('#c-ref').value.trim(), usuario: App.user.nombre, anulado: false
          });
          UI.toast('Cobro ' + pago.numero + ' por ' + U.q(total) + ' registrado.', 'success', { action: { label: 'Imprimir recibo', fn: function () { F.verRecibo(pago.id); } } });
          App.refresh();
        }
      }],
      onOpen: function (m) {
        function total() {
          var bruto = U.sum(items, function (i) { return i.cantidad * i.precio; });
          var desc = +m.el.querySelector('#c-desc').value || 0;
          m.el.querySelector('#c-sub').textContent = desc ? 'Subtotal ' + U.q(bruto) + ' − desc. ' + U.q(desc) : '';
          m.el.querySelector('#c-total').textContent = U.q(bruto - desc);
        }
        pintar = itemsEditor(m, items, total);
        m.el.querySelector('#c-desc').oninput = total;
        function presupuestos() {
          var pac = m.el.querySelector('#c-pac').value;
          var lst = S.get('presupuestos').filter(function (p) { return p.pacienteId === pac && p.estado === 'aceptado' && p.total - D.abonadoPresupuesto(p.id) > 0.001; });
          var w = m.el.querySelector('#pres-wrap');
          w.innerHTML = lst.length ? '<label>Aplicar como abono a presupuesto</label><select id="c-pres"><option value="">No, cobro directo</option>' + lst.map(function (p) { return '<option value="' + p.id + '"' + (p.id === pre.presupuestoId ? ' selected' : '') + '>' + esc(p.numero) + ' · total ' + U.q(p.total) + ' · saldo ' + U.q(p.total - D.abonadoPresupuesto(p.id)) + '</option>'; }).join('') + '</select>' : '';
          var sel = w.querySelector('#c-pres');
          if (sel) {
            var aplicar = function () {
              var p = S.getById('presupuestos', sel.value);
              if (p) { var saldo = U.round2(p.total - D.abonadoPresupuesto(p.id)); items.splice(0, items.length, { servicioId: (p.items[0] || {}).servicioId || '', descripcion: 'Abono a presupuesto ' + p.numero, cantidad: 1, precio: saldo }); if (p.odontologoId) m.el.querySelector('#c-odo').value = p.odontologoId; pintar(); }
            };
            sel.onchange = aplicar; if (pre.presupuestoId) aplicar();
          }
        }
        m.el.querySelector('#c-pac').onchange = presupuestos;
        presupuestos();
      }
    });
  };

  F.verRecibo = function (id) {
    var p = S.getById('pagos', id); if (!p) return;
    var acc = [{ label: 'Cerrar', action: 'close' }, { label: 'Imprimir', cls: 'primary', icon: 'printer', action: function () { UI.print(D.reciboHtml(p)); return false; } }];
    if (!p.anulado && App.user.rol === 'admin') acc.unshift({ label: 'Anular', cls: 'danger', left: true, action: function () {
      UI.confirm('¿Anular el recibo ' + p.numero + '? Dejará de contar en caja y reportes.', { danger: true, ok: 'Anular' }).then(function (ok) { if (ok) { S.update('pagos', p.id, { anulado: true, anuladoPor: App.user.nombre }); UI.toast('Recibo anulado.', 'success'); App.refresh(); } });
    } });
    UI.modal({ title: 'Recibo ' + p.numero, size: 'lg', body: D.reciboHtml(p), actions: acc });
  };

  /* ---------- Presupuestos ---------- */
  F.editarPresupuesto = function (p0) {
    var p = p0 && p0.id ? S.getById('presupuestos', p0.id) : Object.assign({ fecha: U.hoy(), estado: 'pendiente', descuento: 0, notas: '', items: [{ servicioId: '', descripcion: '', cantidad: 1, precio: 0 }], validoHasta: U.addDays(U.hoy(), 30) }, p0 || {});
    var items = JSON.parse(JSON.stringify(p.items));
    var abonado = p.id ? D.abonadoPresupuesto(p.id) : 0;
    var body = (p.id ? '<div class="row" style="margin-bottom:12px"><span class="badge ' + p.estado + '">' + esc(p.estado) + '</span><span class="muted">Abonado: <b>' + U.q(abonado) + '</b> · Saldo: <b>' + U.q(Math.max(0, p.total - abonado)) + '</b></span></div>' : '') +
      '<div class="form-grid"><div class="field" data-field="pac"><label>Paciente <span class="req">*</span></label><select id="p-pac">' + pacOptions(p.pacienteId) + '</select><span class="err"></span></div>' +
      '<div class="field quarter"><label>Fecha</label><input type="date" id="p-fecha" value="' + p.fecha + '"></div><div class="field quarter"><label>Válido hasta</label><input type="date" id="p-val" value="' + (p.validoHasta || '') + '"></div>' +
      '<div class="field"><label>Odontólogo</label><select id="p-odo">' + odoOptions(p.odontologoId) + '</select></div>' +
      '<div class="field quarter"><label>Estado</label><select id="p-est"><option value="pendiente">Pendiente</option><option value="aceptado">Aceptado</option><option value="rechazado">Rechazado</option></select></div>' +
      '<div class="field quarter"><label>Descuento (Q)</label><input type="number" id="p-desc" min="0" step="0.01" value="' + (p.descuento || 0) + '"></div></div>' + ITEMS_TABLE +
      '<div class="field full" style="margin-top:12px"><label>Notas / plan de pagos</label><textarea id="p-notas" rows="2">' + esc(p.notas || '') + '</textarea></div>' +
      '<div class="total-box"><span>Total presupuesto</span><b id="p-total"></b></div><div class="field" data-field="total" style="align-items:flex-end"><span class="err"></span></div>';
    var acciones = [{ label: 'Cancelar', action: 'close' }];
    if (p.id) {
      acciones.unshift({ label: 'Imprimir', icon: 'printer', left: true, action: function () { UI.print(presupuestoHtml(p)); return false; } });
      if (!abonado) acciones.unshift({ label: 'Eliminar', icon: 'trash', cls: 'danger', left: true, action: function () { UI.confirm('¿Eliminar el presupuesto ' + p.numero + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('presupuestos', p.id); UI.toast('Presupuesto eliminado.', 'success'); App.refresh(); } }); } });
      if (p.estado === 'aceptado' && p.total - abonado > 0) acciones.push({ label: 'Registrar abono', icon: 'wallet', action: function () { F.nuevoCobro({ pacienteId: p.pacienteId, presupuestoId: p.id, odontologoId: p.odontologoId }); } });
    }
    acciones.push({
      label: 'Guardar', cls: 'primary', icon: 'check', action: function (m) {
        var g = function (id) { return m.el.querySelector(id); };
        var pac = g('#p-pac').value, desc = +g('#p-desc').value || 0;
        var total = U.round2(U.sum(items, function (i) { return i.cantidad * i.precio; }) - desc);
        m.el.querySelector('[data-field=pac]').classList.toggle('invalid', !pac);
        m.el.querySelector('[data-field=pac] .err').textContent = pac ? '' : 'Selecciona el paciente.';
        var err = items.some(function (i) { return !i.descripcion || !(i.cantidad > 0); }) ? 'Cada línea necesita descripción y cantidad.' : !(total > 0) ? 'El total debe ser mayor a 0.' : total < abonado ? 'El total no puede ser menor a lo ya abonado (' + U.q(abonado) + ').' : '';
        var tw = m.el.querySelector('[data-field=total]'); tw.classList.toggle('invalid', !!err); tw.querySelector('.err').textContent = err;
        if (!pac || err) return false;
        var datos = { pacienteId: pac, fecha: g('#p-fecha').value || U.hoy(), validoHasta: g('#p-val').value, odontologoId: g('#p-odo').value, estado: g('#p-est').value, descuento: desc, items: items, total: total, notas: g('#p-notas').value };
        if (p.id) S.update('presupuestos', p.id, datos); else S.add('presupuestos', Object.assign(datos, { numero: D.siguienteNumero('presupuestos', 'P-') }));
        UI.toast('Presupuesto guardado.', 'success'); App.refresh();
      }
    });
    UI.modal({
      title: p.id ? 'Presupuesto ' + p.numero : 'Nuevo presupuesto', size: 'xl', body: body, actions: acciones,
      onOpen: function (m) {
        m.el.querySelector('#p-est').value = p.estado;
        function total() { m.el.querySelector('#p-total').textContent = U.q(U.sum(items, function (i) { return i.cantidad * i.precio; }) - (+m.el.querySelector('#p-desc').value || 0)); }
        itemsEditor(m, items, total);
        m.el.querySelector('#p-desc').oninput = total;
      }
    });
  };
  function presupuestoHtml(p) {
    var c = D.cfg(), pac = S.getById('pacientes', p.pacienteId), odo = S.getById('equipo', p.odontologoId);
    return '<div class="recibo" style="max-width:700px"><div class="r-head"><div><h2 style="margin:0">' + esc(c.nombre) + '</h2><div>' + esc(c.direccion) + '</div><div>Tel. ' + esc(c.telefono) + '</div></div>' +
      '<div style="text-align:right"><div style="font-size:18px;font-weight:800">PRESUPUESTO</div><div>' + esc(p.numero) + '</div><div>' + U.fecha(p.fecha) + '</div><div>Válido hasta ' + U.fecha(p.validoHasta) + '</div></div></div>' +
      '<div><b>Paciente:</b> ' + esc(D.nombrePac(pac)) + (odo ? '<br><b>Odontólogo:</b> ' + esc(odo.nombre) : '') + '</div><table><thead><tr><th>Tratamiento</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th></tr></thead><tbody>' +
      p.items.map(function (i) { return '<tr><td>' + esc(i.descripcion) + '</td><td class="num">' + i.cantidad + '</td><td class="num">' + U.q(i.precio) + '</td><td class="num">' + U.q(i.cantidad * i.precio) + '</td></tr>'; }).join('') +
      '</tbody></table>' + (p.descuento ? '<div style="text-align:right">Descuento: −' + U.q(p.descuento) + '</div>' : '') + '<div class="r-total">Total: ' + U.q(p.total) + '</div>' + (p.notas ? '<p>' + esc(p.notas) + '</p>' : '') + '<div class="r-foot">Precios en quetzales. Sujeto a evaluación clínica.</div></div>';
  }

  /* ---------- Pestañas ---------- */
  function rangoPeriodo() {
    var h = U.hoy();
    if (st.periodo === 'hoy') return [h, h];
    if (st.periodo === 'semana') return [U.startOfWeek(h), h];
    if (st.periodo === 'mes') return [h.slice(0, 8) + '01', h];
    if (st.periodo === 'mesAnt') { var d = U.parse(h); var a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); return [U.ymd(a), U.ymd(b)]; }
    return ['0000', '9999'];
  }
  function tabCobros(box) {
    var pm = U.byId(S.get('pacientes')), eq = U.byId(S.get('equipo'));
    var r = rangoPeriodo();
    var rows = S.get('pagos').filter(function (p) {
      var f = U.toYmd(p.fecha);
      if (f < r[0] || f > r[1]) return false;
      if (st.metodo && p.metodo !== st.metodo) return false;
      return U.match(st.q, [p.numero, D.nombrePac(pm[p.pacienteId]), (p.items || []).map(function (i) { return i.descripcion; }).join(' '), p.referencia]);
    });
    var validos = rows.filter(function (p) { return !p.anulado; });
    var porMet = U.groupBy(validos, 'metodo');
    box.innerHTML = '<div class="mini-stats"><div class="mini-stat"><div class="label">Total del período</div><div class="value">' + U.q(U.sum(validos, 'total')) + '</div></div>' +
      Object.keys(D.METODOS).filter(function (k) { return porMet[k]; }).map(function (k) { return '<div class="mini-stat"><div class="label">' + D.METODOS[k] + ' (' + porMet[k].length + ')</div><div class="value">' + U.q(U.sum(porMet[k], 'total')) + '</div></div>'; }).join('') + '</div>' +
      '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Recibo, paciente, concepto…') +
      '<select id="f-per"><option value="hoy">Hoy</option><option value="semana">Esta semana</option><option value="mes">Este mes</option><option value="mesAnt">Mes anterior</option><option value="todo">Todo</option></select>' +
      '<select id="f-met"><option value="">Todos los métodos</option>' + Object.keys(D.METODOS).map(function (k) { return '<option value="' + k + '">' + D.METODOS[k] + '</option>'; }).join('') + '</select>' +
      '<span class="spacer"></span><button class="btn sm" id="exp">' + icon('download', 'sm') + 'CSV</button></div></div><div id="tbl"></div></div>';
    box.querySelector('#f-per').value = st.periodo; box.querySelector('#f-met').value = st.metodo;
    UI.table(box.querySelector('#tbl'), {
      rows: rows, state: st.tabla, pageSize: 20, sort: { key: 'fecha', dir: 'desc' }, onRow: function (x) { F.verRecibo(x.id); }, empty: 'No hay cobros en el período.', emptyIcon: 'wallet',
      rowClass: function (x) { return x.anulado ? 'row-danger' : ''; },
      columns: [
        { key: 'numero', label: 'Recibo', sort: function (x) { return +String(x.numero).replace(/\D/g, ''); }, render: function (x) { return '<b class="mono">' + esc(x.numero) + '</b>' + (x.anulado ? ' <span class="badge danger">Anulado</span>' : ''); } },
        { key: 'fecha', label: 'Fecha', render: function (x) { return U.fechaHora(x.fecha); } },
        { key: 'paciente', label: 'Paciente', sort: function (x) { return D.nombrePac(pm[x.pacienteId]); }, render: function (x) { return pm[x.pacienteId] ? '<a href="#/pacientes/' + x.pacienteId + '">' + esc(D.nombrePac(pm[x.pacienteId])) + '</a>' : '<span class="muted">—</span>'; } },
        { key: 'concepto', label: 'Concepto', sortable: false, render: function (x) { return '<span class="small">' + esc((x.items || []).map(function (i) { return i.descripcion; }).join(', ')) + '</span>'; } },
        { key: 'odo', label: 'Odontólogo', sort: function (x) { return (eq[x.odontologoId] || {}).nombre || ''; }, render: function (x) { return '<span class="small">' + esc((eq[x.odontologoId] || {}).nombre || '—') + '</span>'; } },
        { key: 'metodo', label: 'Método', render: function (x) { return '<span class="badge">' + D.metodoLabel(x.metodo) + '</span>'; } },
        { key: 'total', label: 'Total', num: true, render: function (x) { return '<b' + (x.anulado ? ' style="text-decoration:line-through" class="muted"' : '') + '>' + U.q(x.total) + '</b>'; } },
        { label: '', cls: 'actions', render: function () { return '<button class="btn xs ghost" data-act="print" title="Imprimir recibo">' + icon('printer', 'sm') + '</button>'; } }
      ],
      footer: function (rs) { return '<tr><td colspan="6">Total (sin anulados)</td><td class="num">' + U.q(U.sum(rs.filter(function (x) { return !x.anulado; }), 'total')) + '</td><td></td></tr>'; },
      onAction: function (a, x) { UI.print(D.reciboHtml(x)); }
    });
    var s = box.querySelector('[data-search]'); s.oninput = U.debounce(function () { st.q = s.value; st.tabla.page = 0; tabCobros(box); var i = box.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    box.querySelector('#f-per').onchange = function (e) { st.periodo = e.target.value; st.tabla.page = 0; tabCobros(box); };
    box.querySelector('#f-met').onchange = function (e) { st.metodo = e.target.value; tabCobros(box); };
    box.querySelector('#exp').onclick = function () {
      U.csv('cobros-' + U.hoy() + '.csv', rows, [{ label: 'Recibo', key: 'numero' }, { label: 'Fecha', value: function (x) { return U.fechaHora(x.fecha); } }, { label: 'Paciente', value: function (x) { return D.nombrePac(pm[x.pacienteId]); } },
        { label: 'Concepto', value: function (x) { return (x.items || []).map(function (i) { return i.descripcion; }).join(' + '); } }, { label: 'Odontólogo', value: function (x) { return (eq[x.odontologoId] || {}).nombre || ''; } },
        { label: 'Método', value: function (x) { return D.metodoLabel(x.metodo); } }, { label: 'Referencia', key: 'referencia' }, { label: 'Descuento', key: 'descuento' }, { label: 'Total', key: 'total' }, { label: 'Anulado', value: function (x) { return x.anulado ? 'Sí' : 'No'; } }]);
    };
  }

  function tabPresupuestos(box) {
    var pm = U.byId(S.get('pacientes')), pagos = S.get('pagos');
    var rows = S.get('presupuestos').filter(function (p) { return !st.estadoP || p.estado === st.estadoP; });
    box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar"><select id="f-est"><option value="">Todos</option><option value="pendiente">Pendientes</option><option value="aceptado">Aceptados</option><option value="rechazado">Rechazados</option></select><span class="spacer"></span><button class="btn sm primary" id="np">' + icon('plus', 'sm') + 'Nuevo presupuesto</button></div></div><div id="tbl"></div></div>';
    box.querySelector('#f-est').value = st.estadoP;
    UI.table(box.querySelector('#tbl'), {
      rows: rows, state: st.tablaP, sort: { key: 'fecha', dir: 'desc' }, onRow: F.editarPresupuesto, empty: 'No hay presupuestos.',
      columns: [
        { key: 'numero', label: 'N.º', render: function (x) { return '<b class="mono">' + esc(x.numero) + '</b>'; } },
        { key: 'fecha', label: 'Fecha', render: function (x) { return U.fecha(x.fecha); } },
        { key: 'paciente', label: 'Paciente', sort: function (x) { return D.nombrePac(pm[x.pacienteId]); }, render: function (x) { return esc(D.nombrePac(pm[x.pacienteId]) || '—'); } },
        { key: 'trat', label: 'Tratamiento', sortable: false, render: function (x) { return '<span class="small">' + esc(x.items.map(function (i) { return i.descripcion; }).join(', ')) + '</span>'; } },
        { key: 'total', label: 'Total', num: true, render: function (x) { return U.q(x.total); } },
        { key: 'abonado', label: 'Abonado', num: true, sort: function (x) { return D.abonadoPresupuesto(x.id, pagos); }, render: function (x) { return U.q(D.abonadoPresupuesto(x.id, pagos)); } },
        { key: 'saldo', label: 'Saldo', num: true, sort: function (x) { return x.estado === 'aceptado' ? x.total - D.abonadoPresupuesto(x.id, pagos) : 0; }, render: function (x) { var s = x.total - D.abonadoPresupuesto(x.id, pagos); return x.estado === 'aceptado' ? '<b style="color:' + (s > 0 ? 'var(--warning)' : 'var(--success)') + '">' + U.q(s) + '</b>' : '<span class="muted">—</span>'; } },
        { key: 'estado', label: 'Estado', render: function (x) { return '<span class="badge ' + x.estado + '">' + esc(x.estado) + '</span>'; } },
        { label: '', cls: 'actions', render: function (x) { return x.estado === 'pendiente' ? '<button class="btn xs" data-act="acep">Aceptar</button>' : (x.estado === 'aceptado' && x.total - D.abonadoPresupuesto(x.id, pagos) > 0 ? '<button class="btn xs primary" data-act="abono">Abonar</button>' : ''); } }
      ],
      onAction: function (a, x) {
        if (a === 'acep') { S.update('presupuestos', x.id, { estado: 'aceptado' }); UI.toast('Presupuesto ' + x.numero + ' aceptado.', 'success'); App.refresh(); }
        if (a === 'abono') F.nuevoCobro({ pacienteId: x.pacienteId, presupuestoId: x.id, odontologoId: x.odontologoId });
      }
    });
    box.querySelector('#f-est').onchange = function (e) { st.estadoP = e.target.value; tabPresupuestos(box); };
    box.querySelector('#np').onclick = function () { F.editarPresupuesto(); };
  }

  function tabSaldos(box) {
    var pagos = S.get('pagos'), pres = S.get('presupuestos');
    var ids = {}; pres.filter(function (p) { return p.estado === 'aceptado'; }).forEach(function (p) { ids[p.pacienteId] = 1; });
    var rows = S.get('pacientes').filter(function (p) { return ids[p.id]; }).map(function (p) { var s = D.saldoPaciente(p.id, pagos, pres); return Object.assign({ id: p.id, nombre: D.nombrePac(p), telefono: p.telefono }, s); });
    var total = U.sum(rows, 'saldo');
    box.innerHTML = '<div class="mini-stats"><div class="mini-stat"><div class="label">Cuentas por cobrar</div><div class="value" style="color:var(--warning)">' + U.q(total) + '</div></div><div class="mini-stat"><div class="label">Pacientes con saldo</div><div class="value">' + rows.filter(function (r) { return r.saldo > 0; }).length + '</div></div></div><div class="card" id="tbl"></div>';
    UI.table(box.querySelector('#tbl'), {
      rows: rows, sort: { key: 'saldo', dir: 'desc' }, empty: 'Ningún paciente con presupuestos aceptados.',
      onRow: function (r) { App.go('pacientes/' + r.id); },
      columns: [
        { key: 'nombre', label: 'Paciente', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted">' + esc(r.telefono || '') + '</div>'; } },
        { key: 'presupuestado', label: 'Presupuestado (aceptado)', num: true, render: function (r) { return U.q(r.presupuestado); } },
        { key: 'abonado', label: 'Abonado', num: true, render: function (r) { return U.q(r.abonado); } },
        { key: 'saldo', label: 'Saldo', num: true, render: function (r) { return '<b style="color:' + (r.saldo > 0 ? 'var(--warning)' : 'var(--success)') + '">' + U.q(r.saldo) + '</b>'; } },
        { key: 'pct', label: 'Avance', sort: function (r) { return r.presupuestado ? r.abonado / r.presupuestado : 1; }, render: function (r) { var p = r.presupuestado ? Math.round(r.abonado / r.presupuestado * 100) : 100; return '<span class="stockbar" style="width:90px;margin:0"><i style="width:' + p + '%"></i></span> <span class="small">' + p + '%</span>'; } },
        { label: '', cls: 'actions', render: function (r) { return r.saldo > 0 ? '<button class="btn xs primary" data-act="ab">Abonar</button>' : ''; } }
      ],
      onAction: function (a, r) { F.nuevoCobro({ pacienteId: r.id }); }
    });
  }

  function tabCierre(box) {
    var f = st.fechaCierre;
    var pagos = S.get('pagos').filter(function (p) { return !p.anulado && U.toYmd(p.fecha) === f; });
    var cierres = S.get('cierres');
    var existente = cierres.filter(function (c) { return c.fecha === f; })[0];
    var tot = {}; Object.keys(D.METODOS).forEach(function (k) { tot[k] = 0; });
    pagos.forEach(function (p) { tot[p.metodo] = (tot[p.metodo] || 0) + p.total; });
    var sistema = U.sum(pagos, 'total');
    var fondo = existente ? existente.fondoInicial : 500;
    box.innerHTML = '<div class="grid cols-2 mb"><div class="card"><div class="card-head"><div><h3>Cierre de caja</h3><div class="sub">Arqueo diario de cobros registrados.</div></div><input type="date" id="cf" value="' + f + '" max="' + U.hoy() + '"></div><div class="card-body">' +
      (existente ? '<div class="alert ok mb">' + icon('checkCircle') + '<div>Caja cerrada por ' + esc(existente.usuario) + ' el ' + U.fechaHora(existente.creadoEn) + '. Puedes volver a registrarla para corregir.</div></div>' : '') +
      '<table class="table"><tbody>' + Object.keys(D.METODOS).map(function (k) { return '<tr><td>' + D.METODOS[k] + '</td><td class="num">' + pagos.filter(function (p) { return p.metodo === k; }).length + ' cobros</td><td class="num"><b>' + U.q(tot[k]) + '</b></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total del día</td><td class="num">' + pagos.length + '</td><td class="num">' + U.q(sistema) + '</td></tr></tfoot></table>' +
      '<div class="form-grid" style="margin-top:14px"><div class="field third"><label>Fondo inicial (Q)</label><input type="number" id="c-fondo" min="0" step="0.01" value="' + fondo + '"></div>' +
      '<div class="field third"><label>Efectivo esperado</label><input id="c-esp" readonly></div>' +
      '<div class="field third" data-field="cont"><label>Efectivo contado (Q) <span class="req">*</span></label><input type="number" id="c-cont" min="0" step="0.01" value="' + (existente ? existente.efectivoContado + fondo : '') + '"><span class="err"></span></div>' +
      '<div class="field full"><label>Observaciones</label><input id="c-notas" value="' + esc(existente ? existente.notas : '') + '"></div></div>' +
      '<div class="row between" style="margin-top:14px"><div id="c-dif" class="muted"></div><div class="row"><button class="btn" id="c-print">' + icon('printer') + 'Imprimir</button><button class="btn primary" id="c-save">' + icon('lock') + (existente ? 'Volver a cerrar' : 'Cerrar caja') + '</button></div></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Cobros del día</h3></div><div id="c-movs"></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Historial de cierres</h3></div><div id="c-hist"></div></div>';
    function calc() {
      var fo = +box.querySelector('#c-fondo').value || 0, cont = box.querySelector('#c-cont').value;
      box.querySelector('#c-esp').value = U.q(fo + tot.efectivo);
      if (cont === '') { box.querySelector('#c-dif').textContent = 'Ingresa el efectivo contado para ver la diferencia.'; return; }
      var dif = U.round2(+cont - (fo + tot.efectivo));
      box.querySelector('#c-dif').innerHTML = 'Diferencia: <b style="color:' + (dif === 0 ? 'var(--success)' : 'var(--critical)') + '">' + (dif > 0 ? '+' : '') + U.q(dif) + '</b> ' + (dif === 0 ? '(cuadra)' : dif > 0 ? '(sobrante)' : '(faltante)');
    }
    box.querySelector('#c-fondo').oninput = calc; box.querySelector('#c-cont').oninput = calc; calc();
    box.querySelector('#cf').onchange = function (e) { st.fechaCierre = e.target.value || U.hoy(); tabCierre(box); };
    var pm = U.byId(S.get('pacientes'));
    UI.table(box.querySelector('#c-movs'), { rows: pagos, pageSize: 8, empty: 'Sin cobros en esta fecha.', columns: [
      { key: 'numero', label: 'Recibo' }, { key: 'pac', label: 'Paciente', render: function (x) { return esc(D.nombrePac(pm[x.pacienteId]) || '—'); } },
      { key: 'metodo', label: 'Método', render: function (x) { return D.metodoLabel(x.metodo); } }, { key: 'total', label: 'Total', num: true, render: function (x) { return U.q(x.total); } }] });
    UI.table(box.querySelector('#c-hist'), { rows: cierres, pageSize: 10, sort: { key: 'fecha', dir: 'desc' }, empty: 'Sin cierres registrados.', columns: [
      { key: 'fecha', label: 'Fecha', render: function (x) { return U.fecha(x.fecha, 'dia'); } },
      { key: 'totalSistema', label: 'Total cobrado', num: true, render: function (x) { return U.q(x.totalSistema); } },
      { key: 'efectivoEsperado', label: 'Efectivo (ventas)', num: true, render: function (x) { return U.q(x.efectivoEsperado); } },
      { key: 'diferencia', label: 'Diferencia', num: true, render: function (x) { return '<b style="color:' + (x.diferencia ? 'var(--critical)' : 'var(--success)') + '">' + U.q(x.diferencia) + '</b>'; } },
      { key: 'usuario', label: 'Cerrado por' }, { key: 'notas', label: 'Notas', render: function (x) { return '<span class="small">' + esc(x.notas || '') + '</span>'; } }] });
    function datosCierre() {
      var fo = +box.querySelector('#c-fondo').value || 0, cont = +box.querySelector('#c-cont').value;
      return { fecha: f, totales: tot, totalSistema: sistema, efectivoEsperado: tot.efectivo, fondoInicial: fo, efectivoContado: U.round2(cont - fo), diferencia: U.round2(cont - fo - tot.efectivo), usuario: App.user.nombre, notas: box.querySelector('#c-notas').value, creadoEn: new Date().toISOString() };
    }
    box.querySelector('#c-save').onclick = function () {
      var w = box.querySelector('[data-field=cont]');
      if (box.querySelector('#c-cont').value === '') { w.classList.add('invalid'); w.querySelector('.err').textContent = 'Obligatorio.'; return; }
      var d = datosCierre();
      if (existente) S.update('cierres', existente.id, d); else S.add('cierres', d);
      UI.toast('Caja del ' + U.fecha(f) + ' cerrada. Diferencia: ' + U.q(d.diferencia) + '.', d.diferencia ? 'warn' : 'success');
      tabCierre(box);
    };
    box.querySelector('#c-print').onclick = function () {
      var c = D.cfg(), d = datosCierre();
      UI.print('<div class="recibo"><div class="r-head"><div><h2 style="margin:0">' + esc(c.nombre) + '</h2><div>Cierre de caja</div></div><div style="text-align:right"><b>' + U.fecha(f, 'larga') + '</b><div>' + esc(App.user.nombre) + '</div></div></div><table><tbody>' +
        Object.keys(D.METODOS).map(function (k) { return '<tr><td>' + D.METODOS[k] + '</td><td class="num">' + U.q(tot[k]) + '</td></tr>'; }).join('') + '<tr><td><b>Total cobrado</b></td><td class="num"><b>' + U.q(sistema) + '</b></td></tr>' +
        '<tr><td>Fondo inicial</td><td class="num">' + U.q(d.fondoInicial) + '</td></tr><tr><td>Efectivo esperado en caja</td><td class="num">' + U.q(d.fondoInicial + tot.efectivo) + '</td></tr>' +
        '<tr><td>Efectivo contado</td><td class="num">' + U.q(+box.querySelector('#c-cont').value || 0) + '</td></tr><tr><td><b>Diferencia</b></td><td class="num"><b>' + U.q(box.querySelector('#c-cont').value === '' ? 0 : d.diferencia) + '</b></td></tr></tbody></table>' +
        '<p>' + pagos.length + ' cobros registrados.</p><div class="r-foot">Firma: ______________________</div></div>');
    };
  }

  function render(el) {
    var hoy = U.hoy();
    var pagosHoy = S.get('pagos').filter(function (p) { return !p.anulado && U.toYmd(p.fecha) === hoy; });
    el.innerHTML = '<div class="page-head"><div><h1>Facturación y caja</h1><p>Hoy: ' + pagosHoy.length + ' cobros por ' + U.q(U.sum(pagosHoy, 'total')) + '</p></div><div class="row">' +
      '<button class="btn" id="npres">' + icon('clipboard') + 'Presupuesto</button><button class="btn primary" id="ncob">' + icon('wallet') + 'Nuevo cobro</button></div></div>' +
      UI.tabs([{ id: 'cobros', label: 'Cobros', icon: 'receipt' }, { id: 'presupuestos', label: 'Presupuestos', icon: 'clipboard' }, { id: 'saldos', label: 'Saldos por paciente', icon: 'users' }, { id: 'cierre', label: 'Cierre de caja', icon: 'lock' }], st.tab) + '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; render(el); });
    el.querySelector('#ncob').onclick = function () { F.nuevoCobro({}); };
    el.querySelector('#npres').onclick = function () { F.editarPresupuesto(); };
    ({ cobros: tabCobros, presupuestos: tabPresupuestos, saldos: tabSaldos, cierre: tabCierre })[st.tab](el.querySelector('#tab'));
  }

  window.Facturacion = F;
  App.modulo({ id: 'facturacion', titulo: 'Facturación y caja', icono: 'wallet', seccion: 'gestion', roles: ['admin', 'recepcion'], deps: ['pagos', 'presupuestos', 'cierres', 'pacientes'], render: render });
})();
