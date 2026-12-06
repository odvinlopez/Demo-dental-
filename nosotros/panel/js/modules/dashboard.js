/* Dashboard: KPIs, gráficos, próximas citas y alertas */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;

  function render(el) {
    var hoy = U.hoy(), cfg = D.cfg();
    var esOdo = App.user.rol === 'odontologo' && App.user.equipoId;
    var sv = U.byId(S.get('servicios')), eq = U.byId(S.get('equipo'));
    var citas = D.citas();
    var misCitas = esOdo ? citas.filter(function (c) { return c.odontologoId === App.user.equipoId; }) : citas;
    var citasHoy = misCitas.filter(function (c) { return c.fecha === hoy && c.estado !== 'cancelada'; });
    var confirmadasHoy = citasHoy.filter(function (c) { return c.estado === 'confirmada' || c.estado === 'completada'; }).length;
    var pagos = S.get('pagos').filter(function (p) { return !p.anulado; });
    var mesKey = U.monthKey(hoy);
    var d0 = U.parse(hoy); var mesAntKey = U.monthKey(new Date(d0.getFullYear(), d0.getMonth() - 1, 1));
    var diaMes = d0.getDate();
    var ingMes = U.sum(pagos.filter(function (p) { return U.monthKey(p.fecha) === mesKey; }), 'total');
    var ingMesAntMismoPeriodo = U.sum(pagos.filter(function (p) { var f = U.parse(p.fecha); return U.monthKey(p.fecha) === mesAntKey && f.getDate() <= diaMes; }), 'total');
    var pacientes = S.get('pacientes');
    var nuevos = pacientes.filter(function (p) { return p.creadoEn && U.monthKey(p.creadoEn) === mesKey; }).length;
    var productos = S.get('productos').filter(function (p) { return p.activo !== false; });
    var bajos = productos.filter(function (p) { return +p.stock <= +p.stockMin; });
    var venc = productos.filter(function (p) { return D.estadoVenc(p, cfg.panel.diasAlertaVencimiento); }).sort(function (a, b) { return a.vencimiento < b.vencimiento ? -1 : 1; });
    var pendWeb = citas.filter(function (c) { return c.origen === 'web' && c.estado === 'pendiente'; });
    var msgs = S.get('mensajes').filter(function (m) { return !m.leido; });
    var delta = ingMesAntMismoPeriodo ? (ingMes - ingMesAntMismoPeriodo) / ingMesAntMismoPeriodo * 100 : 0;
    var saludo = new Date().getHours() < 12 ? 'Buenos días' : new Date().getHours() < 19 ? 'Buenas tardes' : 'Buenas noches';
    var verDinero = App.user.rol !== 'odontologo';

    var h = '<div class="page-head"><div><h1>' + saludo + ', ' + esc(App.user.nombre.split(' ')[0] === 'Dr.' ? App.user.nombre.split(' ').slice(0, 2).join(' ') : App.user.nombre.split(' ')[0]) + '</h1><p>' + esc(U.fecha(hoy, 'larga')) + ' · ' + esc(cfg.nombre) + '</p></div>' +
      '<div class="row"><button class="btn" id="d-cobro"' + (App.puede('facturacion') ? '' : ' hidden') + '>' + icon('wallet') + 'Nuevo cobro</button><button class="btn primary" id="d-cita">' + icon('plus') + 'Nueva cita</button></div></div>';

    if (pendWeb.length || (msgs.length && App.puede('mensajes'))) {
      h += '<div class="alert mb" style="background:var(--violet-50);border-color:#d9cff3;color:#4c3596">' + icon('globe') + '<div style="flex:1">Desde la web: <b>' + pendWeb.length + '</b> solicitud' + (pendWeb.length === 1 ? '' : 'es') + ' de cita por confirmar' + (App.puede('mensajes') ? ' y <b>' + msgs.length + '</b> mensaje' + (msgs.length === 1 ? '' : 's') + ' sin leer' : '') + '.</div>' +
        '<a class="btn xs" href="#/citas">Ver agenda</a>' + (App.puede('mensajes') ? '<a class="btn xs" href="#/mensajes">Ver mensajes</a>' : '') + '</div>';
    }

    h += '<div class="grid cols-4 mb">' +
      kpi('calendar', '', esOdo ? 'Mis citas hoy' : 'Citas hoy', citasHoy.length, confirmadasHoy + ' confirmadas · ' + (citasHoy.length - confirmadasHoy) + ' pendientes', '#/citas') +
      (verDinero ? kpi('wallet', 'ok', 'Ingresos del mes', U.q0(ingMes), (ingMesAntMismoPeriodo ? '<span class="' + (delta >= 0 ? 'up' : 'down') + '">' + (delta >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(delta)) + '%</span> vs. mismo periodo del mes anterior' : 'Mes en curso'), '#/facturacion')
        : kpi('checkCircle', 'ok', 'Atendidas este mes', misCitas.filter(function (c) { return c.estado === 'completada' && U.monthKey(c.fecha) === mesKey; }).length, 'Citas completadas', '#/citas')) +
      kpi('userPlus', 'info', 'Pacientes nuevos', nuevos, 'Registrados en ' + U.MESES[d0.getMonth()] + ' · ' + pacientes.length + ' en total', '#/pacientes') +
      kpi('box', bajos.length ? 'warn' : 'ok', 'Stock bajo', bajos.length, bajos.length ? 'productos en o bajo el mínimo' : 'Todo el inventario en nivel', '#/inventario') +
      '</div>';

    h += '<div class="grid dash mb"><div class="card"><div class="card-head"><div><h3>' + (verDinero ? 'Ingresos últimos 6 meses' : 'Citas atendidas últimos 6 meses') + '</h3><div class="sub">' + (verDinero ? 'Cobros registrados por mes, en quetzales' : 'Citas completadas por mes') + '</div></div>' + (verDinero ? '<a class="btn xs ghost" href="#/reportes">Reportes →</a>' : '') + '</div><div class="card-body" id="ch-ing"></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Citas por servicio</h3><div class="sub">Últimos 30 días y próximas 2 semanas</div></div></div><div class="card-body" id="ch-serv"></div></div></div>';

    h += '<div class="grid dash"><div class="card"><div class="card-head"><h3>Próximas citas</h3><a class="btn xs ghost" href="#/citas">Ver agenda →</a></div><div class="card-body flush"><ul class="list" id="proximas"></ul></div></div>' +
      '<div class="stack"><div class="card"><div class="card-head"><h3>Alertas de stock</h3><a class="btn xs ghost" href="#/inventario">Inventario →</a></div><div class="card-body flush"><ul class="list" id="al-stock"></ul></div></div>' +
      '<div class="card"><div class="card-head"><h3>Vencimientos</h3><span class="sub">Próximos ' + cfg.panel.diasAlertaVencimiento + ' días</span></div><div class="card-body flush"><ul class="list" id="al-venc"></ul></div></div></div></div>';
    el.innerHTML = h;

    // Ingresos 6 meses
    var meses = [];
    for (var i = 5; i >= 0; i--) {
      var dm = new Date(d0.getFullYear(), d0.getMonth() - i, 1);
      var k = U.monthKey(dm);
      var val = verDinero ? U.sum(pagos.filter(function (p) { return U.monthKey(p.fecha) === k; }), 'total')
        : misCitas.filter(function (c) { return c.estado === 'completada' && U.monthKey(c.fecha) === k; }).length;
      meses.push({ label: U.MESES_C[dm.getMonth()] + (i === 0 ? '*' : ''), tipLabel: U.MESES[dm.getMonth()] + ' ' + dm.getFullYear() + (i === 0 ? ' (en curso)' : ''), value: val, soft: i === 0, tip: verDinero ? U.q(val) : val + ' citas' });
    }
    Charts.bars(el.querySelector('#ch-ing'), meses, { format: verDinero ? U.q0 : U.n, axisFormat: verDinero ? U.qk : U.n, short: verDinero ? U.qk : U.n, valueLabels: true, height: 230, aria: 'Ingresos por mes' });
    el.querySelector('#ch-ing').insertAdjacentHTML('beforeend', '<div class="small muted" style="margin-top:4px">* Mes en curso (barra clara).</div>');

    // Citas por servicio
    var desde = U.addDays(hoy, -30), hasta = U.addDays(hoy, 14);
    var porServ = U.groupBy(misCitas.filter(function (c) { return c.fecha >= desde && c.fecha <= hasta && c.estado !== 'cancelada'; }), 'servicioId');
    var datos = Object.keys(porServ).map(function (k) { return { label: (sv[k] || {}).nombre || 'Otro', value: porServ[k].length }; }).sort(function (a, b) { return b.value - a.value; });
    Charts.hbars(el.querySelector('#ch-serv'), datos);

    // Próximas citas
    var ahora = U.minToHora(new Date().getHours() * 60 + new Date().getMinutes());
    var prox = misCitas.filter(function (c) { return (c.fecha > hoy || (c.fecha === hoy && c.hora >= ahora.slice(0, 2) + ':00')) && (c.estado === 'pendiente' || c.estado === 'confirmada'); })
      .sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? -1 : 1; }).slice(0, 8);
    el.querySelector('#proximas').innerHTML = prox.length ? prox.map(function (c) {
      var o = eq[c.odontologoId];
      return '<li class="clickable" data-cita="' + c.id + '"><div class="time-box"><b>' + c.hora + '</b><span>' + (c.fecha === hoy ? 'hoy' : U.fecha(c.fecha, 'corta')) + '</span></div>' +
        '<div style="flex:1;min-width:0"><div><b>' + esc(c.paciente) + '</b>' + (c.origen === 'web' ? ' <span class="badge web">Web</span>' : '') + '</div><div class="meta">' + esc((sv[c.servicioId] || {}).nombre || '') + ' · ' + esc(o ? o.nombre : 'Sin odontólogo') + (c.sillon ? ' · ' + esc(c.sillon) : '') + '</div></div>' +
        D.estadoBadge(c.estado) + (c.estado === 'pendiente' ? '<button class="btn xs" data-conf="' + c.id + '">Confirmar</button>' : '') + '</li>';
    }).join('') : '<li>' + UI.empty('No hay próximas citas.', 'calendar') + '</li>';
    el.querySelector('#proximas').onclick = function (e) {
      var b = e.target.closest('[data-conf]');
      if (b) { e.stopPropagation(); Citas.cambiarEstado(b.getAttribute('data-conf'), 'confirmada'); return; }
      var li = e.target.closest('[data-cita]'); if (li) Citas.detalle(li.getAttribute('data-cita'));
    };

    // Alertas stock
    el.querySelector('#al-stock').innerHTML = bajos.length ? bajos.slice(0, 6).map(function (p) {
      return '<li class="clickable" data-prod="' + p.id + '"><span class="kpi-icon" style="width:32px;height:32px;border-radius:8px;display:grid;place-items:center;background:' + (+p.stock <= 0 ? 'var(--critical-50);color:var(--critical)' : 'var(--warning-50);color:var(--warning)') + '">' + icon('alert', 'sm') + '</span>' +
        '<div style="flex:1;min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(p.nombre) + '</div><div class="meta">Stock ' + U.n(p.stock) + ' / mín. ' + U.n(p.stockMin) + ' ' + esc(p.unidad) + '</div></div></li>';
    }).join('') + (bajos.length > 6 ? '<li class="small muted">y ' + (bajos.length - 6) + ' más…</li>' : '') : '<li>' + UI.empty('Sin productos bajo mínimo.', 'checkCircle') + '</li>';
    el.querySelector('#al-venc').innerHTML = venc.length ? venc.slice(0, 5).map(function (p) {
      var d = U.diffDays(p.vencimiento, hoy);
      return '<li class="clickable" data-prod="' + p.id + '"><span class="kpi-icon" style="width:32px;height:32px;border-radius:8px;display:grid;place-items:center;background:' + (d < 0 ? 'var(--critical-50);color:var(--critical)' : 'var(--warning-50);color:var(--warning)') + '">' + icon('clock', 'sm') + '</span>' +
        '<div style="flex:1;min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(p.nombre) + '</div><div class="meta">Lote ' + esc(p.lote || '—') + ' · ' + U.fecha(p.vencimiento) + '</div></div>' +
        (d < 0 ? '<span class="badge danger">Vencido</span>' : '<span class="badge warning">' + d + ' días</span>') + '</li>';
    }).join('') : '<li>' + UI.empty('Nada próximo a vencer.', 'checkCircle') + '</li>';
    el.querySelectorAll('[data-prod]').forEach(function (li) { li.onclick = function () { App.go('inventario/' + li.getAttribute('data-prod')); }; });

    el.querySelector('#d-cita').onclick = function () { Citas.form(); };
    el.querySelector('#d-cobro').onclick = function () { Facturacion.nuevoCobro({}); };
  }

  function kpi(ic, cls, label, value, delta, href) {
    return '<a class="card kpi" href="' + href + '" style="color:inherit;text-decoration:none"><div class="kpi-icon ' + cls + '">' + icon(ic) + '</div><div style="min-width:0"><div class="label">' + esc(label) + '</div><div class="value">' + value + '</div><div class="delta">' + delta + '</div></div></a>';
  }

  App.modulo({ id: 'dashboard', titulo: 'Dashboard', icono: 'dashboard', seccion: 'principal', render: render });
})();
