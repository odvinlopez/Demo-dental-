/* Lógica de negocio compartida entre módulos del panel */
(function (g) {
  'use strict';
  var S = g.ClinicaStore;
  var D = {};

  D.ESTADOS = [
    { value: 'pendiente', label: 'Pendiente' },
    { value: 'confirmada', label: 'Confirmada' },
    { value: 'completada', label: 'Completada' },
    { value: 'cancelada', label: 'Cancelada' },
    { value: 'no_asistio', label: 'No asistió' }
  ];
  D.estadoLabel = function (e) { var x = D.ESTADOS.filter(function (s) { return s.value === e; })[0]; return x ? x.label : (e || 'Pendiente'); };
  D.estadoBadge = function (e) { return '<span class="badge dot ' + U.esc(e || 'pendiente') + '">' + U.esc(D.estadoLabel(e)) + '</span>'; };
  D.METODOS = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', deposito: 'Depósito', cheque: 'Cheque' };
  D.metodoLabel = function (m) { return D.METODOS[m] || m; };
  D.ROLES = { admin: 'Administrador', recepcion: 'Recepción', odontologo: 'Odontólogo' };
  D.ODONTO_ESTADOS = [
    { value: 'sano', label: 'Sano', color: '#ffffff' },
    { value: 'caries', label: 'Caries', color: '#ef4444' },
    { value: 'obturado', label: 'Obturado', color: '#3b82f6' },
    { value: 'endodoncia', label: 'Endodoncia', color: '#a855f7' },
    { value: 'corona', label: 'Corona', color: '#f59e0b' },
    { value: 'implante', label: 'Implante', color: '#14b8a6' },
    { value: 'extraccion', label: 'Extracción indicada', color: '#f97316' },
    { value: 'ausente', label: 'Ausente', color: '#cbd5e1' }
  ];

  D.cfg = function () {
    var c = S.getConfig();
    c.panel = c.panel || {};
    var p = c.panel;
    if (!p.sillones || !p.sillones.length) p.sillones = ['Sillón 1', 'Sillón 2', 'Sillón 3'];
    p.horaApertura = p.horaApertura || '08:00';
    p.horaCierre = p.horaCierre || '18:00';
    p.intervaloMin = +p.intervaloMin || 30;
    p.diasAlertaVencimiento = +p.diasAlertaVencimiento || 60;
    p.metodosPago = p.metodosPago && p.metodosPago.length ? p.metodosPago : ['efectivo', 'tarjeta', 'transferencia', 'deposito'];
    return c;
  };

  D.nombrePac = function (p) { return p ? ((p.nombre || '') + ' ' + (p.apellido || '')).trim() : ''; };
  D.odontologos = function (soloActivos) {
    return S.get('equipo').filter(function (e) { return (e.tipo || 'odontologo') === 'odontologo' && (!soloActivos || e.activo !== false); })
      .sort(function (a, b) { return (a.orden || 99) - (b.orden || 99); });
  };

  /** Normaliza una cita (por si la web la guardó con otro formato). */
  D.normCita = function (c, servMap) {
    var x = Object.assign({}, c);
    x.fecha = U.toYmd(c.fecha) || c.fecha || '';
    x.hora = U.normHora(c.hora) || '09:00';
    var sv = servMap ? servMap[c.servicioId] : null;
    x.duracionMin = +c.duracionMin || (sv && +sv.duracionMin) || 30;
    x.estado = c.estado || 'pendiente';
    x.paciente = c.paciente || c.nombre || 'Sin nombre';
    x.origen = c.origen || 'panel';
    return x;
  };
  D.citas = function () {
    var sm = U.byId(S.get('servicios'));
    return S.get('citas').map(function (c) { return D.normCita(c, sm); });
  };

  /* ---------- Inventario ---------- */
  D.estadoStock = function (p) {
    if (+p.stock <= 0) return 'agotado';
    if (+p.stock <= +p.stockMin) return 'bajo';
    return 'ok';
  };
  D.estadoVenc = function (p, dias) {
    if (!p.vencimiento) return '';
    var d = U.diffDays(p.vencimiento, U.hoy());
    if (d < 0) return 'vencido';
    if (d <= (dias || D.cfg().panel.diasAlertaVencimiento)) return 'porVencer';
    return '';
  };
  D.stockBadge = function (p) {
    var e = D.estadoStock(p);
    if (e === 'agotado') return '<span class="badge danger">Agotado</span>';
    if (e === 'bajo') return '<span class="badge warning">Bajo mínimo</span>';
    return '<span class="badge success">OK</span>';
  };
  D.vencBadge = function (p, dias) {
    var e = D.estadoVenc(p, dias);
    if (!p.vencimiento) return '<span class="muted">—</span>';
    var d = U.diffDays(p.vencimiento, U.hoy());
    if (e === 'vencido') return '<span class="badge danger" title="' + U.fecha(p.vencimiento) + '">Vencido</span>';
    if (e === 'porVencer') return '<span class="badge warning" title="' + U.fecha(p.vencimiento) + '">' + d + ' días</span>';
    return '<span class="muted">' + U.fecha(p.vencimiento) + '</span>';
  };

  /**
   * Aplica movimientos de inventario en una sola transacción.
   * movs: [{productoId, tipo:'entrada'|'salida'|'ajuste', cantidad, motivo, referencia, lote?, vencimiento?, nuevoStock? (ajuste)}]
   */
  D.aplicarMovimientos = function (movs, extra) {
    var user = g.App && App.user ? App.user.nombre : 'Sistema';
    return S.transaction(function (db) {
      db.movimientos = db.movimientos || [];
      var res = [];
      movs.forEach(function (m) {
        var p = db.productos.filter(function (x) { return x.id === m.productoId; })[0];
        if (!p) return;
        var ant = +p.stock || 0, nuevo, cant = +m.cantidad || 0;
        if (m.tipo === 'entrada') nuevo = ant + cant;
        else if (m.tipo === 'salida') nuevo = Math.max(0, ant - cant);
        else { nuevo = m.nuevoStock !== undefined ? +m.nuevoStock : ant + cant; cant = U.round2(nuevo - ant); }
        nuevo = U.round2(nuevo);
        p.stock = nuevo;
        if (m.tipo === 'entrada') {
          if (m.lote) p.lote = m.lote;
          if (m.vencimiento) p.vencimiento = m.vencimiento;
          if (m.costo) p.costo = +m.costo;
        }
        var mov = {
          id: U.uid('mov'), productoId: p.id, tipo: m.tipo, cantidad: cant, stockAnterior: ant, stockResultante: nuevo,
          motivo: m.motivo || '', referencia: m.referencia || '', lote: m.lote || p.lote || '', usuario: m.usuario || user, fecha: new Date().toISOString()
        };
        db.movimientos.push(mov);
        res.push(mov);
      });
      if (extra) extra(db);
      return res;
    }, ['productos', 'movimientos'].concat(extra ? ['citas', 'ordenes'] : []));
  };

  /** Insumos a descontar para una cita (según la configuración del servicio). */
  D.insumosCita = function (cita) {
    var sv = S.getById('servicios', cita.servicioId);
    return (sv && sv.insumos ? sv.insumos : []).filter(function (i) { return i.productoId; });
  };

  /* ---------- Facturación ---------- */
  D.saldoPaciente = function (pacId, pagos, presupuestos) {
    pagos = pagos || S.get('pagos'); presupuestos = presupuestos || S.get('presupuestos');
    var pres = presupuestos.filter(function (p) { return p.pacienteId === pacId && p.estado === 'aceptado'; });
    var presupuestado = U.sum(pres, 'total');
    var ids = {}; pres.forEach(function (p) { ids[p.id] = 1; });
    var abonado = U.sum(pagos.filter(function (p) { return !p.anulado && p.presupuestoId && ids[p.presupuestoId]; }), 'total');
    var pagado = U.sum(pagos.filter(function (p) { return !p.anulado && p.pacienteId === pacId; }), 'total');
    return { presupuestado: presupuestado, abonado: abonado, saldo: Math.max(0, presupuestado - abonado), pagado: pagado };
  };
  D.abonadoPresupuesto = function (presId, pagos) {
    return U.sum((pagos || S.get('pagos')).filter(function (p) { return !p.anulado && p.presupuestoId === presId; }), 'total');
  };
  D.siguienteNumero = function (col, prefijo, ancho) {
    var max = 0;
    S.get(col).forEach(function (x) { var m = String(x.numero || '').match(/(\d+)$/); if (m) max = Math.max(max, +m[1]); });
    var n = String(max + 1);
    while (ancho && n.length < ancho) n = '0' + n;
    return prefijo + n;
  };
  D.reciboHtml = function (pago) {
    var c = D.cfg(), pac = S.getById('pacientes', pago.pacienteId), odo = S.getById('equipo', pago.odontologoId);
    var items = pago.items || [];
    var sub = U.sum(items, function (i) { return i.cantidad * i.precio; });
    return '<div class="recibo"><div class="r-head"><div><h2 style="margin:0">' + U.esc(c.nombre) + '</h2><div>' + U.esc(c.panel.razonSocial || '') + '</div><div>NIT ' + U.esc(c.panel.nit || '') + '</div>' +
      '<div>' + U.esc(c.direccion || '') + '</div><div>Tel. ' + U.esc(c.telefono || '') + '</div></div>' +
      '<div style="text-align:right"><div style="font-size:18px;font-weight:800">RECIBO</div><div>' + U.esc(pago.numero) + '</div><div>' + U.fechaHora(pago.fecha) + '</div>' + (pago.anulado ? '<div style="color:#b91c1c;font-weight:800">ANULADO</div>' : '') + '</div></div>' +
      '<div><b>Paciente:</b> ' + U.esc(pac ? D.nombrePac(pac) : (pago.pacienteNombre || '—')) + '</div>' +
      (odo ? '<div><b>Atendido por:</b> ' + U.esc(odo.nombre) + '</div>' : '') +
      '<table><thead><tr><th>Descripción</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th></tr></thead><tbody>' +
      items.map(function (i) { return '<tr><td>' + U.esc(i.descripcion) + '</td><td class="num">' + U.n(i.cantidad) + '</td><td class="num">' + U.q(i.precio) + '</td><td class="num">' + U.q(i.cantidad * i.precio) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      (pago.descuento ? '<div class="num" style="text-align:right">Subtotal: ' + U.q(sub) + '<br>Descuento: −' + U.q(pago.descuento) + '</div>' : '') +
      '<div class="r-total">Total pagado: ' + U.q(pago.total) + '</div>' +
      '<div style="text-align:right">Forma de pago: ' + U.esc(D.metodoLabel(pago.metodo)) + (pago.referencia ? ' · Ref. ' + U.esc(pago.referencia) : '') + '</div>' +
      '<div class="r-foot">' + U.esc(c.panel.pieRecibo || '') + '<br>Recibido por: ' + U.esc(pago.usuario || '') + '</div></div>';
  };

  /** Ingreso atribuido a un servicio (prorrateo de descuento por ítem). */
  D.itemsNetos = function (pago) {
    var items = pago.items || [];
    var bruto = U.sum(items, function (i) { return i.cantidad * i.precio; }) || 1;
    return items.map(function (i) { return { servicioId: i.servicioId, descripcion: i.descripcion, monto: (i.cantidad * i.precio) * (pago.total / bruto) }; });
  };

  g.D = D;
})(window);
