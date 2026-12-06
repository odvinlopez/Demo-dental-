/* Reportes: ingresos por período / servicio / odontólogo / método, consumo de inventario, citas */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { periodo: 'mes', desde: '', hasta: '' };

  function rango() {
    var h = U.hoy(), d = U.parse(h);
    switch (st.periodo) {
      case 'mes': return [h.slice(0, 8) + '01', h];
      case 'mesAnt': return [U.ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), U.ymd(new Date(d.getFullYear(), d.getMonth(), 0))];
      case '30': return [U.addDays(h, -29), h];
      case '3m': return [U.ymd(new Date(d.getFullYear(), d.getMonth() - 2, 1)), h];
      case '6m': return [U.ymd(new Date(d.getFullYear(), d.getMonth() - 5, 1)), h];
      case 'anio': return [d.getFullYear() + '-01-01', h];
      default: return [st.desde || U.addDays(h, -30), st.hasta || h];
    }
  }

  function seccion(id, titulo, sub) {
    return '<div class="card"><div class="card-head"><div><h3>' + titulo + '</h3>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><button class="btn xs" data-csv="' + id + '">' + icon('download', 'sm') + 'CSV</button></div><div class="card-body" id="g-' + id + '"></div><div id="t-' + id + '"></div></div>';
  }

  function render(el) {
    var r = rango(), a = r[0], b = r[1];
    var dentro = function (f) { var x = U.toYmd(f); return x >= a && x <= b; };
    var pagos = S.get('pagos').filter(function (p) { return !p.anulado && dentro(p.fecha); });
    var citas = D.citas().filter(function (c) { return dentro(c.fecha) && c.fecha <= U.hoy(); });
    var sv = U.byId(S.get('servicios')), eq = U.byId(S.get('equipo')), pm = U.byId(S.get('productos'));
    var salidas = S.get('movimientos').filter(function (m) { return m.tipo === 'salida' && dentro(m.fecha); });
    var ingresos = U.sum(pagos, 'total');
    var completadas = citas.filter(function (c) { return c.estado === 'completada'; }).length;
    var noAsist = citas.filter(function (c) { return c.estado === 'no_asistio'; }).length;
    var consumo = U.sum(salidas, function (m) { return m.cantidad * ((pm[m.productoId] || {}).costo || 0); });
    var dias = U.diffDays(b, a) + 1;

    el.innerHTML = '<div class="page-head"><div><h1>Reportes</h1><p>Del ' + U.fecha(a) + ' al ' + U.fecha(b) + ' (' + dias + ' días)</p></div><div class="row">' +
      '<select id="per"><option value="mes">Este mes</option><option value="mesAnt">Mes anterior</option><option value="30">Últimos 30 días</option><option value="3m">Últimos 3 meses</option><option value="6m">Últimos 6 meses</option><option value="anio">Este año</option><option value="custom">Personalizado…</option></select>' +
      (st.periodo === 'custom' ? '<input type="date" id="desde" value="' + a + '"><input type="date" id="hasta" value="' + b + '">' : '') + '</div></div>' +
      '<div class="mini-stats"><div class="mini-stat"><div class="label">Ingresos</div><div class="value">' + U.q(ingresos) + '</div></div>' +
      '<div class="mini-stat"><div class="label">Cobros</div><div class="value">' + pagos.length + '</div></div>' +
      '<div class="mini-stat"><div class="label">Ticket promedio</div><div class="value">' + U.q(pagos.length ? ingresos / pagos.length : 0) + '</div></div>' +
      '<div class="mini-stat"><div class="label">Citas completadas</div><div class="value">' + completadas + '</div></div>' +
      '<div class="mini-stat"><div class="label">Inasistencia</div><div class="value">' + (citas.length ? Math.round(noAsist / citas.length * 100) : 0) + '%</div></div>' +
      '<div class="mini-stat"><div class="label">Costo de insumos</div><div class="value">' + U.q(consumo) + '</div></div></div>' +
      '<div class="mb">' + seccion('periodo', 'Ingresos por ' + (dias <= 45 ? 'día' : 'mes'), 'Cobros registrados (sin anulados)') + '</div>' +
      '<div class="grid cols-2 mb">' + seccion('servicio', 'Ingresos por servicio', 'Descuentos prorrateados por línea') + seccion('odontologo', 'Ingresos por odontólogo', 'Incluye comisión estimada') + '</div>' +
      '<div class="grid cols-2 mb">' + seccion('inventario', 'Consumo de inventario', 'Salidas del período valoradas a costo') + '<div class="stack">' + seccion('metodo', 'Por método de pago') + seccion('citas', 'Citas por estado', 'Hasta hoy') + '</div></div>';
    el.querySelector('#per').value = st.periodo;
    el.querySelector('#per').onchange = function (e) { st.periodo = e.target.value; render(el); };
    if (st.periodo === 'custom') {
      el.querySelector('#desde').onchange = function (e) { st.desde = e.target.value; render(el); };
      el.querySelector('#hasta').onchange = function (e) { st.hasta = e.target.value; render(el); };
    }
    var datos = {};

    // Por período
    var serie = [];
    if (dias <= 45) {
      for (var f = a; f <= b; f = U.addDays(f, 1)) (function (f) { var v = U.sum(pagos.filter(function (p) { return U.toYmd(p.fecha) === f; }), 'total'); serie.push({ label: String(U.parse(f).getDate()), tipLabel: U.fecha(f, 'dia'), key: f, value: v, n: pagos.filter(function (p) { return U.toYmd(p.fecha) === f; }).length, tip: U.q(v) }); })(f);
    } else {
      var d = U.parse(a); d.setDate(1);
      while (U.ymd(d) <= b) { var k = U.monthKey(d); var ps = pagos.filter(function (p) { return U.monthKey(p.fecha) === k; }); serie.push({ label: U.MESES_C[d.getMonth()], tipLabel: U.MESES[d.getMonth()] + ' ' + d.getFullYear(), key: k, value: U.sum(ps, 'total'), n: ps.length, tip: U.q(U.sum(ps, 'total')) }); d.setMonth(d.getMonth() + 1); }
    }
    Charts.bars(el.querySelector('#g-periodo'), serie, { format: U.q0, axisFormat: U.qk, height: 220, aria: 'Ingresos por período' });
    datos.periodo = { rows: serie, cols: [{ label: 'Período', value: function (x) { return x.tipLabel; } }, { label: 'Cobros', key: 'n' }, { label: 'Ingresos', value: function (x) { return U.round2(x.value); } }] };

    // Por servicio
    var porS = {};
    pagos.forEach(function (p) { D.itemsNetos(p).forEach(function (i) { var k = i.servicioId || '_otro'; porS[k] = porS[k] || { id: k, nombre: (sv[k] || {}).nombre || 'Otros conceptos', n: 0, monto: 0 }; porS[k].n++; porS[k].monto += i.monto; }); });
    var rs = Object.keys(porS).map(function (k) { return porS[k]; }).sort(function (x, y) { return y.monto - x.monto; });
    Charts.hbars(el.querySelector('#g-servicio'), rs.map(function (x) { return { label: x.nombre, value: x.monto, display: U.qk(x.monto) }; }));
    tabla(el.querySelector('#t-servicio'), rs, [{ key: 'nombre', label: 'Servicio' }, { key: 'n', label: 'Líneas', num: true }, { key: 'monto', label: 'Ingresos', num: true, render: function (x) { return U.q(x.monto); } }, { key: 'pct', label: '%', num: true, sort: function (x) { return x.monto; }, render: function (x) { return ingresos ? Math.round(x.monto / ingresos * 100) + '%' : '—'; } }]);
    datos.servicio = { rows: rs, cols: [{ label: 'Servicio', key: 'nombre' }, { label: 'Líneas', key: 'n' }, { label: 'Ingresos', value: function (x) { return U.round2(x.monto); } }] };

    // Por odontólogo
    var ro = D.odontologos().map(function (o) {
      var m = U.sum(pagos.filter(function (p) { return p.odontologoId === o.id; }), 'total');
      return { id: o.id, nombre: o.nombre, monto: m, citas: citas.filter(function (c) { return c.odontologoId === o.id && c.estado === 'completada'; }).length, comision: m * (+o.comision || 0) / 100, pct: +o.comision || 0 };
    });
    var sinOdo = U.sum(pagos.filter(function (p) { return !eq[p.odontologoId]; }), 'total');
    if (sinOdo) ro.push({ id: '_', nombre: 'Sin asignar', monto: sinOdo, citas: 0, comision: 0, pct: 0 });
    Charts.hbars(el.querySelector('#g-odontologo'), ro.map(function (x) { return { label: x.nombre, value: x.monto, display: U.qk(x.monto) }; }));
    tabla(el.querySelector('#t-odontologo'), ro, [{ key: 'nombre', label: 'Odontólogo' }, { key: 'citas', label: 'Citas', num: true }, { key: 'monto', label: 'Ingresos', num: true, render: function (x) { return U.q(x.monto); } }, { key: 'comision', label: 'Comisión', num: true, render: function (x) { return U.q(x.comision) + ' <span class="small muted">(' + x.pct + '%)</span>'; } }]);
    datos.odontologo = { rows: ro, cols: [{ label: 'Odontólogo', key: 'nombre' }, { label: 'Citas completadas', key: 'citas' }, { label: 'Ingresos', value: function (x) { return U.round2(x.monto); } }, { label: 'Comisión %', key: 'pct' }, { label: 'Comisión', value: function (x) { return U.round2(x.comision); } }] };

    // Inventario
    var porP = {};
    salidas.forEach(function (m) { var p = pm[m.productoId] || { nombre: '(eliminado)', costo: 0, unidad: '' }; porP[m.productoId] = porP[m.productoId] || { id: m.productoId, codigo: p.codigo, nombre: p.nombre, unidad: p.unidad, categoria: p.categoria, cantidad: 0, costo: 0 }; porP[m.productoId].cantidad += +m.cantidad; porP[m.productoId].costo += m.cantidad * (p.costo || 0); });
    var ri = Object.keys(porP).map(function (k) { porP[k].cantidad = U.round2(porP[k].cantidad); return porP[k]; }).sort(function (x, y) { return y.costo - x.costo; });
    Charts.hbars(el.querySelector('#g-inventario'), ri.slice(0, 8).map(function (x) { return { label: x.nombre, value: x.costo, display: U.q0(x.costo) }; }), { empty: 'Sin salidas de inventario en el período.' });
    tabla(el.querySelector('#t-inventario'), ri, [{ key: 'nombre', label: 'Producto', render: function (x) { return esc(x.nombre) + '<div class="small muted">' + esc(x.categoria || '') + '</div>'; } }, { key: 'cantidad', label: 'Cantidad', num: true, render: function (x) { return U.n(x.cantidad) + ' ' + esc(x.unidad || ''); } }, { key: 'costo', label: 'Costo', num: true, render: function (x) { return U.q(x.costo); } }], 10);
    datos.inventario = { rows: ri, cols: [{ label: 'Código', key: 'codigo' }, { label: 'Producto', key: 'nombre' }, { label: 'Categoría', key: 'categoria' }, { label: 'Cantidad', key: 'cantidad' }, { label: 'Unidad', key: 'unidad' }, { label: 'Costo', value: function (x) { return U.round2(x.costo); } }] };

    // Método
    var rm = Object.keys(D.METODOS).map(function (k) { var ps = pagos.filter(function (p) { return p.metodo === k; }); return { id: k, nombre: D.METODOS[k], n: ps.length, monto: U.sum(ps, 'total') }; }).filter(function (x) { return x.n; });
    el.querySelector('#g-metodo').remove();
    tabla(el.querySelector('#t-metodo'), rm, [{ key: 'nombre', label: 'Método' }, { key: 'n', label: 'Cobros', num: true }, { key: 'monto', label: 'Total', num: true, render: function (x) { return U.q(x.monto); } }, { key: 'pct', label: '%', num: true, sort: function (x) { return x.monto; }, render: function (x) { return ingresos ? Math.round(x.monto / ingresos * 100) + '%' : ''; } }]);
    datos.metodo = { rows: rm, cols: [{ label: 'Método', key: 'nombre' }, { label: 'Cobros', key: 'n' }, { label: 'Total', value: function (x) { return U.round2(x.monto); } }] };

    // Citas por estado
    var rc = D.ESTADOS.map(function (e) { return { id: e.value, nombre: e.label, n: citas.filter(function (c) { return c.estado === e.value; }).length, web: citas.filter(function (c) { return c.estado === e.value && c.origen === 'web'; }).length }; });
    el.querySelector('#g-citas').remove();
    tabla(el.querySelector('#t-citas'), rc, [{ key: 'nombre', label: 'Estado', render: function (x) { return D.estadoBadge(x.id); } }, { key: 'n', label: 'Citas', num: true }, { key: 'web', label: 'De la web', num: true }, { key: 'pct', label: '%', num: true, sort: function (x) { return x.n; }, render: function (x) { return citas.length ? Math.round(x.n / citas.length * 100) + '%' : ''; } }]);
    datos.citas = { rows: rc, cols: [{ label: 'Estado', key: 'nombre' }, { label: 'Citas', key: 'n' }, { label: 'Origen web', key: 'web' }] };

    el.querySelectorAll('[data-csv]').forEach(function (btn) {
      btn.onclick = function () { var k = btn.getAttribute('data-csv'); U.csv('reporte-' + k + '-' + a + '_' + b + '.csv', datos[k].rows, datos[k].cols); UI.toast('CSV exportado.', 'success'); };
    });
  }
  function tabla(box, rows, cols, ps) {
    UI.table(box, { rows: rows, columns: cols, pageSize: ps || 0, showCount: false, empty: 'Sin datos en el período.', sort: cols[2] && cols[2].num ? { key: cols[2].key, dir: 'desc' } : null });
  }

  App.modulo({ id: 'reportes', titulo: 'Reportes', icono: 'chart', seccion: 'admin', roles: ['admin'], deps: ['pagos', 'citas', 'movimientos'], render: render });
})();
