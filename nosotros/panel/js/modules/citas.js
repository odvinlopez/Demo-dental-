/* Agenda / Citas: calendario semana/día, lista, estados, consumo de insumos */
(function (g) {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { vista: 'semana', fecha: U.hoy(), odo: null, estado: '', q: '', rango: 'proximas', origen: '', tabla: {} };
  var abierto = null;
  var Citas = {};

  function ctx() {
    return { sv: U.byId(S.get('servicios')), eq: U.byId(S.get('equipo')), cfg: D.cfg() };
  }
  function filtrar(list) {
    return list.filter(function (c) {
      if (st.odo && c.odontologoId !== st.odo) return false;
      if (st.estado && c.estado !== st.estado) return false;
      if (st.origen && c.origen !== st.origen) return false;
      return true;
    });
  }
  function colorOdo(c, eq) { var o = eq[c.odontologoId]; return o && o.color ? o.color : '#94a3b8'; }

  /* ---------- Render principal ---------- */
  function render(el, params) {
    if (st.odo === null) st.odo = App.user.rol === 'odontologo' && App.user.equipoId ? App.user.equipoId : '';
    var x = ctx();
    var odos = D.odontologos();
    var pendWeb = D.citas().filter(function (c) { return c.origen === 'web' && c.estado === 'pendiente'; });
    el.innerHTML = '<div class="page-head"><div><h1>Agenda y citas</h1><p>' + esc(U.fecha(U.hoy(), 'larga')) + '</p></div>' +
      '<div class="row"><button class="btn primary" id="nueva-cita">' + icon('plus') + 'Nueva cita</button></div></div>' +
      (pendWeb.length ? '<div class="alert" style="margin-bottom:14px;background:var(--violet-50);border-color:#d9cff3;color:#4c3596">' + icon('globe') + '<div style="flex:1"><b>' + pendWeb.length + ' solicitud' + (pendWeb.length > 1 ? 'es' : '') + ' de cita desde la web</b> pendiente' + (pendWeb.length > 1 ? 's' : '') + ' de confirmar.</div><button class="btn xs" id="ver-web">Ver solicitudes</button></div>' : '') +
      '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' +
      '<div class="pill-tabs" id="vistas">' + [['semana', 'Semana'], ['dia', 'Día'], ['lista', 'Lista']].map(function (v) { return '<button data-v="' + v[0] + '" class="' + (st.vista === v[0] ? 'active' : '') + '">' + v[1] + '</button>'; }).join('') + '</div>' +
      (st.vista !== 'lista' ? '<div class="row"><button class="btn sm icon-only" id="prev" aria-label="Anterior">' + icon('chevronLeft', 'sm') + '</button><button class="btn sm" id="hoy">Hoy</button><button class="btn sm icon-only" id="next" aria-label="Siguiente">' + icon('chevronRight', 'sm') + '</button>' +
        '<input type="date" id="fecha" value="' + st.fecha + '" style="height:30px"><b id="rango-lbl"></b></div>' : UI.searchBox(st.q, 'Buscar paciente o teléfono…') +
        '<select id="rango"><option value="hoy">Hoy</option><option value="proximas">Próximas</option><option value="semana">Esta semana</option><option value="pasadas">Pasadas</option><option value="todas">Todas</option></select>' +
        '<select id="origen"><option value="">Todo origen</option><option value="web">Desde la web</option><option value="panel">Panel / teléfono</option></select>') +
      '<span class="spacer"></span>' +
      '<select id="f-odo"><option value="">Todos los odontólogos</option>' + odos.map(function (o) { return '<option value="' + o.id + '"' + (st.odo === o.id ? ' selected' : '') + '>' + esc(o.nombre) + '</option>'; }).join('') + '</select>' +
      '<select id="f-estado"><option value="">Todos los estados</option>' + D.ESTADOS.map(function (e) { return '<option value="' + e.value + '"' + (st.estado === e.value ? ' selected' : '') + '>' + e.label + '</option>'; }).join('') + '</select>' +
      '</div></div><div id="agenda-body"></div>' +
      '<div class="card-body" style="border-top:1px solid var(--border)"><div class="legend">' + odos.map(function (o) { return '<span><i style="background:' + o.color + '"></i>' + esc(o.nombre) + '</span>'; }).join('') +
      '<span><i style="background:var(--violet)"></i>Solicitud web</span><span class="muted">Clic en un espacio libre para agendar.</span></div></div></div>';

    var body = el.querySelector('#agenda-body');
    if (st.vista === 'lista') renderLista(body, x); else renderCalendario(body, x, el);

    el.querySelectorAll('#vistas [data-v]').forEach(function (b) { b.onclick = function () { st.vista = b.getAttribute('data-v'); render(el); }; });
    el.querySelector('#nueva-cita').onclick = function () { Citas.form(); };
    var vw = el.querySelector('#ver-web'); if (vw) vw.onclick = function () { st.vista = 'lista'; st.origen = 'web'; st.estado = 'pendiente'; st.rango = 'todas'; render(el); };
    el.querySelector('#f-odo').onchange = function (e) { st.odo = e.target.value; render(el); };
    el.querySelector('#f-estado').onchange = function (e) { st.estado = e.target.value; render(el); };
    if (st.vista !== 'lista') {
      var paso = st.vista === 'semana' ? 7 : 1;
      el.querySelector('#prev').onclick = function () { st.fecha = U.addDays(st.fecha, -paso); render(el); };
      el.querySelector('#next').onclick = function () { st.fecha = U.addDays(st.fecha, paso); render(el); };
      el.querySelector('#hoy').onclick = function () { st.fecha = U.hoy(); render(el); };
      el.querySelector('#fecha').onchange = function (e) { if (e.target.value) { st.fecha = e.target.value; render(el); } };
    } else {
      el.querySelector('#rango').value = st.rango;
      el.querySelector('#origen').value = st.origen;
      el.querySelector('#rango').onchange = function (e) { st.rango = e.target.value; render(el); };
      el.querySelector('#origen').onchange = function (e) { st.origen = e.target.value; render(el); };
      var s = el.querySelector('[data-search]');
      s.oninput = U.debounce(function () { st.q = s.value; renderLista(body, x); }, 200);
    }

    // Ruta directa a una cita: #/citas/:id
    if (params && params[0] && params[0] !== abierto) {
      abierto = params[0];
      var c = S.getById('citas', params[0]);
      if (c) Citas.detalle(c.id, function () { abierto = null; history.replaceState(null, '', '#/citas'); });
      else UI.toast('La cita ya no existe.', 'warn');
    }
  }

  /* ---------- Calendario ---------- */
  function layout(evs) {
    // asigna carriles a eventos solapados
    evs.sort(function (a, b) { return a.ini - b.ini || b.fin - a.fin; });
    var grupos = [], actual = [], finGrupo = -1;
    evs.forEach(function (e) {
      if (e.ini >= finGrupo && actual.length) { grupos.push(actual); actual = []; }
      actual.push(e); finGrupo = Math.max(finGrupo, e.fin);
    });
    if (actual.length) grupos.push(actual);
    grupos.forEach(function (gr) {
      var carriles = [];
      gr.forEach(function (e) {
        var k = 0; while (carriles[k] !== undefined && carriles[k] > e.ini) k++;
        carriles[k] = e.fin; e.lane = k;
      });
      gr.forEach(function (e) { e.lanes = carriles.length; });
    });
    return evs;
  }
  function renderCalendario(body, x, el) {
    var p = x.cfg.panel;
    var ini = U.horaToMin(p.horaApertura), fin = U.horaToMin(p.horaCierre), paso = p.intervaloMin;
    var px = 36 / paso;
    var todas = filtrar(D.citas());
    var cols = [];
    if (st.vista === 'semana') {
      var lunes = U.startOfWeek(st.fecha);
      for (var i = 0; i < 7; i++) {
        var f = U.addDays(lunes, i);
        var del = todas.filter(function (c) { return c.fecha === f; });
        if (i === 6 && !del.length) continue; // domingo sólo si hay citas
        cols.push({ key: f, fecha: f, titulo: U.DIAS_C[U.parse(f).getDay()], num: U.parse(f).getDate(), citas: del, off: i === 6 });
      }
      el.querySelector('#rango-lbl').textContent = U.fecha(lunes, 'corta') + ' – ' + U.fecha(U.addDays(lunes, 6));
    } else {
      var delDia = todas.filter(function (c) { return c.fecha === st.fecha; });
      p.sillones.forEach(function (s) { cols.push({ key: s, fecha: st.fecha, sillon: s, titulo: s, citas: delDia.filter(function (c) { return c.sillon === s; }) }); });
      var sin = delDia.filter(function (c) { return p.sillones.indexOf(c.sillon) < 0; });
      if (sin.length) cols.push({ key: '_', fecha: st.fecha, sillon: '', titulo: 'Sin sillón', citas: sin });
      el.querySelector('#rango-lbl').textContent = U.fecha(st.fecha, 'larga');
    }
    // ampliar rango si hay citas fuera de horario
    todas.forEach(function (c) { if (cols.some(function (k) { return k.fecha === c.fecha; })) { ini = Math.min(ini, Math.floor(U.horaToMin(c.hora) / 60) * 60); fin = Math.max(fin, U.horaToMin(c.hora) + c.duracionMin); } });
    var hoy = U.hoy();
    var h = '<div class="cal-wrap"><div class="cal" style="grid-template-columns:56px repeat(' + cols.length + ', minmax(110px, 1fr))">';
    h += '<div class="cal-head"></div>' + cols.map(function (c) {
      return '<div class="cal-head ' + (c.fecha === hoy && st.vista === 'semana' ? 'today' : '') + '" ' + (st.vista === 'semana' ? 'data-goday="' + c.fecha + '" style="cursor:pointer" title="Ver día"' : '') + '>' + esc(c.titulo) + (c.num ? '<b>' + c.num + '</b>' : '<div class="small muted">' + c.citas.length + ' cita' + (c.citas.length === 1 ? '' : 's') + '</div>') + '</div>';
    }).join('');
    h += '<div>';
    for (var m = ini; m < fin; m += paso) h += '<div class="cal-time" style="height:36px">' + (m % 60 === 0 ? U.minToHora(m) : '') + '</div>';
    h += '</div>';
    cols.forEach(function (c) {
      h += '<div class="cal-col ' + (c.off ? 'off' : '') + '" data-fecha="' + c.fecha + '" data-sillon="' + esc(c.sillon || '') + '">';
      for (var m2 = ini; m2 < fin; m2 += paso) h += '<div class="cal-slot ' + ((m2 + paso) % 60 === 0 ? 'hour' : '') + '" data-hora="' + U.minToHora(m2) + '"></div>';
      var evs = layout(c.citas.map(function (ct) { var a = U.horaToMin(ct.hora); return { c: ct, ini: a, fin: a + ct.duracionMin }; }));
      evs.forEach(function (e) {
        var ct = e.c, sv = x.sv[ct.servicioId], od = x.eq[ct.odontologoId];
        var top = (e.ini - ini) * px, alto = Math.max(22, (e.fin - e.ini) * px - 2);
        var w = 100 / e.lanes;
        h += '<div class="ev ' + ct.estado + '" data-cita="' + ct.id + '" style="--c:' + (ct.origen === 'web' && ct.estado === 'pendiente' ? 'var(--violet)' : colorOdo(ct, x.eq)) + ';top:' + top + 'px;height:' + alto + 'px;left:calc(' + (w * e.lane) + '% + 3px);right:auto;width:calc(' + w + '% - 6px)" title="' + esc(ct.hora + ' ' + ct.paciente + ' · ' + (sv ? sv.nombre : '') + ' · ' + D.estadoLabel(ct.estado)) + '">' +
          (ct.origen === 'web' ? '<span class="web-tag">WEB</span>' : '') +
          '<b>' + esc(ct.hora) + ' ' + esc(ct.paciente) + '</b><div class="s">' + esc(sv ? sv.nombre : 'Servicio') + '</div>' +
          (alto > 50 ? '<div class="s">' + esc(od ? od.nombre : 'Sin odontólogo') + (st.vista === 'semana' && ct.sillon ? ' · ' + esc(ct.sillon) : '') + '</div>' : '') + '</div>';
      });
      if (c.fecha === hoy) {
        var now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
        if (nm >= ini && nm <= fin) h += '<div class="now-line" style="top:' + ((nm - ini) * px) + 'px"></div>';
      }
      h += '</div>';
    });
    h += '</div></div>';
    body.innerHTML = h;
    body.onclick = function (e) {
      var ev = e.target.closest('[data-cita]');
      if (ev) { Citas.detalle(ev.getAttribute('data-cita')); return; }
      var gd = e.target.closest('[data-goday]');
      if (gd) { st.fecha = gd.getAttribute('data-goday'); st.vista = 'dia'; App.refresh(); return; }
      var slot = e.target.closest('.cal-slot');
      if (slot) {
        var col = slot.closest('.cal-col');
        Citas.form({ fecha: col.getAttribute('data-fecha'), hora: slot.getAttribute('data-hora'), sillon: col.getAttribute('data-sillon') || undefined, odontologoId: st.odo || undefined });
      }
    };
  }

  /* ---------- Lista ---------- */
  function renderLista(body, x) {
    var hoy = U.hoy(), lunes = U.startOfWeek(hoy), dom = U.addDays(lunes, 6);
    var rows = filtrar(D.citas()).filter(function (c) {
      if (st.rango === 'hoy' && c.fecha !== hoy) return false;
      if (st.rango === 'proximas' && c.fecha < hoy) return false;
      if (st.rango === 'pasadas' && c.fecha >= hoy) return false;
      if (st.rango === 'semana' && (c.fecha < lunes || c.fecha > dom)) return false;
      return U.match(st.q, [c.paciente, c.telefono, c.email, (x.sv[c.servicioId] || {}).nombre]);
    });
    body.innerHTML = '<div id="tbl"></div>';
    UI.table(body.querySelector('#tbl'), {
      rows: rows, state: st.tabla, pageSize: 20, sort: { key: 'cuando', dir: st.rango === 'pasadas' ? 'desc' : 'asc' },
      empty: 'No hay citas con estos filtros.', onRow: function (r) { Citas.detalle(r.id); },
      columns: [
        { key: 'cuando', label: 'Fecha y hora', sort: function (r) { return r.fecha + ' ' + r.hora; }, render: function (r) { return '<b>' + U.fecha(r.fecha, 'dia') + '</b><div class="small muted">' + r.hora + ' · ' + r.duracionMin + ' min</div>'; } },
        { key: 'paciente', label: 'Paciente', render: function (r) { return esc(r.paciente) + (r.origen === 'web' ? ' <span class="badge web">Web</span>' : '') + (!r.pacienteId ? ' <span class="badge" title="Sin ficha de paciente">Nuevo</span>' : '') + '<div class="small muted">' + esc(r.telefono || '') + '</div>'; } },
        { key: 'servicio', label: 'Servicio', sort: function (r) { return (x.sv[r.servicioId] || {}).nombre || ''; }, render: function (r) { return esc((x.sv[r.servicioId] || {}).nombre || '—'); } },
        { key: 'odo', label: 'Odontólogo', sort: function (r) { return (x.eq[r.odontologoId] || {}).nombre || 'zz'; }, render: function (r) { var o = x.eq[r.odontologoId]; return o ? '<span class="row" style="gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:' + o.color + ';display:inline-block"></i>' + esc(o.nombre) + '</span>' : '<span class="muted">Sin asignar</span>'; } },
        { key: 'sillon', label: 'Sillón', render: function (r) { return esc(r.sillon || '—'); } },
        { key: 'estado', label: 'Estado', render: function (r) { return D.estadoBadge(r.estado); } },
        { label: '', cls: 'actions', render: function (r) {
          return (r.estado === 'pendiente' ? '<button class="btn xs" data-act="confirmar" title="Confirmar">' + icon('check', 'sm') + 'Confirmar</button> ' : '') +
            '<button class="btn xs ghost" data-act="ver">' + icon('eye', 'sm') + '</button>';
        } }
      ],
      onAction: function (act, r) {
        if (act === 'ver') Citas.detalle(r.id);
        if (act === 'confirmar') Citas.cambiarEstado(r.id, 'confirmada');
      }
    });
  }

  /* ---------- Formulario ---------- */
  function conflictos(v, idActual) {
    var ini = U.horaToMin(v.hora), fin = ini + (+v.duracionMin || 30);
    return D.citas().filter(function (c) {
      if (c.id === idActual || c.fecha !== v.fecha || c.estado === 'cancelada' || c.estado === 'no_asistio') return false;
      var a = U.horaToMin(c.hora), b = a + c.duracionMin;
      if (!(a < fin && ini < b)) return false;
      return (v.odontologoId && c.odontologoId === v.odontologoId) || (v.sillon && c.sillon === v.sillon);
    });
  }
  Citas.form = function (valores, alGuardar) {
    var x = ctx(), p = x.cfg.panel;
    var editando = valores && valores.id;
    var v = Object.assign({ fecha: U.hoy(), hora: '09:00', estado: 'confirmada', sillon: p.sillones[0], duracionMin: '' }, valores || {});
    if (editando) v = D.normCita(v, x.sv);
    var pacs = S.get('pacientes');
    var nombres = pacs.map(function (pc) { return D.nombrePac(pc); });
    var servs = S.get('servicios').filter(function (s) { return s.activo !== false || s.id === v.servicioId; });
    if (!v.servicioId && servs[0]) v.servicioId = servs[0].id;
    if (!v.duracionMin) v.duracionMin = (x.sv[v.servicioId] || {}).duracionMin || 30;
    if (v.pacienteId && !v.paciente) { var pc0 = S.getById('pacientes', v.pacienteId); if (pc0) { v.paciente = D.nombrePac(pc0); v.telefono = v.telefono || pc0.telefono; v.email = v.email || pc0.email; } }
    var fields = [
      { name: 'paciente', label: 'Paciente', required: true, size: 'full', list: 'dl-pacientes', datalist: nombres, placeholder: 'Escribe para buscar o registra un paciente nuevo', help: 'Si el nombre no existe se creará una ficha nueva.' },
      { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, placeholder: '+502 5555 5555' },
      { name: 'email', label: 'Correo', type: 'email' },
      { name: 'servicioId', label: 'Servicio', type: 'select', required: true, options: servs.map(function (s) { return { value: s.id, label: s.nombre + ' · ' + U.q0(s.precioDesde) }; }) },
      { name: 'odontologoId', label: 'Odontólogo', type: 'select', empty: 'Sin asignar', options: D.odontologos(true).map(function (o) { return { value: o.id, label: o.nombre }; }) },
      { name: 'fecha', label: 'Fecha', type: 'date', required: true, size: 'third' },
      { name: 'hora', label: 'Hora', type: 'time', required: true, size: 'third', step: p.intervaloMin * 60,
        validate: function (val, all) {
          if (U.horaToMin(val) < U.horaToMin('06:00') || U.horaToMin(val) > U.horaToMin('21:00')) return 'Fuera del horario de la clínica.';
          if (all.sobrecupo) return '';
          var cf = conflictos(all, editando ? v.id : null);
          if (cf.length) return 'Choca con ' + cf[0].paciente + ' (' + cf[0].hora + ', ' + (cf[0].odontologoId === all.odontologoId ? 'mismo odontólogo' : 'mismo sillón') + '). Marca «Permitir sobrecupo» para forzar.';
          return '';
        } },
      { name: 'duracionMin', label: 'Duración (min)', type: 'number', required: true, min: 10, max: 480, step: 5, size: 'third' },
      { name: 'sillon', label: 'Sillón', type: 'select', empty: 'Sin asignar', options: p.sillones },
      { name: 'estado', label: 'Estado', type: 'select', options: D.ESTADOS },
      { name: 'notas', label: 'Notas internas', type: 'textarea', size: 'full', rows: 2 },
      { name: 'sobrecupo', label: '', type: 'checkbox', text: 'Permitir sobrecupo (ignorar choques de horario)', size: 'full' }
    ];
    UI.formModal({
      title: editando ? 'Editar cita' : 'Nueva cita', size: 'lg', fields: fields, values: v,
      before: v.origen === 'web' && v.mensaje ? '<div class="alert" style="margin-bottom:14px">' + icon('globe') + '<div><b>Mensaje del paciente (web):</b> ' + esc(v.mensaje) + '</div></div>' : '',
      onOpen: function (m) {
        var pi = m.el.querySelector('[name=paciente]');
        pi.addEventListener('change', function () {
          var pc = pacs.filter(function (q) { return D.nombrePac(q) === pi.value; })[0];
          if (pc) { m.el.querySelector('[name=telefono]').value = pc.telefono || ''; m.el.querySelector('[name=email]').value = pc.email || ''; }
        });
        m.el.querySelector('[name=servicioId]').addEventListener('change', function (e) {
          var s = x.sv[e.target.value]; if (s) m.el.querySelector('[name=duracionMin]').value = s.duracionMin || 30;
        });
      },
      onSubmit: function (val) {
        var pc = pacs.filter(function (q) { return D.nombrePac(q).toLowerCase() === val.paciente.toLowerCase(); })[0];
        var pacienteId = pc ? pc.id : (editando && v.pacienteId && val.paciente === v.paciente ? v.pacienteId : null);
        if (!pacienteId) {
          var partes = val.paciente.split(/\s+/);
          var nuevo = S.add('pacientes', { nombre: partes.slice(0, Math.ceil(partes.length / 2)).join(' '), apellido: partes.slice(Math.ceil(partes.length / 2)).join(' '), telefono: val.telefono, email: val.email, alergias: [], notas: [], archivos: [], odontograma: {}, origen: 'panel', sexo: '', fechaNacimiento: '' });
          pacienteId = nuevo.id;
          UI.toast('Se creó la ficha de ' + val.paciente + '.', 'success');
        }
        var datos = { paciente: val.paciente, pacienteId: pacienteId, telefono: val.telefono, email: val.email, servicioId: val.servicioId, odontologoId: val.odontologoId, sillon: val.sillon, fecha: val.fecha, hora: val.hora, duracionMin: val.duracionMin, estado: val.estado, notas: val.notas };
        var r;
        if (editando) r = S.update('citas', v.id, datos);
        else r = S.add('citas', Object.assign(datos, { origen: 'panel', mensaje: '', consumoAplicado: false, creadoEn: new Date().toISOString() }));
        UI.toast(editando ? 'Cita actualizada.' : 'Cita agendada para el ' + U.fecha(val.fecha, 'dia') + ' a las ' + val.hora + '.', 'success');
        if (val.estado === 'completada' && !(editando && v.consumoAplicado)) { App.refresh(); Citas.completar(r.id); return; }
        App.refresh();
        if (alGuardar) alGuardar(r);
      }
    });
  };

  /* ---------- Detalle ---------- */
  Citas.detalle = function (id, onClose) {
    var c0 = S.getById('citas', id); if (!c0) return;
    var x = ctx(), c = D.normCita(c0, x.sv);
    var sv = x.sv[c.servicioId], od = x.eq[c.odontologoId];
    var pagos = S.get('pagos').filter(function (p) { return p.citaId === c.id && !p.anulado; });
    var wa = String(c.telefono || '').replace(/\D/g, '');
    var acciones = [];
    var cerrarYRefrescar = function () { App.refresh(); };
    if (c.estado === 'pendiente') acciones.push({ label: 'Confirmar', cls: 'primary', icon: 'check', action: function () { Citas.cambiarEstado(c.id, 'confirmada'); } });
    if (c.estado === 'pendiente' || c.estado === 'confirmada') {
      acciones.push({ label: 'Completar', cls: c.estado === 'confirmada' ? 'primary' : '', icon: 'checkCircle', action: function () { Citas.completar(c.id); } });
      acciones.push({ label: 'No asistió', left: true, action: function () { Citas.cambiarEstado(c.id, 'no_asistio'); } });
      acciones.push({ label: 'Cancelar cita', cls: 'danger', left: true, action: function () { Citas.cambiarEstado(c.id, 'cancelada'); } });
    }
    if (c.estado === 'completada' && App.puede('facturacion')) acciones.push({ label: pagos.length ? 'Otro cobro' : 'Registrar cobro', cls: pagos.length ? '' : 'primary', icon: 'wallet', action: function () { g.Facturacion.nuevoCobro({ pacienteId: c.pacienteId, citaId: c.id, servicioId: c.servicioId, odontologoId: c.odontologoId }); } });
    if (c.estado === 'cancelada' || c.estado === 'no_asistio') acciones.push({ label: 'Reagendar', icon: 'calendar', action: function () { Citas.form(Object.assign({}, c, { id: c.id, estado: 'confirmada' })); } });
    acciones.unshift({ label: 'Editar', icon: 'edit', left: true, action: function () { Citas.form(c); } });
    acciones.push({ label: 'Eliminar', icon: 'trash', cls: 'ghost', left: true, action: function () {
      UI.confirm('¿Eliminar definitivamente la cita de ' + c.paciente + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('citas', c.id); UI.toast('Cita eliminada.', 'success'); cerrarYRefrescar(); } });
    } });
    UI.modal({
      title: c.paciente, subtitle: c.origen === 'web' ? '· solicitud web' : '', size: 'lg', onClose: onClose, autofocus: false,
      body: '<div class="row" style="margin-bottom:14px">' + D.estadoBadge(c.estado) + (c.origen === 'web' ? '<span class="badge web">' + icon('globe', 'sm') + 'Origen web</span>' : '<span class="badge">Origen panel</span>') +
        (c.consumoAplicado ? '<span class="badge success">' + icon('box', 'sm') + 'Insumos descontados</span>' : '') + (pagos.length ? '<span class="badge success">Cobrado ' + U.q(U.sum(pagos, 'total')) + '</span>' : '') + '</div>' +
        (c.mensaje ? '<div class="alert" style="margin-bottom:14px">' + icon('message') + '<div><b>Mensaje:</b> ' + esc(c.mensaje) + '</div></div>' : '') +
        (!c.pacienteId ? '<div class="alert warn" style="margin-bottom:14px">' + icon('userPlus') + '<div style="flex:1">Esta persona aún no tiene ficha de paciente.</div><button class="btn xs" id="crear-ficha">Crear ficha</button></div>' : '') +
        '<dl class="dl"><dt>Fecha</dt><dd>' + esc(U.fecha(c.fecha, 'larga')) + '</dd><dt>Hora</dt><dd>' + esc(c.hora) + ' – ' + U.minToHora(U.horaToMin(c.hora) + c.duracionMin) + ' (' + c.duracionMin + ' min)</dd>' +
        '<dt>Servicio</dt><dd>' + esc(sv ? sv.nombre + ' · desde ' + U.q0(sv.precioDesde) : '—') + '</dd>' +
        '<dt>Odontólogo</dt><dd>' + (od ? esc(od.nombre) : '<span class="muted">Sin asignar</span>') + '</dd><dt>Sillón</dt><dd>' + esc(c.sillon || '—') + '</dd>' +
        '<dt>Teléfono</dt><dd>' + esc(c.telefono || '—') + (wa ? ' <a class="btn xs" target="_blank" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Hola ' + c.paciente.split(' ')[0] + ', le saludamos de ' + x.cfg.nombre + ' para confirmar su cita del ' + U.fecha(c.fecha, 'dia') + ' a las ' + c.hora + '.') + '">' + icon('whatsapp', 'sm') + 'WhatsApp</a>' : '') + '</dd>' +
        '<dt>Correo</dt><dd>' + esc(c.email || '—') + '</dd>' +
        (c.pacienteId ? '<dt>Ficha</dt><dd><a href="#/pacientes/' + c.pacienteId + '" data-close-link>Ver ficha del paciente →</a></dd>' : '') +
        (c.notas ? '<dt>Notas</dt><dd>' + esc(c.notas) + '</dd>' : '') +
        '<dt>Creada</dt><dd class="muted">' + esc(U.fechaHora(c.creadoEn)) + '</dd></dl>',
      actions: acciones,
      onOpen: function (m) {
        var cf = m.el.querySelector('#crear-ficha');
        if (cf) cf.onclick = function () { var pid = Citas.crearFicha(c); m.close(); if (pid) App.go('pacientes/' + pid); };
        var l = m.el.querySelector('[data-close-link]'); if (l) l.onclick = function () { m.close(); };
      }
    });
  };

  Citas.crearFicha = function (c) {
    var partes = String(c.paciente || 'Paciente').split(/\s+/);
    var mitad = Math.ceil(partes.length / 2);
    var pac = S.add('pacientes', { nombre: partes.slice(0, mitad).join(' '), apellido: partes.slice(mitad).join(' '), telefono: c.telefono || '', email: c.email || '', alergias: [], notas: [], archivos: [], odontograma: {}, origen: c.origen || 'panel', sexo: '', fechaNacimiento: '' });
    S.update('citas', c.id, { pacienteId: pac.id });
    UI.toast('Ficha creada para ' + c.paciente + '.', 'success');
    return pac.id;
  };

  Citas.cambiarEstado = function (id, estado) {
    if (estado === 'completada') return Citas.completar(id);
    S.update('citas', id, { estado: estado });
    UI.toast('Cita marcada como «' + D.estadoLabel(estado) + '».', 'success');
    App.refresh();
  };

  /** Completar cita: descuenta insumos configurados del servicio y ofrece cobrar. */
  Citas.completar = function (id) {
    var c = D.normCita(S.getById('citas', id));
    var prods = U.byId(S.get('productos'));
    var ins = c.consumoAplicado ? [] : D.insumosCita(c);
    var cfg = D.cfg();
    var sv = S.getById('servicios', c.servicioId);
    var filas = ins.map(function (i, k) {
      var p = prods[i.productoId]; if (!p) return '';
      var falta = +p.stock < +i.cantidad;
      return '<tr><td>' + esc(p.nombre) + '<div class="small muted">' + esc(p.codigo) + '</div></td><td class="num">' + U.n(p.stock) + ' ' + esc(p.unidad) + '</td>' +
        '<td class="num" style="width:120px"><input type="number" min="0" step="0.01" value="' + i.cantidad + '" data-k="' + k + '" style="width:100px;text-align:right"></td><td>' + (falta ? '<span class="badge danger">Insuficiente</span>' : '') + '</td></tr>';
    }).join('');
    UI.modal({
      title: 'Completar cita', subtitle: c.paciente, size: 'lg',
      body: '<p>Servicio: <b>' + esc(sv ? sv.nombre : '—') + '</b></p>' +
        (c.consumoAplicado ? '<div class="alert ok">' + icon('check') + '<div>Los insumos de esta cita ya se descontaron.</div></div>' :
          ins.length ? '<label class="check" style="margin-bottom:10px"><span class="switch"><input type="checkbox" id="descontar"' + (cfg.panel.consumoAutomatico !== false ? ' checked' : '') + '><span></span></span>Descontar insumos del inventario</label>' +
            '<div class="card"><table class="table"><thead><tr><th>Insumo</th><th class="num">Stock actual</th><th class="num">Consumo</th><th></th></tr></thead><tbody>' + filas + '</tbody></table></div>' +
            '<p class="small muted" style="margin-top:8px">Los consumos por servicio se configuran en Inventario → Consumo por servicio.</p>'
            : '<div class="alert">' + icon('info') + '<div>Este servicio no tiene insumos configurados.</div></div>'),
      actions: [{ label: 'Cancelar', action: 'close' }, {
        label: 'Marcar como completada', cls: 'primary', icon: 'checkCircle', action: function (m) {
          var desc = m.el.querySelector('#descontar');
          var patch = { estado: 'completada' };
          if (!c.pacienteId) { patch.pacienteId = Citas.crearFicha(c); }
          if (desc && desc.checked) {
            var movs = [];
            m.el.querySelectorAll('[data-k]').forEach(function (inp) {
              var i = ins[+inp.getAttribute('data-k')], cant = +inp.value;
              if (cant > 0) movs.push({ productoId: i.productoId, tipo: 'salida', cantidad: cant, motivo: 'Consumo por cita: ' + (sv ? sv.nombre : ''), referencia: c.id });
            });
            D.aplicarMovimientos(movs, function (db) {
              var ct = db.citas.filter(function (q) { return q.id === c.id; })[0];
              if (ct) { Object.assign(ct, patch); ct.consumoAplicado = true; }
            });
            var bajos = movs.map(function (mv) { return S.getById('productos', mv.productoId); }).filter(function (p) { return p && +p.stock <= +p.stockMin; });
            UI.toast('Cita completada. Se descontaron ' + movs.length + ' insumos.', 'success');
            if (bajos.length) UI.toast(bajos.length + ' insumo(s) quedaron bajo el mínimo: ' + bajos.map(function (b) { return b.nombre; }).slice(0, 3).join(', '), 'warn', { title: 'Stock bajo', action: { label: 'Ver alertas', fn: function () { App.go('inventario'); } } });
          } else {
            S.update('citas', c.id, patch);
            UI.toast('Cita completada.', 'success');
          }
          App.refresh();
          if (App.puede('facturacion') && g.Facturacion) {
            var yaPagada = S.get('pagos').some(function (p) { return p.citaId === c.id && !p.anulado; });
            if (!yaPagada) setTimeout(function () {
              UI.confirm('¿Deseas registrar el cobro de esta cita ahora?', { title: 'Registrar cobro', ok: 'Cobrar' }).then(function (ok) {
                if (ok) g.Facturacion.nuevoCobro({ pacienteId: patch.pacienteId || c.pacienteId, citaId: c.id, servicioId: c.servicioId, odontologoId: c.odontologoId });
              });
            }, 50);
          }
        }
      }]
    });
  };

  App.modulo({ id: 'citas', titulo: 'Agenda y citas', icono: 'calendar', seccion: 'principal', deps: ['citas', 'servicios', 'equipo', 'config', 'pacientes'], render: render });
  g.Citas = Citas;
})(window);
