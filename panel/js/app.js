/* Shell del panel: sesión, roles, router por hash, menú, notificaciones y sincronización con la web */
(function (g) {
  'use strict';
  var S = g.ClinicaStore, esc = U.esc;
  var SESION = 'clh_panel_sesion';
  var App = { modulos: [], user: null, notifs: [] };
  var conocidos = { citas: {}, mensajes: {} };
  var vistaActual = null;

  var SECCIONES = [
    ['principal', 'Principal'], ['gestion', 'Gestión'], ['web', 'Sitio web'], ['admin', 'Administración']
  ];

  App.modulo = function (m) { App.modulos.push(m); };
  App.puede = function (id) {
    var m = App.modulos.filter(function (x) { return x.id === id; })[0];
    return !!(m && App.user && (!m.roles || m.roles.indexOf(App.user.rol) >= 0));
  };
  App.go = function (ruta) { if (location.hash === '#/' + ruta) App.render(); else location.hash = '#/' + ruta; };
  App.refresh = function () { App.render(true); };

  /* ---------- Sesión ---------- */
  function cargarSesion() {
    var id = null;
    try { id = localStorage.getItem(SESION); } catch (e) { /* */ }
    var u = id ? S.getById('usuarios', id) : null;
    App.user = u && u.activo !== false ? u : null;
  }
  function login(usuario, pass) {
    var u = S.get('usuarios').filter(function (x) { return x.usuario.toLowerCase() === String(usuario).trim().toLowerCase() && x.password === pass; })[0];
    if (!u) return 'Usuario o contraseña incorrectos.';
    if (u.activo === false) return 'El usuario está desactivado.';
    localStorage.setItem(SESION, u.id);
    App.user = u;
    return null;
  }
  App.logout = function () { localStorage.removeItem(SESION); App.user = null; location.hash = '#/login'; App.render(); };

  function renderLogin() {
    document.body.innerHTML = '<div class="login"><div class="login-art"><div class="brand" style="padding:0"><div class="brand-logo">' + icon('tooth') + '</div><div><b>Clínica Los Hermanos</b><span>Panel de control</span></div></div>' +
      '<div><h2>Toda la clínica, en un solo lugar.</h2><p style="margin-top:12px">Agenda, pacientes, inventario, caja y el contenido de tu sitio web, sincronizados en tiempo real.</p></div>' +
      '<div class="feats"><div>' + icon('calendar') + 'Agenda por sillón</div><div>' + icon('box') + 'Inventario con alertas</div><div>' + icon('wallet') + 'Caja y recibos</div><div>' + icon('globe') + 'Citas desde la web</div></div></div>' +
      '<div class="login-form"><div class="login-card"><h1>Iniciar sesión</h1><p class="muted">Accede al panel de administración.</p>' +
      '<form id="login-form" class="form-grid" style="margin-top:18px" novalidate>' +
      '<div class="field full" data-field="usuario"><label for="lu">Usuario</label><input id="lu" name="usuario" autocomplete="username" value="admin"></div>' +
      '<div class="field full" data-field="password"><label for="lp">Contraseña</label><input id="lp" name="password" type="password" autocomplete="current-password" value=""><span class="err"></span></div>' +
      '<div class="field full"><button class="btn primary" style="justify-content:center;height:42px" type="submit">' + icon('lock') + 'Entrar</button></div></form>' +
      '<div class="demo-creds"><b>Credenciales de demostración</b><table><tbody>' +
      '<tr><td><b>Cuenta demo</b></td><td class="mono">demo / demo</td><td class="right"><button class="btn xs" data-demo="demo" data-pass="demo">Usar</button></td></tr>' +
      '<tr><td>Administrador</td><td class="mono">admin / demo123</td><td class="right"><button class="btn xs" data-demo="admin">Usar</button></td></tr>' +
      '<tr><td>Recepción</td><td class="mono">recepcion / demo123</td><td class="right"><button class="btn xs" data-demo="recepcion">Usar</button></td></tr>' +
      '<tr><td>Odontólogo</td><td class="mono">odontologo / demo123</td><td class="right"><button class="btn xs" data-demo="odontologo">Usar</button></td></tr>' +
      '</tbody></table><div class="small muted" style="margin-top:6px">Demo sin servidor: los datos viven en este navegador (localStorage).</div></div>' +
      '<p class="small muted" style="margin-top:14px"><a href="../index.html">← Ir al sitio web</a></p></div></div></div>';
    var f = document.getElementById('login-form');
    f.onsubmit = function (e) {
      e.preventDefault();
      var err = login(f.usuario.value, f.password.value);
      var w = f.querySelector('[data-field=password]');
      if (err) { w.classList.add('invalid'); w.querySelector('.err').textContent = err; return; }
      location.hash = '#/dashboard';
      montarShell(); App.render();
    };
    document.querySelectorAll('[data-demo]').forEach(function (b) {
      b.onclick = function () { f.usuario.value = b.getAttribute('data-demo'); f.password.value = b.getAttribute('data-pass') || 'demo123'; f.requestSubmit ? f.requestSubmit() : f.onsubmit(new Event('submit')); };
    });
    document.getElementById('lp').focus();
  }

  /* ---------- Shell ---------- */
  function montarShell() {
    var u = App.user;
    document.body.innerHTML = '<div class="app"><aside class="sidebar" id="sidebar"><div class="brand"><div class="brand-logo">' + icon('tooth') + '</div><div><b>Clínica Los Hermanos</b><span>Panel de control</span></div></div>' +
      '<nav class="nav" id="nav"></nav><div class="sidebar-foot"><button class="btn sm" id="btn-reset">' + icon('refresh', 'sm') + 'Restablecer datos demo</button></div></aside>' +
      '<div class="backdrop" id="backdrop"></div>' +
      '<div class="main"><header class="topbar"><button class="icon-btn menu-btn" id="menu-btn" aria-label="Menú">' + icon('menu') + '</button>' +
      '<div class="global-search"><span>' + icon('search', 'sm') + '</span><input id="gsearch" type="search" placeholder="Buscar paciente, cita o producto…" autocomplete="off"><div class="search-results hidden" id="gresults"></div></div>' +
      '<div class="topbar-right"><a class="btn sm ghost" href="../index.html" target="_blank" title="Abrir sitio web">' + icon('external', 'sm') + '<span class="hide-sm">Ver web</span></a>' +
      '<div style="position:relative"><button class="icon-btn" id="bell" aria-label="Notificaciones">' + icon('bell') + '<span class="badge count hidden" id="bell-count"></span></button><div class="dropdown hidden" id="notif-dd"></div></div>' +
      '<div style="position:relative"><div class="user-chip" id="user-chip" tabindex="0">' + U.avatar(u.nombre, null, 'sm') + '<div class="who"><b>' + esc(u.nombre) + '</b><span>' + esc(D.ROLES[u.rol]) + '</span></div>' + icon('chevronDown', 'sm') + '</div>' +
      '<div class="dropdown hidden" id="user-dd" style="width:240px"><div class="dd-head"><div><b>' + esc(u.nombre) + '</b><div class="small muted">' + esc(D.ROLES[u.rol]) + ' · ' + esc(u.usuario) + '</div></div></div><div class="menu-list">' +
      '<a href="../index.html" target="_blank">' + icon('globe', 'sm') + 'Ver sitio web</a>' +
      '<button id="dd-reset">' + icon('refresh', 'sm') + 'Restablecer datos demo</button>' +
      '<button id="dd-logout">' + icon('logout', 'sm') + 'Cerrar sesión</button></div></div></div></div></header>' +
      '<main class="content" id="view"></main></div></div><div class="toasts" aria-live="polite"></div>';
    renderNav();
    var body = document.body;
    document.getElementById('menu-btn').onclick = function () { body.classList.toggle('nav-open'); };
    document.getElementById('backdrop').onclick = function () { body.classList.remove('nav-open'); };
    document.getElementById('btn-reset').onclick = App.resetDemo;
    document.getElementById('dd-reset').onclick = App.resetDemo;
    document.getElementById('dd-logout').onclick = App.logout;
    var chip = document.getElementById('user-chip'), udd = document.getElementById('user-dd');
    chip.onclick = function (e) { e.stopPropagation(); udd.classList.toggle('hidden'); document.getElementById('notif-dd').classList.add('hidden'); };
    document.getElementById('bell').onclick = function (e) { e.stopPropagation(); udd.classList.add('hidden'); toggleNotifs(); };
    document.addEventListener('click', function (e) {
      if (!e.target.closest('#user-dd')) udd.classList.add('hidden');
      if (!e.target.closest('#notif-dd')) { var n = document.getElementById('notif-dd'); if (n) n.classList.add('hidden'); }
      if (!e.target.closest('.global-search')) { var r = document.getElementById('gresults'); if (r) r.classList.add('hidden'); }
    });
    montarBusqueda();
    actualizarBadges();
  }

  function renderNav() {
    var nav = document.getElementById('nav'); if (!nav) return;
    var h = '';
    SECCIONES.forEach(function (s) {
      var mods = App.modulos.filter(function (m) { return m.seccion === s[0] && App.puede(m.id); });
      if (!mods.length) return;
      h += '<div class="nav-section">' + s[1] + '</div>';
      mods.forEach(function (m) { h += '<a href="#/' + m.id + '" data-nav="' + m.id + '">' + icon(m.icono) + '<span>' + esc(m.titulo) + '</span><span class="badge count hidden" data-badge="' + m.id + '"></span></a>'; });
    });
    nav.innerHTML = h;
    nav.onclick = function (e) { if (e.target.closest('a')) document.body.classList.remove('nav-open'); };
  }

  function actualizarBadges() {
    if (!App.user) return;
    var citasWeb = S.get('citas').filter(function (c) { return c.origen === 'web' && (c.estado || 'pendiente') === 'pendiente'; }).length;
    var msgs = S.get('mensajes').filter(function (m) { return !m.leido; }).length;
    var stock = S.get('productos').filter(function (p) { return p.activo !== false && +p.stock <= +p.stockMin; }).length;
    var vals = { citas: citasWeb, mensajes: msgs, inventario: stock };
    document.querySelectorAll('[data-badge]').forEach(function (b) {
      var v = vals[b.getAttribute('data-badge')];
      b.textContent = v || ''; b.classList.toggle('hidden', !v);
      if (b.getAttribute('data-badge') === 'inventario') b.style.background = 'var(--warning)';
      b.title = { citas: 'Solicitudes web pendientes', mensajes: 'Mensajes no leídos', inventario: 'Productos bajo mínimo' }[b.getAttribute('data-badge')] || '';
    });
    var nb = App.notifs.filter(function (n) { return !n.leida; }).length;
    var bc = document.getElementById('bell-count');
    if (bc) { bc.textContent = nb; bc.classList.toggle('hidden', !nb); }
    document.title = (nb ? '(' + nb + ') ' : '') + 'Panel · Clínica Los Hermanos';
  }
  App.actualizarBadges = actualizarBadges;

  /* ---------- Notificaciones ---------- */
  function toggleNotifs() {
    var dd = document.getElementById('notif-dd');
    if (!dd.classList.contains('hidden')) { dd.classList.add('hidden'); return; }
    var pend = S.get('citas').filter(function (c) { return c.origen === 'web' && (c.estado || 'pendiente') === 'pendiente'; }).length;
    var msgs = S.get('mensajes').filter(function (m) { return !m.leido; }).length;
    var h = '<div class="dd-head"><b>Notificaciones</b>' + (App.notifs.length ? '<button class="btn xs ghost" id="nt-clear">Marcar leídas</button>' : '') + '</div><div class="dd-body">';
    if (!App.notifs.length) h += '<div class="empty" style="padding:20px">' + icon('bell') + '<div>Sin novedades en esta sesión.</div></div>';
    App.notifs.slice().reverse().forEach(function (n) {
      h += '<div class="notif ' + (n.leida ? '' : 'unread') + '" data-ruta="' + esc(n.ruta) + '"><span class="kpi-icon" style="width:32px;height:32px;border-radius:8px;display:grid;place-items:center;background:var(--violet-50);color:var(--violet)">' + icon(n.tipo === 'mensaje' ? 'mail' : 'calendar', 'sm') + '</span>' +
        '<div style="flex:1"><b>' + esc(n.titulo) + '</b><div class="small">' + esc(n.texto) + '</div><div class="small muted">' + U.relativo(n.fecha) + '</div></div></div>';
    });
    h += '</div><div class="dd-head" style="border-top:1px solid var(--border);border-bottom:0"><a href="#/citas" data-close-dd>' + pend + ' solicitudes web pendientes</a><a href="#/mensajes" data-close-dd>' + msgs + ' mensajes sin leer</a></div>';
    dd.innerHTML = h;
    dd.classList.remove('hidden');
    dd.querySelectorAll('.notif').forEach(function (el) { el.onclick = function () { location.hash = el.getAttribute('data-ruta'); dd.classList.add('hidden'); }; });
    dd.querySelectorAll('[data-close-dd]').forEach(function (a) { a.onclick = function () { dd.classList.add('hidden'); }; });
    var c = dd.querySelector('#nt-clear');
    if (c) c.onclick = function (e) { e.stopPropagation(); App.notifs.forEach(function (n) { n.leida = true; }); actualizarBadges(); dd.classList.add('hidden'); };
  }
  function notificar(n) {
    n.fecha = new Date().toISOString(); n.leida = false;
    App.notifs.push(n);
    UI.toast(n.texto, 'web', { title: n.titulo, action: { label: 'Ver', fn: function () { n.leida = true; location.hash = n.ruta; actualizarBadges(); } } });
    // pequeño aviso sonoro (si el navegador lo permite)
    try {
      var ctx = new (g.AudioContext || g.webkitAudioContext)();
      var o = ctx.createOscillator(), ga = ctx.createGain();
      o.frequency.value = 880; ga.gain.value = 0.04; o.connect(ga); ga.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.12);
    } catch (e) { /* sin audio */ }
  }
  function registrarConocidos() {
    conocidos.citas = {}; conocidos.mensajes = {};
    S.get('citas').forEach(function (c) { conocidos.citas[c.id] = 1; });
    S.get('mensajes').forEach(function (m) { conocidos.mensajes[m.id] = 1; });
  }
  function detectarNuevos(origen) {
    var nuevos = [];
    S.get('citas').forEach(function (c) {
      if (conocidos.citas[c.id]) return;
      conocidos.citas[c.id] = 1;
      if (origen === 'remoto') nuevos.push(c);
    });
    nuevos.forEach(function (c) {
      var sv = S.getById('servicios', c.servicioId);
      notificar({ tipo: 'cita', titulo: c.origen === 'web' ? 'Nueva cita desde la web' : 'Nueva cita', texto: (c.paciente || 'Paciente') + ' · ' + (sv ? sv.nombre + ' · ' : '') + U.fecha(c.fecha, 'dia') + ' ' + (U.normHora(c.hora) || ''), ruta: '#/citas/' + c.id });
    });
    S.get('mensajes').forEach(function (m) {
      if (conocidos.mensajes[m.id]) return;
      conocidos.mensajes[m.id] = 1;
      if (origen === 'remoto') notificar({ tipo: 'mensaje', titulo: 'Nuevo mensaje de contacto', texto: (m.nombre || 'Visitante') + ': ' + String(m.mensaje || '').slice(0, 80), ruta: '#/mensajes/' + m.id });
    });
  }

  /* ---------- Búsqueda global ---------- */
  function montarBusqueda() {
    var inp = document.getElementById('gsearch'), box = document.getElementById('gresults');
    var sel = -1;
    inp.addEventListener('input', U.debounce(function () {
      var q = inp.value.trim();
      if (q.length < 2) { box.classList.add('hidden'); return; }
      var res = [];
      if (App.puede('pacientes')) S.get('pacientes').forEach(function (p) {
        if (U.match(q, [p.nombre, p.apellido, p.telefono, p.dpi, p.email])) res.push({ ic: 'user', t: D.nombrePac(p), s: 'Paciente · ' + (p.telefono || ''), r: '#/pacientes/' + p.id });
      });
      D.citas().forEach(function (c) {
        if (U.match(q, [c.paciente, c.telefono])) res.push({ ic: 'calendar', t: c.paciente, s: 'Cita · ' + U.fecha(c.fecha) + ' ' + c.hora + ' · ' + D.estadoLabel(c.estado), r: '#/citas/' + c.id });
      });
      if (App.puede('inventario')) S.get('productos').forEach(function (p) {
        if (U.match(q, [p.nombre, p.codigo, p.categoria])) res.push({ ic: 'box', t: p.nombre, s: 'Producto · ' + p.codigo + ' · stock ' + U.n(p.stock), r: '#/inventario/' + p.id });
      });
      res = res.slice(0, 12); sel = -1;
      box.innerHTML = res.length ? res.map(function (r) { return '<a href="' + r.r + '">' + icon(r.ic, 'sm') + '<div><div>' + esc(r.t) + '</div><div class="small muted">' + esc(r.s) + '</div></div></a>'; }).join('') : '<div class="empty" style="padding:14px">Sin resultados</div>';
      box.classList.remove('hidden');
    }, 150));
    inp.addEventListener('keydown', function (e) {
      var links = box.querySelectorAll('a'); if (!links.length) return;
      if (e.key === 'ArrowDown') { sel = Math.min(links.length - 1, sel + 1); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); e.preventDefault(); }
      else if (e.key === 'Enter') { (links[sel] || links[0]).click(); box.classList.add('hidden'); inp.value = ''; return; }
      else if (e.key === 'Escape') { box.classList.add('hidden'); return; }
      links.forEach(function (l, i) { l.classList.toggle('sel', i === sel); });
    });
    box.addEventListener('click', function (e) { if (e.target.closest('a')) { box.classList.add('hidden'); inp.value = ''; } });
  }

  /* ---------- Router ---------- */
  App.render = function (mantenerScroll) {
    cargarSesion();
    var partes = location.hash.replace(/^#\/?/, '').split('/');
    var ruta = partes[0] || 'dashboard';
    if (!App.user) { if (ruta !== 'login') history.replaceState(null, '', '#/login'); renderLogin(); vistaActual = null; return; }
    if (ruta === 'login') { history.replaceState(null, '', '#/dashboard'); ruta = 'dashboard'; }
    if (!document.getElementById('view')) montarShell();
    var view = document.getElementById('view');
    var mod = App.modulos.filter(function (m) { return m.id === ruta; })[0];
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-nav') === ruta); });
    var y = window.scrollY;
    if (!mod) { view.innerHTML = '<div class="access-denied">' + icon('alert', 'lg') + '<h2>Página no encontrada</h2><p class="muted">La ruta «' + esc(ruta) + '» no existe.</p><a class="btn primary" href="#/dashboard">Ir al inicio</a></div>'; vistaActual = null; return; }
    if (!App.puede(ruta)) { view.innerHTML = '<div class="access-denied">' + icon('lock', 'lg') + '<h2>Sin permiso</h2><p class="muted">Tu rol (' + esc(D.ROLES[App.user.rol]) + ') no tiene acceso a «' + esc(mod.titulo) + '».</p><a class="btn primary" href="#/dashboard">Ir al inicio</a></div>'; vistaActual = null; return; }
    vistaActual = mod;
    try { mod.render(view, partes.slice(1)); }
    catch (err) { console.error(err); view.innerHTML = '<div class="alert danger">' + icon('alert') + '<div>Error al mostrar el módulo: ' + esc(err.message) + '</div></div>'; }
    if (mantenerScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    actualizarBadges();
  };

  App.resetDemo = function () {
    UI.confirm('Se borrarán todos los cambios y se cargarán de nuevo los datos de ejemplo (también para la web). ¿Continuar?', { title: 'Restablecer datos demo', ok: 'Restablecer', danger: true }).then(function (ok) {
      if (!ok) return;
      var uid = App.user && App.user.id;
      S.reset();
      registrarConocidos();
      App.notifs = [];
      if (uid && !S.getById('usuarios', uid)) localStorage.removeItem(SESION);
      UI.toast('Datos de demostración restablecidos.', 'success');
      App.render();
    });
  };

  /* ---------- Sincronización ---------- */
  function onCambio(ev) {
    var cols = ev.colecciones || [];
    if (cols.indexOf('citas') >= 0 || cols.indexOf('mensajes') >= 0) detectarNuevos(ev.origen);
    if (!App.user) return;
    if (ev.origen === 'remoto') {
      if (cols.indexOf('usuarios') >= 0) { cargarSesion(); if (!App.user) { App.render(); return; } }
      var deps = vistaActual && vistaActual.deps;
      var afecta = !deps || deps.some(function (d) { return cols.indexOf(d) >= 0; });
      var activo = document.activeElement;
      var escribiendo = activo && /INPUT|TEXTAREA|SELECT/.test(activo.tagName) && document.getElementById('view') && document.getElementById('view').contains(activo);
      if (afecta && !escribiendo) App.render(true);
    }
    actualizarBadges();
  }

  App.start = function () {
    registrarConocidos();
    S.subscribe(onCambio);
    window.addEventListener('hashchange', function () { App.render(); });
    App.render();
  };

  g.App = App;
})(window);
