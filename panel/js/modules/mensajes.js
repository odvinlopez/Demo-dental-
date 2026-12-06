/* Mensajes del formulario de contacto de la web */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { filtro: 'todos', q: '', sel: null };

  function render(el, params) {
    if (params && params[0]) { st.sel = params[0]; history.replaceState(null, '', '#/mensajes'); }
    var todos = S.get('mensajes').sort(function (a, b) { return (a.creadoEn || '') < (b.creadoEn || '') ? 1 : -1; });
    var noLeidos = todos.filter(function (m) { return !m.leido; }).length;
    var lista = todos.filter(function (m) {
      if (st.filtro === 'noleidos' && m.leido) return false;
      if (st.filtro === 'leidos' && !m.leido) return false;
      return U.match(st.q, [m.nombre, m.email, m.telefono, m.mensaje]);
    });
    if (st.sel && !todos.some(function (m) { return m.id === st.sel; })) st.sel = null;
    var sel = st.sel ? todos.filter(function (m) { return m.id === st.sel; })[0] : null;
    if (sel && !sel.leido) { S.update('mensajes', sel.id, { leido: true }); sel.leido = true; noLeidos--; App.actualizarBadges(); }

    el.innerHTML = '<div class="page-head"><div><h1>Mensajes</h1><p>Formulario de contacto del sitio web · ' + noLeidos + ' sin leer</p></div>' +
      '<div class="row">' + (noLeidos ? '<button class="btn" id="todos-leidos">' + icon('check') + 'Marcar todo como leído</button>' : '') + '</div></div>' +
      '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Buscar en mensajes…') +
      '<div class="pill-tabs" id="filtro">' + [['todos', 'Todos (' + todos.length + ')'], ['noleidos', 'No leídos (' + noLeidos + ')'], ['leidos', 'Leídos']].map(function (f) { return '<button data-f="' + f[0] + '" class="' + (st.filtro === f[0] ? 'active' : '') + '">' + f[1] + '</button>'; }).join('') + '</div></div></div>' +
      '<div class="inbox" style="border-top:1px solid var(--border)"><div class="inbox-list">' +
      (lista.length ? lista.map(function (m) {
        return '<div class="inbox-item ' + (m.leido ? '' : 'unread ') + (sel && sel.id === m.id ? 'active' : '') + '" data-id="' + m.id + '">' + (m.leido ? '<span style="width:8px;flex:none"></span>' : '<span class="unread-dot"></span>') +
          '<div style="flex:1;min-width:0"><div class="row between" style="flex-wrap:nowrap"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(m.nombre || 'Sin nombre') + '</b><span class="small muted nowrap">' + esc(U.relativo(m.creadoEn)) + '</span></div>' +
          '<div class="prev">' + esc(m.mensaje) + '</div></div></div>';
      }).join('') : UI.empty('No hay mensajes.', 'mail')) + '</div><div class="inbox-detail" id="det"></div></div></div>';

    var det = el.querySelector('#det');
    if (!sel) det.innerHTML = UI.empty('Selecciona un mensaje para leerlo.', 'mail');
    else {
      var wa = String(sel.telefono || '').replace(/\D/g, '');
      var cfg = D.cfg();
      det.innerHTML = '<div class="row between"><div class="row">' + U.avatar(sel.nombre) + '<div><h2>' + esc(sel.nombre) + '</h2><div class="small muted">' + esc(sel.email || '') + (sel.telefono ? ' · ' + esc(sel.telefono) : '') + '</div></div></div>' +
        '<div class="small muted">' + esc(U.fechaHora(sel.creadoEn)) + '</div></div>' +
        (sel.asunto ? '<p style="margin-top:12px"><b>Asunto:</b> ' + esc(sel.asunto) + '</p>' : '') +
        '<div class="msg-bubble">' + esc(sel.mensaje) + '</div>' +
        '<div class="row">' +
        (sel.email ? '<a class="btn" href="mailto:' + esc(sel.email) + '?subject=' + encodeURIComponent('Re: su consulta en ' + cfg.nombre) + '">' + icon('mail') + 'Responder por correo</a>' : '') +
        (wa ? '<a class="btn" target="_blank" href="https://wa.me/' + (wa.length === 8 ? '502' + wa : wa) + '?text=' + encodeURIComponent('Hola ' + String(sel.nombre).split(' ')[0] + ', le escribimos de ' + cfg.nombre + ' en respuesta a su mensaje.') + '">' + icon('whatsapp') + 'WhatsApp</a>' : '') +
        '<button class="btn primary" id="agendar">' + icon('calendar') + 'Agendar cita</button>' +
        '<span class="spacer" style="flex:1"></span>' +
        '<button class="btn ghost" id="toggle">' + icon(sel.leido ? 'eyeOff' : 'eye') + (sel.leido ? 'Marcar no leído' : 'Marcar leído') + '</button>' +
        '<button class="btn danger" id="del">' + icon('trash') + 'Eliminar</button></div>';
      det.querySelector('#toggle').onclick = function () { S.update('mensajes', sel.id, { leido: !sel.leido }); if (sel.leido) st.sel = null; render(el); };
      det.querySelector('#del').onclick = function () { UI.confirm('¿Eliminar el mensaje de ' + sel.nombre + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('mensajes', sel.id); st.sel = null; UI.toast('Mensaje eliminado.', 'success'); render(el); } }); };
      det.querySelector('#agendar').onclick = function () {
        var pac = S.get('pacientes').filter(function (p) { return (sel.email && p.email === sel.email) || D.nombrePac(p).toLowerCase() === String(sel.nombre).toLowerCase(); })[0];
        Citas.form({ paciente: pac ? D.nombrePac(pac) : sel.nombre, pacienteId: pac ? pac.id : null, telefono: sel.telefono || (pac || {}).telefono, email: sel.email, fecha: U.addDays(U.hoy(), 1), notas: 'Desde mensaje web: ' + String(sel.mensaje).slice(0, 120) });
      };
    }
    el.querySelectorAll('.inbox-item').forEach(function (it) { it.onclick = function () { st.sel = it.getAttribute('data-id'); render(el); }; });
    el.querySelectorAll('#filtro [data-f]').forEach(function (b) { b.onclick = function () { st.filtro = b.getAttribute('data-f'); render(el); }; });
    var s = el.querySelector('[data-search]'); s.oninput = U.debounce(function () { st.q = s.value; render(el); var i = el.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    var tl = el.querySelector('#todos-leidos');
    if (tl) tl.onclick = function () { S.transaction(function (db) { db.mensajes.forEach(function (m) { m.leido = true; }); }, ['mensajes']); UI.toast('Todos los mensajes marcados como leídos.', 'success'); render(el); };
  }

  App.modulo({ id: 'mensajes', titulo: 'Mensajes', icono: 'mail', seccion: 'principal', roles: ['admin', 'recepcion'], deps: ['mensajes'], render: render });
})();
