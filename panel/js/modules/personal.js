/* Personal y usuarios: equipo clínico, horarios, comisiones y cuentas del panel */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { tab: 'equipo', mes: U.monthKey(U.hoy()) };
  var DIAS = [['lun', 'Lunes'], ['mar', 'Martes'], ['mie', 'Miércoles'], ['jue', 'Jueves'], ['vie', 'Viernes'], ['sab', 'Sábado'], ['dom', 'Domingo']];
  var TIPOS = { odontologo: 'Odontólogo', higienista: 'Higienista', asistente: 'Asistente' };

  function resumenHorario(h) {
    if (!h) return '—';
    return DIAS.filter(function (d) { return h[d[0]]; }).map(function (d) { return d[1].slice(0, 3) + ' ' + h[d[0]][0] + '–' + h[d[0]][1]; }).join(' · ') || 'Sin horario';
  }

  function formEquipo(e) {
    var h = (e && e.horario) || { lun: ['08:00', '17:00'], mar: ['08:00', '17:00'], mie: ['08:00', '17:00'], jue: ['08:00', '17:00'], vie: ['08:00', '17:00'], sab: null, dom: null };
    var fields = [
      { name: 'nombre', label: 'Nombre completo', required: true },
      { name: 'especialidad', label: 'Especialidad / cargo', required: true },
      { name: 'tipo', label: 'Tipo', type: 'select', options: Object.keys(TIPOS).map(function (k) { return { value: k, label: TIPOS[k] }; }), size: 'third' },
      { name: 'colegiado', label: 'N.º colegiado', size: 'third' },
      { name: 'comision', label: 'Comisión (%)', type: 'number', min: 0, max: 100, step: 0.5, size: 'third', help: 'Sobre los cobros atribuidos.' },
      { name: 'telefono', label: 'Teléfono', type: 'tel' }, { name: 'email', label: 'Correo', type: 'email' },
      { name: 'color', label: 'Color en agenda', type: 'color', size: 'third' },
      { name: 'activo', label: 'Web', type: 'checkbox', text: 'Mostrar en la web', default: true, size: 'third' },
      { name: 'horarioHtml', label: 'Horario de atención', type: 'html', html: '<div class="horario-grid">' + DIAS.map(function (d) {
        var v = h[d[0]];
        return '<span>' + d[1] + '</span><label class="check small"><input type="checkbox" data-dia="' + d[0] + '"' + (v ? ' checked' : '') + '>Atiende</label>' +
          '<input type="time" data-ini="' + d[0] + '" value="' + (v ? v[0] : '08:00') + '"><input type="time" data-fin="' + d[0] + '" value="' + (v ? v[1] : '17:00') + '">';
      }).join('') + '</div>' }
    ];
    UI.formModal({
      title: e ? 'Editar: ' + e.nombre : 'Nuevo integrante', size: 'lg', fields: fields, values: e || { tipo: 'odontologo', comision: 25, color: '#257de0', activo: true },
      onDelete: e ? function (m) {
        var citas = S.get('citas').filter(function (c) { return c.odontologoId === e.id && c.fecha >= U.hoy() && (c.estado === 'pendiente' || c.estado === 'confirmada'); }).length;
        UI.confirm(citas ? e.nombre + ' tiene ' + citas + ' cita(s) futuras que quedarán sin odontólogo. ¿Eliminar?' : '¿Eliminar a ' + e.nombre + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) {
          if (ok) { S.remove('equipo', e.id); m.close(); UI.toast('Integrante eliminado.', 'success'); App.refresh(); }
        });
      } : null,
      onSubmit: function (v, m) {
        var hor = {}, err = '';
        DIAS.forEach(function (d) {
          var on = m.el.querySelector('[data-dia=' + d[0] + ']').checked;
          var a = m.el.querySelector('[data-ini=' + d[0] + ']').value, b = m.el.querySelector('[data-fin=' + d[0] + ']').value;
          if (on && (!a || !b || a >= b)) err = 'Revisa el horario del ' + d[1].toLowerCase() + ': la hora de salida debe ser mayor a la de entrada.';
          hor[d[0]] = on ? [a, b] : null;
        });
        if (err) { UI.toast(err, 'error'); return false; }
        v.horario = hor; v.comision = +v.comision || 0;
        if (e) S.update('equipo', e.id, v); else S.add('equipo', Object.assign(v, { bio: '', foto: '', orden: S.get('equipo').length + 1 }));
        UI.toast('Datos del personal guardados.', 'success'); App.refresh();
      }
    });
  }

  function formUsuario(u) {
    var fields = [
      { name: 'usuario', label: 'Usuario', required: true, validate: function (v) { if (!/^[a-z0-9._-]{3,}$/i.test(v)) return 'Mínimo 3 caracteres, sin espacios.'; return S.get('usuarios').some(function (x) { return x.usuario.toLowerCase() === v.toLowerCase() && (!u || x.id !== u.id); }) ? 'Ese usuario ya existe.' : ''; } },
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'rol', label: 'Rol', type: 'select', options: Object.keys(D.ROLES).map(function (k) { return { value: k, label: D.ROLES[k] }; }), validate: function (v) { return u && u.id === App.user.id && v !== 'admin' ? 'No puedes quitarte el rol de administrador.' : ''; } },
      { name: 'equipoId', label: 'Vincular a odontólogo', type: 'select', empty: '—', options: D.odontologos().map(function (o) { return { value: o.id, label: o.nombre }; }), validate: function (v, all) { return all.rol === 'odontologo' && !v ? 'Un usuario odontólogo debe estar vinculado.' : ''; } },
      { name: 'password', label: u ? 'Nueva contraseña (opcional)' : 'Contraseña', type: 'password', required: !u, validate: function (v) { return v && v.length < 6 ? 'Mínimo 6 caracteres.' : ''; } },
      { name: 'activo', type: 'checkbox', text: 'Usuario activo', default: true, validate: function (v) { return u && u.id === App.user.id && !v ? 'No puedes desactivar tu propio usuario.' : ''; } }
    ];
    var vals = u ? Object.assign({}, u, { password: '' }) : { rol: 'recepcion', activo: true };
    UI.formModal({
      title: u ? 'Editar usuario' : 'Nuevo usuario', fields: fields, values: vals,
      onDelete: u && u.id !== App.user.id ? function (m) { UI.confirm('¿Eliminar el usuario «' + u.usuario + '»?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('usuarios', u.id); m.close(); App.refresh(); } }); } : null,
      onSubmit: function (v) {
        if (!v.password) delete v.password;
        if (v.rol !== 'odontologo') v.equipoId = v.equipoId || null;
        if (u) S.update('usuarios', u.id, v); else S.add('usuarios', v);
        UI.toast('Usuario guardado.', 'success'); App.refresh();
      }
    });
  }

  function comisiones(mes) {
    var pagos = S.get('pagos').filter(function (p) { return !p.anulado && U.monthKey(p.fecha) === mes; });
    var citas = D.citas().filter(function (c) { return c.estado === 'completada' && U.monthKey(c.fecha) === mes; });
    return D.odontologos().map(function (o) {
      var ing = U.sum(pagos.filter(function (p) { return p.odontologoId === o.id; }), 'total');
      return { id: o.id, nombre: o.nombre, color: o.color, comision: +o.comision || 0, ingresos: ing, monto: ing * (+o.comision || 0) / 100, citas: citas.filter(function (c) { return c.odontologoId === o.id; }).length };
    });
  }

  function render(el) {
    el.innerHTML = '<div class="page-head"><div><h1>Personal y usuarios</h1><p>Equipo clínico, horarios, comisiones y accesos al panel</p></div><div class="row">' +
      (st.tab === 'usuarios' ? '<button class="btn primary" id="nu">' + icon('userPlus') + 'Nuevo usuario</button>' : '<button class="btn primary" id="ne">' + icon('plus') + 'Nuevo integrante</button>') + '</div></div>' +
      UI.tabs([{ id: 'equipo', label: 'Equipo clínico', icon: 'stethoscope' }, { id: 'comisiones', label: 'Comisiones', icon: 'percent' }, { id: 'usuarios', label: 'Usuarios del panel', icon: 'lock' }], st.tab) + '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; render(el); });
    var b1 = el.querySelector('#nu'); if (b1) b1.onclick = function () { formUsuario(null); };
    var b2 = el.querySelector('#ne'); if (b2) b2.onclick = function () { formEquipo(null); };
    var box = el.querySelector('#tab');
    if (st.tab === 'equipo') {
      var hoy = U.hoy();
      var citasHoy = D.citas().filter(function (c) { return c.fecha === hoy && c.estado !== 'cancelada'; });
      box.innerHTML = '<div class="card" id="tbl"></div>';
      UI.table(box.querySelector('#tbl'), {
        rows: S.get('equipo'), sort: { key: 'orden' }, onRow: formEquipo,
        columns: [
          { key: 'orden', label: 'Integrante', sort: function (r) { return r.orden || 99; }, render: function (r) { return '<div class="row" style="flex-wrap:nowrap">' + U.avatar(r.nombre, r.foto, 'sm') + '<div><b>' + esc(r.nombre) + '</b><div class="small muted">' + esc(r.especialidad) + '</div></div></div>'; } },
          { key: 'tipo', label: 'Tipo', render: function (r) { return '<span class="badge">' + esc(TIPOS[r.tipo || 'odontologo']) + '</span>'; } },
          { key: 'colegiado', label: 'Colegiado', render: function (r) { return '<span class="mono">' + esc(r.colegiado || '—') + '</span>'; } },
          { key: 'contacto', label: 'Contacto', render: function (r) { return '<span class="small">' + esc(r.telefono || '—') + '<br>' + esc(r.email || '') + '</span>'; } },
          { key: 'horario', label: 'Horario', sortable: false, render: function (r) { return '<span class="small">' + esc(resumenHorario(r.horario)) + '</span>'; } },
          { key: 'hoy', label: 'Citas hoy', num: true, sort: function (r) { return citasHoy.filter(function (c) { return c.odontologoId === r.id; }).length; }, render: function (r) { return citasHoy.filter(function (c) { return c.odontologoId === r.id; }).length; } },
          { key: 'comision', label: 'Comisión', num: true, render: function (r) { return (r.comision || 0) + '%'; } },
          { key: 'color', label: 'Color', render: function (r) { return '<span style="display:inline-block;width:18px;height:18px;border-radius:5px;background:' + esc(r.color || '#ccc') + '"></span>'; } }
        ]
      });
    } else if (st.tab === 'comisiones') {
      var rows = comisiones(st.mes);
      var meses = []; var d0 = U.parse(U.hoy());
      for (var i = 0; i < 6; i++) { var dm = new Date(d0.getFullYear(), d0.getMonth() - i, 1); meses.push({ k: U.monthKey(dm), l: U.MESES[dm.getMonth()] + ' ' + dm.getFullYear() }); }
      box.innerHTML = '<div class="card"><div class="card-head"><div><h3>Comisiones del mes</h3><div class="sub">Porcentaje de cada odontólogo sobre los cobros que tiene atribuidos.</div></div><div class="row"><select id="mes">' + meses.map(function (m) { return '<option value="' + m.k + '"' + (m.k === st.mes ? ' selected' : '') + '>' + m.l + '</option>'; }).join('') + '</select><button class="btn sm" id="exp">' + icon('download', 'sm') + 'CSV</button></div></div><div id="tbl"></div></div>';
      UI.table(box.querySelector('#tbl'), {
        rows: rows, sort: { key: 'ingresos', dir: 'desc' }, pageSize: 0,
        columns: [
          { key: 'nombre', label: 'Odontólogo', render: function (r) { return '<span class="row" style="gap:8px"><i style="width:10px;height:10px;border-radius:3px;background:' + r.color + ';display:inline-block"></i><b>' + esc(r.nombre) + '</b></span>'; } },
          { key: 'citas', label: 'Citas completadas', num: true },
          { key: 'ingresos', label: 'Ingresos atribuidos', num: true, render: function (r) { return U.q(r.ingresos); } },
          { key: 'comision', label: '%', num: true, render: function (r) { return r.comision + '%'; } },
          { key: 'monto', label: 'Comisión a pagar', num: true, render: function (r) { return '<b>' + U.q(r.monto) + '</b>'; } }
        ],
        footer: function (rs) { return '<tr><td>Total</td><td class="num">' + U.sum(rs, 'citas') + '</td><td class="num">' + U.q(U.sum(rs, 'ingresos')) + '</td><td></td><td class="num">' + U.q(U.sum(rs, 'monto')) + '</td></tr>'; }
      });
      box.querySelector('#mes').onchange = function (e) { st.mes = e.target.value; render(el); };
      box.querySelector('#exp').onclick = function () { U.csv('comisiones-' + st.mes + '.csv', rows, [{ label: 'Odontólogo', key: 'nombre' }, { label: 'Citas completadas', key: 'citas' }, { label: 'Ingresos', key: 'ingresos' }, { label: 'Comisión %', key: 'comision' }, { label: 'Monto', value: function (r) { return U.round2(r.monto); } }]); };
    } else {
      var eq = U.byId(S.get('equipo'));
      box.innerHTML = '<div class="alert mb">' + icon('info') + '<div>Contraseñas guardadas en texto plano solo porque es una demo sin servidor. Rol <b>Recepción</b>: agenda, pacientes, caja, inventario, mensajes. Rol <b>Odontólogo</b>: su agenda, pacientes (odontograma y notas) e inventario.</div></div><div class="card" id="tbl"></div>';
      UI.table(box.querySelector('#tbl'), {
        rows: S.get('usuarios'), sort: { key: 'usuario' }, onRow: formUsuario,
        columns: [
          { key: 'usuario', label: 'Usuario', render: function (r) { return '<b class="mono">' + esc(r.usuario) + '</b>' + (r.id === App.user.id ? ' <span class="badge primary">tú</span>' : ''); } },
          { key: 'nombre', label: 'Nombre' },
          { key: 'rol', label: 'Rol', render: function (r) { return '<span class="badge ' + (r.rol === 'admin' ? 'primary' : '') + '">' + esc(D.ROLES[r.rol]) + '</span>'; } },
          { key: 'equipoId', label: 'Vinculado a', render: function (r) { return esc((eq[r.equipoId] || {}).nombre || '—'); } },
          { key: 'activo', label: 'Estado', render: function (r) { return r.activo !== false ? '<span class="badge success">Activo</span>' : '<span class="badge">Inactivo</span>'; } }
        ]
      });
    }
  }

  window.Personal = { comisiones: comisiones };
  App.modulo({ id: 'personal', titulo: 'Personal y usuarios', icono: 'idCard', seccion: 'admin', roles: ['admin'], deps: ['equipo', 'usuarios'], render: render });
})();
