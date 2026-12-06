/* Pacientes: listado, ficha, historial, odontograma, notas clínicas, alergias y archivos */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { q: '', filtro: '', tabla: {}, tab: 'datos', herramienta: 'caries', fichaId: null };

  var CAMPOS = [
    { name: 'nombre', label: 'Nombres', required: true },
    { name: 'apellido', label: 'Apellidos', required: true },
    { name: 'dpi', label: 'DPI / identificación', size: 'third', placeholder: '0000 00000 0000' },
    { name: 'fechaNacimiento', label: 'Fecha de nacimiento', type: 'date', size: 'third', validate: function (v) { return v && v > U.hoy() ? 'No puede ser una fecha futura.' : ''; } },
    { name: 'sexo', label: 'Sexo', type: 'select', size: 'third', empty: '—', options: [{ value: 'F', label: 'Femenino' }, { value: 'M', label: 'Masculino' }, { value: 'O', label: 'Otro' }] },
    { name: 'telefono', label: 'Teléfono', type: 'tel', required: true },
    { name: 'email', label: 'Correo electrónico', type: 'email' },
    { name: 'direccion', label: 'Dirección', size: 'full' },
    { name: 'alergias', label: 'Alergias', size: 'full', placeholder: 'Separadas por coma: Penicilina, Látex', help: 'Se mostrarán como alerta en la ficha y en la agenda.' },
    { name: 'antecedentes', label: 'Antecedentes médicos', type: 'textarea', size: 'full', rows: 2 }
  ];
  function puedeClinico() { return App.user.rol !== 'recepcion'; }

  function abrirForm(p, alGuardar) {
    var v = p ? Object.assign({}, p, { alergias: (p.alergias || []).join(', ') }) : {};
    UI.formModal({
      title: p ? 'Editar paciente' : 'Nuevo paciente', size: 'lg', fields: CAMPOS, values: v,
      onDelete: p && App.user.rol === 'admin' ? function (m) {
        var tiene = S.get('citas').some(function (c) { return c.pacienteId === p.id; }) || S.get('pagos').some(function (x) { return x.pacienteId === p.id; });
        UI.confirm(tiene ? 'Este paciente tiene citas o pagos registrados. Se eliminará la ficha pero el historial quedará sin vincular. ¿Continuar?' : '¿Eliminar la ficha de ' + D.nombrePac(p) + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) {
          if (!ok) return;
          S.remove('pacientes', p.id); m.close(); UI.toast('Paciente eliminado.', 'success'); App.go('pacientes');
        });
      } : null,
      onSubmit: function (val) {
        var dup = S.get('pacientes').filter(function (x) { return (!p || x.id !== p.id) && ((val.dpi && x.dpi === val.dpi) || D.nombrePac(x).toLowerCase() === (val.nombre + ' ' + val.apellido).toLowerCase()); })[0];
        if (dup) {
          var w = document.querySelector('.modal [data-field=nombre]');
          w.classList.add('invalid'); w.querySelector('.err').textContent = 'Ya existe un paciente con ese nombre o DPI.';
          return false;
        }
        val.alergias = val.alergias ? val.alergias.split(',').map(function (a) { return a.trim(); }).filter(Boolean) : [];
        var r;
        if (p) {
          r = S.update('pacientes', p.id, val);
          // mantener el nombre en sus citas
          S.get('citas').forEach(function (c) { if (c.pacienteId === p.id && c.paciente !== D.nombrePac(r)) S.update('citas', c.id, { paciente: D.nombrePac(r) }); });
        } else r = S.add('pacientes', Object.assign(val, { odontograma: {}, notas: [], archivos: [], origen: 'panel' }));
        UI.toast(p ? 'Datos guardados.' : 'Paciente registrado.', 'success');
        if (alGuardar) alGuardar(r); else App.refresh();
      }
    });
  }

  /* ---------- Listado ---------- */
  function lista(el) {
    var pacs = S.get('pacientes');
    var citas = D.citas(), hoy = U.hoy(), mes = U.monthKey(hoy);
    var pagos = S.get('pagos'), pres = S.get('presupuestos');
    var verSaldo = App.puede('facturacion');
    var porPac = U.groupBy(citas.filter(function (c) { return c.pacienteId; }), 'pacienteId');
    var rows = pacs.map(function (p) {
      var cs = porPac[p.id] || [];
      var pas = cs.filter(function (c) { return c.fecha < hoy && c.estado === 'completada'; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; })[0];
      var fut = cs.filter(function (c) { return c.fecha >= hoy && (c.estado === 'pendiente' || c.estado === 'confirmada'); }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; })[0];
      return Object.assign({}, p, { nombreCompleto: D.nombrePac(p), ultima: pas ? pas.fecha : '', proxima: fut ? fut.fecha + ' ' + fut.hora : '', saldo: verSaldo ? D.saldoPaciente(p.id, pagos, pres).saldo : 0, nCitas: cs.length });
    });
    var filtradas = rows.filter(function (r) {
      if (st.filtro === 'alergias' && !(r.alergias || []).length) return false;
      if (st.filtro === 'nuevos' && !(r.creadoEn && U.monthKey(r.creadoEn) === mes)) return false;
      if (st.filtro === 'saldo' && !(r.saldo > 0)) return false;
      if (st.filtro === 'proxima' && !r.proxima) return false;
      return U.match(st.q, [r.nombreCompleto, r.telefono, r.email, r.dpi]);
    });
    el.innerHTML = '<div class="page-head"><div><h1>Pacientes</h1><p>' + pacs.length + ' pacientes registrados</p></div><div class="row">' +
      '<button class="btn" id="exp">' + icon('download') + 'Exportar CSV</button><button class="btn primary" id="nuevo">' + icon('userPlus') + 'Nuevo paciente</button></div></div>' +
      '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Nombre, teléfono, correo o DPI…') +
      '<select id="filtro"><option value="">Todos</option><option value="proxima">Con próxima cita</option><option value="nuevos">Nuevos este mes</option><option value="alergias">Con alergias</option>' + (verSaldo ? '<option value="saldo">Con saldo pendiente</option>' : '') + '</select>' +
      '<span class="spacer"></span><span class="muted small">' + filtradas.length + ' resultado(s)</span></div></div><div id="tbl"></div></div>';
    el.querySelector('#filtro').value = st.filtro;
    var cols = [
      { key: 'nombreCompleto', label: 'Paciente', render: function (r) { return '<div class="row" style="flex-wrap:nowrap">' + U.avatar(r.nombreCompleto, null, 'sm') + '<div><b>' + esc(r.nombreCompleto) + '</b>' + ((r.alergias || []).length ? ' <span class="badge danger" title="Alergias: ' + esc(r.alergias.join(', ')) + '">' + icon('alert', 'sm') + 'Alergias</span>' : '') + '<div class="small muted">' + (r.fechaNacimiento ? U.edad(r.fechaNacimiento) + ' años' : 'Edad no registrada') + (r.dpi ? ' · DPI ' + esc(r.dpi) : '') + '</div></div></div>'; } },
      { key: 'telefono', label: 'Contacto', render: function (r) { return esc(r.telefono || '—') + '<div class="small muted">' + esc(r.email || '') + '</div>'; } },
      { key: 'ultima', label: 'Última visita', render: function (r) { return r.ultima ? U.fecha(r.ultima) : '<span class="muted">—</span>'; } },
      { key: 'proxima', label: 'Próxima cita', render: function (r) { return r.proxima ? '<span class="badge info">' + U.fecha(r.proxima.slice(0, 10), 'dia') + ' ' + r.proxima.slice(11) + '</span>' : '<span class="muted">—</span>'; } },
      { key: 'creadoEn', label: 'Registro', render: function (r) { return '<span class="small">' + U.fecha(r.creadoEn) + '</span>'; } }
    ];
    if (verSaldo) cols.push({ key: 'saldo', label: 'Saldo', num: true, render: function (r) { return r.saldo > 0 ? '<b style="color:var(--warning)">' + U.q(r.saldo) + '</b>' : '<span class="muted">' + U.q(0) + '</span>'; } });
    UI.table(el.querySelector('#tbl'), { rows: filtradas, columns: cols, state: st.tabla, sort: { key: 'nombreCompleto' }, onRow: function (r) { App.go('pacientes/' + r.id); } });
    var s = el.querySelector('[data-search]');
    s.oninput = U.debounce(function () { st.q = s.value; st.tabla.page = 0; lista(el); el.querySelector('[data-search]').focus(); var i = el.querySelector('[data-search]'); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    el.querySelector('#filtro').onchange = function (e) { st.filtro = e.target.value; st.tabla.page = 0; lista(el); };
    el.querySelector('#nuevo').onclick = function () { abrirForm(null, function (r) { App.go('pacientes/' + r.id); }); };
    el.querySelector('#exp').onclick = function () {
      U.csv('pacientes.csv', filtradas, [
        { label: 'Nombres', key: 'nombre' }, { label: 'Apellidos', key: 'apellido' }, { label: 'DPI', key: 'dpi' }, { label: 'Fecha nacimiento', key: 'fechaNacimiento' },
        { label: 'Teléfono', key: 'telefono' }, { label: 'Correo', key: 'email' }, { label: 'Dirección', key: 'direccion' },
        { label: 'Alergias', value: function (r) { return (r.alergias || []).join('; '); } }, { label: 'Última visita', key: 'ultima' }, { label: 'Próxima cita', key: 'proxima' }, { label: 'Saldo', key: 'saldo' }
      ]);
    };
  }

  /* ---------- Ficha ---------- */
  function ficha(el, id) {
    var p = S.getById('pacientes', id);
    if (!p) { el.innerHTML = UI.empty('El paciente no existe.', 'user') + '<p class="center"><a href="#/pacientes" class="btn">Volver</a></p>'; return; }
    if (st.fichaId !== id) { st.fichaId = id; st.tab = 'datos'; }
    var nombre = D.nombrePac(p);
    var citas = D.citas().filter(function (c) { return c.pacienteId === id; }).sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? 1 : -1; });
    var verFact = App.puede('facturacion');
    var saldo = D.saldoPaciente(id);
    var hoy = U.hoy();
    var prox = citas.filter(function (c) { return c.fecha >= hoy && (c.estado === 'pendiente' || c.estado === 'confirmada'); }).slice(-1)[0];
    var tabs = [{ id: 'datos', label: 'Datos', icon: 'idCard' }, { id: 'citas', label: 'Historial de citas', icon: 'calendar', count: citas.length }, { id: 'odontograma', label: 'Odontograma', icon: 'tooth' },
      { id: 'notas', label: 'Notas clínicas', icon: 'clipboard', count: (p.notas || []).length }, { id: 'archivos', label: 'Archivos', icon: 'file', count: (p.archivos || []).length }];
    if (verFact) tabs.push({ id: 'pagos', label: 'Pagos y saldo', icon: 'wallet' });
    el.innerHTML = '<div class="page-head"><div><a href="#/pacientes" class="small">← Pacientes</a></div><div class="row">' +
      '<button class="btn" id="edit">' + icon('edit') + 'Editar</button>' + (verFact ? '<button class="btn" id="cobrar">' + icon('wallet') + 'Cobrar</button>' : '') + '<button class="btn primary" id="agendar">' + icon('calendar') + 'Agendar cita</button></div></div>' +
      '<div class="card mb"><div class="patient-head">' + U.avatar(nombre, null, 'lg') + '<div class="info"><h1>' + esc(nombre) + '</h1><div class="muted">' +
      [p.fechaNacimiento ? U.edad(p.fechaNacimiento) + ' años' : '', p.sexo === 'F' ? 'Femenino' : p.sexo === 'M' ? 'Masculino' : '', p.telefono, p.email].filter(Boolean).map(esc).join(' · ') + '</div>' +
      ((p.alergias || []).length ? '<div class="row" style="margin-top:8px">' + icon('alert', 'sm') + '<b style="color:var(--critical)">Alergias:</b>' + p.alergias.map(function (a) { return '<span class="chip">' + esc(a) + '</span>'; }).join('') + '</div>' : '<div class="small muted" style="margin-top:6px">Sin alergias registradas</div>') + '</div>' +
      '<div class="facts"><div><span>Citas</span><b>' + citas.length + '</b></div><div><span>Próxima cita</span><b>' + (prox ? U.fecha(prox.fecha, 'dia') + ' ' + prox.hora : '—') + '</b></div>' +
      (verFact ? '<div><span>Total pagado</span><b>' + U.q(saldo.pagado) + '</b></div><div><span>Saldo pendiente</span><b style="color:' + (saldo.saldo > 0 ? 'var(--warning)' : 'inherit') + '">' + U.q(saldo.saldo) + '</b></div>' : '') + '</div></div></div>' +
      UI.tabs(tabs, st.tab) + '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; ficha(el, id); });
    el.querySelector('#edit').onclick = function () { abrirForm(p); };
    el.querySelector('#agendar').onclick = function () { Citas.form({ pacienteId: p.id, paciente: nombre, telefono: p.telefono, email: p.email }); };
    var cb = el.querySelector('#cobrar'); if (cb) cb.onclick = function () { Facturacion.nuevoCobro({ pacienteId: p.id }); };
    var tab = el.querySelector('#tab');
    ({ datos: tabDatos, citas: tabCitas, odontograma: tabOdonto, notas: tabNotas, archivos: tabArchivos, pagos: tabPagos })[st.tab](tab, p, citas, el);
  }

  function tabDatos(tab, p) {
    tab.innerHTML = '<div class="grid cols-2"><div class="card"><div class="card-head"><h3>Datos personales</h3></div><div class="card-body"><dl class="dl">' +
      '<dt>Nombres</dt><dd>' + esc(p.nombre) + '</dd><dt>Apellidos</dt><dd>' + esc(p.apellido) + '</dd><dt>DPI</dt><dd>' + esc(p.dpi || '—') + '</dd>' +
      '<dt>Nacimiento</dt><dd>' + (p.fechaNacimiento ? U.fecha(p.fechaNacimiento) + ' (' + U.edad(p.fechaNacimiento) + ' años)' : '—') + '</dd>' +
      '<dt>Teléfono</dt><dd>' + esc(p.telefono || '—') + '</dd><dt>Correo</dt><dd>' + esc(p.email || '—') + '</dd><dt>Dirección</dt><dd>' + esc(p.direccion || '—') + '</dd>' +
      '<dt>Registrado</dt><dd>' + U.fecha(p.creadoEn) + (p.origen === 'web' ? ' <span class="badge web">vía web</span>' : '') + '</dd></dl></div></div>' +
      '<div class="card"><div class="card-head"><h3>Información médica</h3></div><div class="card-body"><h4 style="margin-bottom:6px">Alergias</h4><div class="row" id="alergias">' +
      ((p.alergias || []).length ? p.alergias.map(function (a, i) { return '<span class="chip">' + esc(a) + (puedeClinico() || App.user.rol === 'recepcion' ? '<button data-del="' + i + '" aria-label="Quitar">×</button>' : '') + '</span>'; }).join('') : '<span class="muted">Ninguna registrada</span>') + '</div>' +
      '<div class="row" style="margin-top:10px"><input id="nueva-alergia" placeholder="Agregar alergia…" style="flex:1"><button class="btn sm" id="add-alergia">' + icon('plus', 'sm') + 'Agregar</button></div>' +
      '<h4 style="margin:16px 0 6px">Antecedentes</h4><p>' + esc(p.antecedentes || 'Sin antecedentes registrados.') + '</p></div></div></div>';
    function guardar(lista) { S.update('pacientes', p.id, { alergias: lista }); App.refresh(); }
    tab.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { var l = p.alergias.slice(); l.splice(+b.getAttribute('data-del'), 1); guardar(l); UI.toast('Alergia eliminada.', 'success'); }; });
    var add = function () { var v = tab.querySelector('#nueva-alergia').value.trim(); if (!v) return; guardar((p.alergias || []).concat([v])); UI.toast('Alergia registrada.', 'success'); };
    tab.querySelector('#add-alergia').onclick = add;
    tab.querySelector('#nueva-alergia').onkeydown = function (e) { if (e.key === 'Enter') add(); };
  }

  function tabCitas(tab, p, citas) {
    var sv = U.byId(S.get('servicios')), eq = U.byId(S.get('equipo'));
    tab.innerHTML = '<div class="card" id="tbl"></div>';
    UI.table(tab.querySelector('#tbl'), {
      rows: citas, pageSize: 15, empty: 'Este paciente aún no tiene citas.', onRow: function (r) { Citas.detalle(r.id); },
      columns: [
        { key: 'fecha', label: 'Fecha', sort: function (r) { return r.fecha + r.hora; }, render: function (r) { return '<b>' + U.fecha(r.fecha) + '</b> <span class="muted">' + r.hora + '</span>'; } },
        { key: 'servicio', label: 'Servicio', sort: function (r) { return (sv[r.servicioId] || {}).nombre; }, render: function (r) { return esc((sv[r.servicioId] || {}).nombre || '—') + (r.origen === 'web' ? ' <span class="badge web">Web</span>' : ''); } },
        { key: 'odo', label: 'Odontólogo', render: function (r) { return esc((eq[r.odontologoId] || {}).nombre || '—'); } },
        { key: 'estado', label: 'Estado', render: function (r) { return D.estadoBadge(r.estado); } },
        { key: 'notas', label: 'Notas', render: function (r) { return '<span class="small muted">' + esc(r.notas || r.mensaje || '') + '</span>'; } }
      ]
    });
  }

  /* ---------- Odontograma ---------- */
  var SUP = [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28]];
  var INF = [[48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]];
  function dienteSvg(n, estado, arriba) {
    var e = D.ODONTO_ESTADOS.filter(function (x) { return x.value === estado; })[0] || D.ODONTO_ESTADOS[0];
    var molar = n % 10 >= 6, premolar = n % 10 >= 4 && n % 10 <= 5;
    var w = molar ? 30 : premolar ? 24 : 20;
    var x0 = (36 - w) / 2;
    // corona + raíz(es)
    var corona = '<rect class="crown" x="' + x0 + '" y="' + (arriba ? 20 : 4) + '" width="' + w + '" height="18" rx="6" fill="' + e.color + '"' + (estado === 'corona' ? ' stroke="#b45309" stroke-width="3"' : '') + '/>';
    var raiz = '';
    var ry1 = arriba ? 2 : 22, ry2 = arriba ? 20 : 42;
    var nr = molar ? 2 : 1;
    for (var i = 0; i < nr; i++) {
      var cx = nr === 1 ? 18 : x0 + 7 + i * (w - 14);
      raiz += '<path d="M' + (cx - 4) + ',' + (arriba ? ry2 : ry1) + ' Q' + cx + ',' + (arriba ? ry1 - 2 : ry2 + 2) + ' ' + (cx + 4) + ',' + (arriba ? ry2 : ry1) + '" fill="' + (estado === 'endodoncia' ? '#a855f7' : estado === 'implante' ? '#94a3b8' : '#f1f5f9') + '" stroke="#8aa0a8" stroke-width="1.2"/>';
    }
    if (estado === 'implante') raiz = '<rect x="15" y="' + (arriba ? 2 : 22) + '" width="6" height="18" fill="#64748b"/><path d="M14 ' + (arriba ? 6 : 26) + 'h8M14 ' + (arriba ? 10 : 30) + 'h8M14 ' + (arriba ? 14 : 34) + 'h8" stroke="#fff"/>';
    var marca = '';
    if (estado === 'ausente' || estado === 'extraccion') marca = '<path d="M6 6 L30 40 M30 6 L6 40" stroke="' + (estado === 'ausente' ? '#64748b' : '#c2410c') + '" stroke-width="2.5"/>';
    return '<svg viewBox="0 0 36 44">' + (estado === 'ausente' ? '<g opacity=".35">' + raiz + corona + '</g>' : raiz + corona) + marca + '</svg>';
  }
  function tabOdonto(tab, p) {
    var odo = p.odontograma || {};
    var editable = puedeClinico();
    function arco(filas, arriba) {
      return '<div class="odo-arch">' + filas.map(function (lado) {
        return '<div class="odo-side">' + lado.map(function (n) {
          var e = odo[String(n)] || 'sano';
          var lbl = (D.ODONTO_ESTADOS.filter(function (x) { return x.value === e; })[0] || {}).label;
          var num = '<span class="num">' + n + '</span>';
          return '<button class="tooth" data-t="' + n + '" title="Pieza ' + n + ': ' + esc(lbl) + '"' + (editable ? '' : ' disabled') + '>' + (arriba ? num : '') + dienteSvg(n, e, arriba) + (arriba ? '' : num) + '</button>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    }
    var cuenta = {}; Object.keys(odo).forEach(function (k) { cuenta[odo[k]] = (cuenta[odo[k]] || 0) + 1; });
    tab.innerHTML = '<div class="card"><div class="card-head"><div><h3>Odontograma</h3><div class="sub">Numeración FDI · 32 piezas permanentes. ' + (editable ? 'Elige un estado y haz clic sobre la pieza.' : 'Solo lectura para tu rol.') + '</div></div>' +
      (editable ? '<button class="btn xs" id="odo-reset">' + icon('refresh', 'sm') + 'Limpiar</button>' : '') + '</div><div class="card-body">' +
      (editable ? '<div class="odo-tools">' + D.ODONTO_ESTADOS.map(function (e) { return '<button data-tool="' + e.value + '" class="' + (st.herramienta === e.value ? 'active' : '') + '"><i style="background:' + e.color + '"></i>' + e.label + (cuenta[e.value] ? ' <span class="badge">' + cuenta[e.value] + '</span>' : '') + '</button>'; }).join('') + '</div>' : '') +
      '<div class="odontograma"><div class="small muted center" style="margin-bottom:6px">Superior · derecha del paciente ← → izquierda</div>' + arco(SUP, true) + arco(INF, false) + '<div class="small muted center" style="margin-top:6px">Inferior</div></div>' +
      '<div class="legend" style="margin-top:14px">' + D.ODONTO_ESTADOS.filter(function (e) { return e.value !== 'sano'; }).map(function (e) { return '<span><i style="background:' + e.color + '"></i>' + e.label + ': <b>' + (cuenta[e.value] || 0) + '</b></span>'; }).join('') + '</div></div></div>';
    if (!editable) return;
    tab.querySelectorAll('[data-tool]').forEach(function (b) { b.onclick = function () { st.herramienta = b.getAttribute('data-tool'); tab.querySelectorAll('[data-tool]').forEach(function (x) { x.classList.toggle('active', x === b); }); }; });
    tab.querySelectorAll('[data-t]').forEach(function (b) {
      b.onclick = function () {
        var n = b.getAttribute('data-t');
        var nuevo = Object.assign({}, odo);
        if (st.herramienta === 'sano' || nuevo[n] === st.herramienta) delete nuevo[n]; else nuevo[n] = st.herramienta;
        S.update('pacientes', p.id, { odontograma: nuevo });
        p.odontograma = nuevo;
        tabOdonto(tab, p);
      };
    });
    tab.querySelector('#odo-reset').onclick = function () {
      UI.confirm('¿Marcar todas las piezas como sanas?', { ok: 'Limpiar' }).then(function (ok) { if (ok) { S.update('pacientes', p.id, { odontograma: {} }); p.odontograma = {}; tabOdonto(tab, p); } });
    };
  }

  function tabNotas(tab, p) {
    var notas = (p.notas || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var editable = puedeClinico();
    tab.innerHTML = '<div class="grid cols-2"><div class="card"><div class="card-head"><h3>Notas clínicas</h3><span class="sub">' + notas.length + ' nota(s)</span></div><div class="card-body">' +
      (notas.length ? notas.map(function (n) { return '<div class="note"><div class="meta">' + U.fechaHora(n.fecha) + ' · ' + esc(n.autor) + (editable ? ' · <a href="#" data-del="' + n.id + '">eliminar</a>' : '') + '</div>' + esc(n.texto) + '</div>'; }).join('') : UI.empty('Sin notas clínicas.', 'clipboard')) + '</div></div>' +
      (editable ? '<div class="card"><div class="card-head"><h3>Nueva nota</h3></div><div class="card-body"><textarea id="nota" rows="6" style="width:100%" placeholder="Evolución, diagnóstico, indicaciones…"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn primary" id="add-nota">' + icon('plus') + 'Agregar nota</button></div></div></div>' :
        '<div class="alert">' + icon('lock') + '<div>Las notas clínicas solo pueden ser escritas por odontólogos y administradores.</div></div>') + '</div>';
    if (!editable) return;
    tab.querySelector('#add-nota').onclick = function () {
      var t = tab.querySelector('#nota').value.trim();
      if (t.length < 3) { UI.toast('Escribe el contenido de la nota.', 'warn'); return; }
      S.update('pacientes', p.id, { notas: (p.notas || []).concat([{ id: U.uid('nt'), fecha: new Date().toISOString(), autor: App.user.nombre, texto: t }]) });
      UI.toast('Nota agregada.', 'success'); App.refresh();
    };
    tab.querySelectorAll('[data-del]').forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); UI.confirm('¿Eliminar esta nota?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.update('pacientes', p.id, { notas: (p.notas || []).filter(function (n) { return n.id !== a.getAttribute('data-del'); }) }); App.refresh(); } }); };
    });
  }

  function tabArchivos(tab, p) {
    var arch = p.archivos || [];
    tab.innerHTML = '<div class="card"><div class="card-head"><div><h3>Archivos del paciente</h3><div class="sub">Radiografías, consentimientos, fotos. En esta demo solo se guardan los datos del archivo (y una vista previa si es una imagen pequeña).</div></div>' +
      '<label class="btn primary sm">' + icon('upload', 'sm') + 'Subir archivo<input type="file" id="file" hidden multiple></label></div><div class="card-body">' +
      (arch.length ? '<div class="grid cols-3">' + arch.map(function (a) {
        var img = /^image\//.test(a.tipo);
        return '<div class="file-tile">' + (a.preview ? '<img src="' + a.preview + '" style="width:38px;height:38px;object-fit:cover;border-radius:8px">' : '<span class="ficon">' + icon(img ? 'image' : 'file') + '</span>') +
          '<div style="flex:1;min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>' + esc(a.nombre) + '</b></div><div class="small muted">' + U.bytes(a.tamano || 0) + ' · ' + U.fecha(a.fecha) + (a.descripcion ? ' · ' + esc(a.descripcion) : '') + '</div></div>' +
          (a.preview ? '<button class="btn xs ghost" data-ver="' + a.id + '" title="Ver">' + icon('eye', 'sm') + '</button>' : '') +
          '<button class="btn xs ghost" data-del="' + a.id + '" title="Eliminar">' + icon('trash', 'sm') + '</button></div>';
      }).join('') + '</div>' : UI.empty('No hay archivos. Sube radiografías o documentos.', 'file')) + '</div></div>';
    tab.querySelector('#file').onchange = function (e) {
      var files = Array.prototype.slice.call(e.target.files);
      var pend = files.length, nuevos = [];
      files.forEach(function (f) {
        var meta = { id: U.uid('arc'), nombre: f.name, tipo: f.type || 'application/octet-stream', tamano: f.size, fecha: new Date().toISOString(), descripcion: 'Subido por ' + App.user.nombre };
        if (/^image\//.test(f.type) && f.size < 150 * 1024) {
          var r = new FileReader(); r.onload = function () { meta.preview = r.result; nuevos.push(meta); fin(); }; r.readAsDataURL(f);
        } else { nuevos.push(meta); fin(); }
      });
      function fin() { if (--pend > 0) return; var act = S.getById('pacientes', p.id); S.update('pacientes', p.id, { archivos: (act.archivos || []).concat(nuevos) }); UI.toast(nuevos.length + ' archivo(s) agregado(s).', 'success'); App.refresh(); }
    };
    tab.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () { UI.confirm('¿Eliminar el archivo?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.update('pacientes', p.id, { archivos: arch.filter(function (a) { return a.id !== b.getAttribute('data-del'); }) }); App.refresh(); } }); };
    });
    tab.querySelectorAll('[data-ver]').forEach(function (b) {
      b.onclick = function () { var a = arch.filter(function (x) { return x.id === b.getAttribute('data-ver'); })[0]; UI.modal({ title: a.nombre, body: '<img src="' + a.preview + '" style="max-width:100%;display:block;margin:auto">' }); };
    });
  }

  function tabPagos(tab, p) {
    var pagos = S.get('pagos').filter(function (x) { return x.pacienteId === p.id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var pres = S.get('presupuestos').filter(function (x) { return x.pacienteId === p.id; });
    tab.innerHTML = '<div class="grid cols-2"><div class="card"><div class="card-head"><h3>Cobros</h3><button class="btn xs primary" id="nc">' + icon('plus', 'sm') + 'Nuevo cobro</button></div><div id="t1"></div></div>' +
      '<div class="card"><div class="card-head"><h3>Presupuestos</h3><button class="btn xs" id="np">' + icon('plus', 'sm') + 'Nuevo presupuesto</button></div><div id="t2"></div></div></div>';
    UI.table(tab.querySelector('#t1'), {
      rows: pagos, pageSize: 10, empty: 'Sin cobros registrados.',
      columns: [
        { key: 'fecha', label: 'Fecha', render: function (r) { return U.fecha(r.fecha) + '<div class="small muted">' + esc(r.numero) + '</div>'; } },
        { key: 'concepto', label: 'Concepto', render: function (r) { return esc((r.items || []).map(function (i) { return i.descripcion; }).join(', ')) + (r.anulado ? ' <span class="badge danger">Anulado</span>' : ''); } },
        { key: 'total', label: 'Total', num: true, render: function (r) { return U.q(r.total); } },
        { label: '', cls: 'actions', render: function () { return '<button class="btn xs ghost" data-act="rec" title="Recibo">' + icon('printer', 'sm') + '</button>'; } }
      ],
      onAction: function (a, r) { Facturacion.verRecibo(r.id); }
    });
    UI.table(tab.querySelector('#t2'), {
      rows: pres, pageSize: 10, empty: 'Sin presupuestos.',
      columns: [
        { key: 'numero', label: 'N.º', render: function (r) { return esc(r.numero) + '<div class="small muted">' + U.fecha(r.fecha) + '</div>'; } },
        { key: 'total', label: 'Total', num: true, render: function (r) { return U.q(r.total); } },
        { key: 'abonado', label: 'Abonado', num: true, sort: function (r) { return D.abonadoPresupuesto(r.id); }, render: function (r) { return U.q(D.abonadoPresupuesto(r.id)); } },
        { key: 'estado', label: 'Estado', render: function (r) { return '<span class="badge ' + r.estado + '">' + esc(r.estado) + '</span>'; } }
      ],
      onRow: function (r) { Facturacion.editarPresupuesto(r); }
    });
    tab.querySelector('#nc').onclick = function () { Facturacion.nuevoCobro({ pacienteId: p.id }); };
    tab.querySelector('#np').onclick = function () { Facturacion.editarPresupuesto({ pacienteId: p.id }); };
  }

  function render(el, params) {
    if (params && params[0]) ficha(el, params[0]); else lista(el);
  }

  window.Pacientes = { form: abrirForm };
  App.modulo({ id: 'pacientes', titulo: 'Pacientes', icono: 'users', seccion: 'principal', deps: ['pacientes', 'citas', 'pagos', 'presupuestos'], render: render });
})();
