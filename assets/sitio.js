/* Clínica Los Hermanos — comportamiento del sitio.
   1) Interacciones y animaciones (menú, aparición desenfocado → nítido, comparador antes/después).
   2) Conexión con el panel (window.ClinicaStore): textos, horarios, servicios, equipo, testimonios,
      promociones; cita en línea y mensajes de contacto que llegan al panel al instante. */
(function () {
  var d = document; d.documentElement.classList.add('js');
  var S = window.ClinicaStore || null;
  var FL = '<svg class="fl" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pick = function (o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); };
  var pad = function (n) { return ('0' + n).slice(-2); };
  var ymd = function (x) { return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };

  /* ---------------- menú móvil ---------------- */
  var nav = d.getElementById('nav'), menu = d.getElementById('menu');
  if (menu) {
    var cerrarMenu = function () { nav.classList.remove('abre'); menu.setAttribute('aria-expanded', 'false'); };
    menu.addEventListener('click', function () { var a = nav.classList.toggle('abre'); menu.setAttribute('aria-expanded', a); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) cerrarMenu(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarMenu(); });
  }

  /* ---------------- aparición: de desenfocado a nítido ---------------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('v'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' }) : null;
  function observar(raiz) {
    $$('.ap:not([data-obs])', raiz).forEach(function (el, i) {
      el.setAttribute('data-obs', '');
      el.style.transitionDelay = (i % 4 * 80) + 'ms';
      if (io) io.observe(el); else el.classList.add('v');
    });
  }
  observar();

  /* ---------------- comparador antes / después ---------------- */
  var comp = d.getElementById('comp');
  if (comp) {
    var inp = d.getElementById('comp-in'), ia = d.getElementById('comp-a'), id = d.getElementById('comp-d'), chips = d.getElementById('chips'), num = d.getElementById('comp-n');
    var base = ia.getAttribute('src').replace(/antes-\d+\.svg$/, '');
    inp.addEventListener('input', function () { comp.style.setProperty('--pos', inp.value + '%'); });
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      var n = b.dataset.caso, nn = pad(n);
      chips.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); });
      ia.src = base + 'antes-' + n + '.svg'; id.src = base + 'despues-' + n + '.svg';
      ia.alt = 'Caso ' + nn + ', antes del tratamiento'; id.alt = 'Caso ' + nn + ', después del tratamiento';
      num.textContent = nn; inp.value = 50; comp.style.setProperty('--pos', '50%');
    });
  }

  /* ---------------- notita ---------------- */
  var notita = d.getElementById('notita'), tNotita;
  function avisar(t) { if (!notita) return; notita.textContent = t; notita.classList.add('v'); clearTimeout(tNotita); tNotita = setTimeout(function () { notita.classList.remove('v'); }, 3200); }

  /* ======================================================================
     Datos del panel
     ====================================================================== */
  var cfg = {};
  function waHref(msg) { return 'https://wa.me/' + (cfg.whatsapp || '50255443322') + '?text=' + encodeURIComponent(msg); }

  // "tu sonrisa en manos de familia." → tres líneas, la última en degradado
  function tituloHero(t) {
    t = String(t || '').trim().toLowerCase();
    if (!t) return null;
    var l = t.indexOf('|') > -1 ? t.split('|').map(function (x) { return x.trim(); }) : null;
    if (!l) {
      var w = t.split(/\s+/), n = w.length;
      if (n < 3) l = [w.join(' ')];
      else { var a = Math.round(n / 3), b = Math.round(2 * n / 3); l = [w.slice(0, a).join(' '), w.slice(a, b).join(' '), w.slice(b).join(' ')]; }
    }
    if (l.length === 1) return '<em>' + esc(l[0]) + '</em>';
    return l.map(function (x, i) { return i === l.length - 1 ? '<em>' + esc(x) + '</em>' : (i === 1 ? '<span>' + esc(x) + '</span>' : esc(x)); }).join('<br>');
  }

  function horariosHtml() {
    var h = cfg.horarios || [];
    return h.map(function (x) { return esc(x.dia) + ': ' + esc(x.horas); }).join('<br>');
  }
  function abiertoHoy() {
    var h = cfg.horarios || [], dia = new Date().getDay();
    var k = dia === 0 ? 'domingo' : dia === 6 ? 's' + 'ábado' : 'lunes';
    var e = h.filter(function (x) { var t = (x.dia || '').toLowerCase(); return t.indexOf(k) > -1 || (k === 'lunes' && t.indexOf('viernes') > -1); })[0];
    return !(e && /cerrad/i.test(e.horas));
  }

  function pintarConfig() {
    cfg = S.getConfig() || {};
    $$('[data-c]').forEach(function (el) { var v = pick(cfg, el.dataset.c); if (v) el.textContent = /^hero\.(badge|cta)/.test(el.dataset.c) ? String(v).toLowerCase() : v; });
    $$('[data-c-href]').forEach(function (el) { var v = pick(cfg, el.dataset.cHref); if (v) el.href = v; });
    if (cfg.telefono) $$('[data-c-tel]').forEach(function (el) { el.href = 'tel:' + cfg.telefono.replace(/\s/g, ''); });
    if (cfg.email) $$('[data-c-mail]').forEach(function (el) { el.href = 'mailto:' + cfg.email; });
    $$('a[data-msg]').forEach(function (el) { el.href = waHref(el.dataset.msg); });
    if (cfg.horarios && cfg.horarios.length) {
      $$('[data-horarios]').forEach(function (el) { el.innerHTML = horariosHtml(); });
      $$('.ubi__t h3').forEach(function (el) { if (/hoy/.test(el.textContent)) el.innerHTML = (abiertoHoy() ? 'abierto' : 'cerrado') + '<br>hoy'; });
    }
    var ht = d.getElementById('hero-t'), tt = cfg.hero && tituloHero(cfg.hero.titulo);
    if (ht && tt) ht.innerHTML = tt;
    var mapa = d.getElementById('mapa');
    if (mapa && cfg.direccion) {
      var src = 'https://maps.google.com/maps?q=' + encodeURIComponent(cfg.direccion + ', ' + (cfg.ciudad || '')) + '&z=15&output=embed';
      if (mapa.getAttribute('src') !== src) mapa.setAttribute('src', src);
    }
  }

  var servicios = [];
  function precio(s) { return s.precioDesde ? 'desde ' + (cfg.simboloMoneda || 'Q') + Number(s.precioDesde).toLocaleString('es-GT') : ''; }
  function pintarServicios() {
    servicios = (S.get('servicios') || []).filter(function (s) { return s.activo !== false; }).sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); });
    $$('[data-area]').forEach(function (ul) {
      var ic = ul.dataset.area.split(','), lista = servicios.filter(function (s) { return ic.indexOf(s.icono) > -1; });
      if (!lista.length) return;
      var msg = function (s) { return 'Hola, quisiera más información sobre ' + s.nombre + '.'; };
      if (ul.tagName === 'UL') {
        ul.innerHTML = lista.map(function (s) {
          return '<li><a class="wa" data-msg="' + esc(msg(s)) + '" href="' + esc(waHref(msg(s))) + '" target="_blank" rel="noopener"><span><b>' + esc(s.nombre.toLowerCase()) + '</b><small>' + esc(s.descripcion) + '</small></span><em>' + precio(s) + '</em><i>' + FL + '</i></a></li>';
        }).join('');
      } else {
        ul.innerHTML = lista.map(function (s) {
          return '<a class="wa" data-msg="' + esc(msg(s)) + '" href="' + esc(waHref(msg(s))) + '" target="_blank" rel="noopener">' + esc(s.nombre.toLowerCase()) + ' <em>' + precio(s) + '</em> <i>' + FL + '</i></a>';
        }).join('');
      }
    });
    var sel = d.getElementById('cita-serv');
    if (sel) {
      var v = sel.value;
      sel.innerHTML = '<option value="">elige un tratamiento</option>' + servicios.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.nombre) + (s.precioDesde ? ' · ' + precio(s) : '') + '</option>'; }).join('');
      sel.value = v;
    }
  }

  function pintarEquipo() {
    var ul = d.getElementById('equipo'); if (!ul) return;
    var eq = (S.get('equipo') || []).filter(function (e) { return e.activo !== false && (!e.tipo || e.tipo === 'odontologo'); }).sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); });
    if (eq.length) ul.innerHTML = eq.map(function (e) { return '<li>' + esc(e.nombre) + (e.especialidad ? '<small style="display:block;font-size:14px;font-weight:300;letter-spacing:0;color:var(--gris);margin-top:2px">' + esc(e.especialidad.toLowerCase()) + '</small>' : '') + '</li>'; }).join('');
  }

  var ESTRELLA = '<svg viewBox="0 0 16 16"><path d="M8 1.5l1.9 4.1 4.4.5-3.3 3 .9 4.4L8 11.3l-3.9 2.2.9-4.4-3.3-3 4.4-.5Z" fill="currentColor"/></svg>';
  function pintarTestimonios() {
    var c = d.getElementById('testis'); if (!c) return;
    var t = (S.get('testimonios') || []).filter(function (x) { return x.publicado; }).slice(0, 6);
    var sec = c.closest('section'); sec.hidden = !t.length;
    c.innerHTML = t.map(function (x) {
      var e = ''; for (var i = 1; i <= 5; i++) e += '<span class="' + (i <= (x.estrellas || 5) ? '' : 'off') + '">' + ESTRELLA + '</span>';
      return '<article class="testi vidrio ap"><span class="trat__luz" aria-hidden="true"></span><div class="testi__e" aria-label="' + (x.estrellas || 5) + ' de 5 estrellas">' + e + '</div><p>“' + esc(x.texto) + '”</p><footer><span><b>' + esc(x.nombre) + '</b>' + (x.servicio ? '<small>' + esc(x.servicio.toLowerCase()) + '</small>' : '') + '</span></footer></article>';
    }).join('');
    observar(c);
  }

  function pintarPromo() {
    var b = d.getElementById('promo'); if (!b) return;
    var hoy = ymd(new Date());
    var p = (S.get('promociones') || []).filter(function (x) { return x.activa && (!x.vigenteHasta || x.vigenteHasta >= hoy); })[0];
    if (!p) { b.hidden = true; return; }
    b.hidden = false;
    b.title = p.descripcion || '';
    b.innerHTML = (p.descuento ? '<b>-' + esc(p.descuento) + '%</b>' : '') + esc(String(p.titulo).toLowerCase()) + ' ' + FL;
  }

  function pintarTodo() {
    if (!S) return;
    try { pintarConfig(); pintarServicios(); pintarEquipo(); pintarTestimonios(); pintarPromo(); horas(); }
    catch (e) { console.error('[web] no se pudieron cargar los datos del panel', e); }
  }

  /* ======================================================================
     Cita en línea
     ====================================================================== */
  var modal = d.getElementById('modal'), form = d.getElementById('cita-form'), ultimoFoco;
  var fFecha = form && form.elements.fecha, fHora = d.getElementById('cita-hora');

  function horas() {
    if (!fHora) return;
    var p = cfg.panel || {}, ap = (p.horaApertura || '08:00').split(':'), ci = (p.horaCierre || '18:00').split(':'), paso = p.intervaloMin || 30;
    var v = fHora.value, f = fFecha.value, dia = f ? new Date(f + 'T12:00').getDay() : null;
    var ini = +ap[0] * 60 + +ap[1], fin = dia === 6 ? 13 * 60 : +ci[0] * 60 + +ci[1];
    if (dia === 0) { fHora.innerHTML = '<option value="">domingo cerrado: elige otro día</option>'; return; }
    var cupo = (p.sillones || [1, 2, 3]).length;
    var ocup = {};
    if (S && f) (S.get('citas') || []).forEach(function (c) { if (c.fecha === f && c.estado !== 'cancelada') ocup[c.hora] = (ocup[c.hora] || 0) + 1; });
    var ahora = new Date(), esHoy = f === ymd(ahora), min = ahora.getHours() * 60 + ahora.getMinutes();
    var o = '<option value="">elige una hora</option>';
    for (var m = ini; m < fin; m += paso) {
      var h = pad(Math.floor(m / 60)) + ':' + pad(m % 60), lleno = (ocup[h] || 0) >= cupo || (esHoy && m <= min + 30);
      o += '<option value="' + h + '"' + (lleno ? ' disabled' : '') + '>' + h + (lleno ? ' · no disponible' : '') + '</option>';
    }
    fHora.innerHTML = o; fHora.value = v;
    if (fHora.selectedOptions[0] && fHora.selectedOptions[0].disabled) fHora.value = '';
  }

  function abrir(servicioId) {
    if (!modal) return;
    ultimoFoco = d.activeElement;
    d.getElementById('cita-paso').hidden = false; d.getElementById('cita-ok').classList.remove('v');
    var hoy = new Date(); fFecha.min = ymd(hoy);
    if (!fFecha.value) { var m = new Date(hoy); m.setDate(m.getDate() + (m.getDay() === 6 ? 2 : 1)); fFecha.value = ymd(m); }
    if (servicioId) d.getElementById('cita-serv').value = servicioId;
    horas();
    modal.classList.add('abre'); modal.setAttribute('aria-hidden', 'false');
    d.body.style.overflow = 'hidden';
    setTimeout(function () { form.elements.paciente.focus(); }, 80);
  }
  function cerrar() {
    if (!modal || !modal.classList.contains('abre')) return;
    modal.classList.remove('abre'); modal.setAttribute('aria-hidden', 'true'); d.body.style.overflow = '';
    if (ultimoFoco) ultimoFoco.focus();
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest('[data-cita]'); if (a) { e.preventDefault(); abrir(); return; }
    if (e.target.closest('[data-cerrar]')) cerrar();
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
  if (fFecha) fFecha.addEventListener('change', horas);

  function validar(f) {
    var ok = true;
    $$('[required]', f).forEach(function (el) {
      var bad = !String(el.value).trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
      el.closest('.campo').classList.toggle('err', bad); if (bad && ok) { el.focus(); ok = false; }
    });
    var em = f.elements.email; if (em && em.value && !/^\S+@\S+\.\S+$/.test(em.value)) { em.closest('.campo').classList.add('err'); ok = false; }
    return ok;
  }
  $$('.form').forEach(function (f) { f.addEventListener('input', function (e) { var c = e.target.closest('.campo'); if (c) c.classList.remove('err'); }); });

  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validar(form)) return;
    var el = form.elements, sv = servicios.filter(function (s) { return s.id === el.servicioId.value; })[0];
    var cita = {
      paciente: el.paciente.value.trim(), telefono: el.telefono.value.trim(), email: el.email.value.trim(),
      servicioId: el.servicioId.value, fecha: el.fecha.value, hora: el.hora.value, mensaje: el.mensaje.value.trim(),
      duracionMin: sv ? sv.duracionMin : 30, estado: 'pendiente', origen: 'web', creadoEn: new Date().toISOString()
    };
    if (S) S.add('citas', cita);
    var nombre = cita.paciente.split(' ')[0].toLowerCase();
    var fl = new Date(cita.fecha + 'T12:00').toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' });
    d.getElementById('ok-n').textContent = nombre;
    d.getElementById('ok-t').textContent = 'Recibimos tu solicitud para ' + (sv ? sv.nombre.toLowerCase() : 'tu cita') + ' el ' + fl + ' a las ' + cita.hora + '. Te escribiremos para confirmarla.';
    var msg = 'Hola, soy ' + cita.paciente + '. Acabo de solicitar una cita en línea: ' + (sv ? sv.nombre : '') + ', ' + fl + ' a las ' + cita.hora + '.';
    var okwa = d.getElementById('ok-wa'); okwa.dataset.msg = msg; okwa.href = waHref(msg);
    d.getElementById('cita-paso').hidden = true; d.getElementById('cita-ok').classList.add('v');
    form.reset();
  });

  /* ---------------- mensaje de contacto ---------------- */
  var fm = d.getElementById('msg-form');
  if (fm) fm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validar(fm)) return;
    var el = fm.elements;
    if (S) S.add('mensajes', { nombre: el.nombre.value.trim(), email: el.email.value.trim(), telefono: el.telefono.value.trim(), mensaje: el.mensaje.value.trim(), leido: false, creadoEn: new Date().toISOString() });
    fm.reset(); avisar('¡Gracias! Recibimos tu mensaje.');
  });

  /* ---------------- arranque y cambios en vivo desde el panel ---------------- */
  pintarTodo();
  if (S && S.subscribe) S.subscribe(function (ev) {
    if (ev && ev.origen === 'local') return; // lo hicimos nosotros mismos
    pintarTodo();
  });
})();
