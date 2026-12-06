/* Contenido web (CMS ligero): configuración pública, hero, equipo, testimonios y promociones */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { tab: 'general', filtroT: '' };

  function aviso() { UI.toast('Guardado. La web se actualiza al instante (incluso en otra pestaña abierta).', 'success'); }

  /* ---------- General ---------- */
  function tabGeneral(box) {
    var c = S.getConfig();
    var fields = [
      { name: 'nombre', label: 'Nombre de la clínica', required: true },
      { name: 'eslogan', label: 'Eslogan' },
      { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, size: 'third' },
      { name: 'whatsapp', label: 'WhatsApp (solo dígitos, con código de país)', required: true, size: 'third', validate: function (v) { return /^\d{8,15}$/.test(v) ? '' : 'Ejemplo: 50255443322'; } },
      { name: 'email', label: 'Correo público', type: 'email', size: 'third' },
      { name: 'direccion', label: 'Dirección', size: 'full' },
      { name: 'ciudad', label: 'Ciudad / país' },
      { name: 'mapaUrl', label: 'Enlace de Google Maps' },
      { name: 'horarioTexto', label: 'Horario resumido (una línea)', size: 'full', help: 'Se usa en el encabezado/pie de la web.' },
      { name: 'facebook', label: 'Facebook', size: 'third' }, { name: 'instagram', label: 'Instagram', size: 'third' }, { name: 'tiktok', label: 'TikTok', size: 'third' },
      { name: 'sobreNosotros', label: 'Texto «Sobre nosotros»', type: 'textarea', size: 'full', rows: 3 }
    ];
    var redes = c.redes || {};
    var vals = Object.assign({}, c, { facebook: redes.facebook, instagram: redes.instagram, tiktok: redes.tiktok });
    var horarios = (c.horarios || []).map(function (h) { return Object.assign({}, h); });
    box.innerHTML = '<div class="grid" style="grid-template-columns:1.4fr 1fr"><div class="card"><div class="card-head"><h3>Datos de contacto y textos</h3></div><div class="card-body" id="f">' + UI.form(fields, vals) + '</div></div>' +
      '<div class="stack"><div class="card"><div class="card-head"><h3>Horarios de atención</h3><button class="btn xs" id="h-add">' + icon('plus', 'sm') + 'Fila</button></div><div class="card-body" id="horarios"></div></div>' +
      '<div class="card"><div class="card-body"><button class="btn primary" id="save" style="width:100%;justify-content:center">' + icon('check') + 'Guardar cambios</button><p class="small muted" style="margin:10px 0 0">Los cambios se guardan en <span class="mono">clh_db_v1 → config</span> y la web los lee con ClinicaStore.</p></div></div></div></div>';
    function pintarH() {
      box.querySelector('#horarios').innerHTML = horarios.map(function (h, k) {
        return '<div class="row" style="margin-bottom:8px;flex-wrap:nowrap"><input data-k="' + k + '" data-f="dia" value="' + esc(h.dia) + '" placeholder="Días" style="flex:1"><input data-k="' + k + '" data-f="horas" value="' + esc(h.horas) + '" placeholder="8:00 – 18:00" style="flex:1"><button class="btn xs ghost" data-rm="' + k + '">' + icon('trash', 'sm') + '</button></div>';
      }).join('') || '<p class="muted">Sin horarios.</p>';
    }
    pintarH();
    box.querySelector('#horarios').oninput = function (e) { var k = e.target.getAttribute('data-k'); if (k !== null) horarios[+k][e.target.getAttribute('data-f')] = e.target.value; };
    box.querySelector('#horarios').onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { horarios.splice(+b.getAttribute('data-rm'), 1); pintarH(); } };
    box.querySelector('#h-add').onclick = function () { horarios.push({ dia: '', horas: '' }); pintarH(); };
    box.querySelector('#save').onclick = function () {
      var r = UI.readForm(box.querySelector('#f'), fields);
      if (!r.ok) return;
      var v = r.values;
      var redesN = { facebook: v.facebook, instagram: v.instagram, tiktok: v.tiktok };
      delete v.facebook; delete v.instagram; delete v.tiktok;
      v.redes = redesN;
      v.horarios = horarios.filter(function (h) { return h.dia || h.horas; });
      S.setConfig(v); aviso();
    };
  }

  /* ---------- Hero ---------- */
  function tabHero(box) {
    var c = S.getConfig(), hero = c.hero || {};
    var fields = [
      { name: 'titulo', label: 'Título principal', required: true, size: 'full' },
      { name: 'subtitulo', label: 'Subtítulo', type: 'textarea', size: 'full', rows: 3 },
      { name: 'ctaPrimario', label: 'Botón principal' }, { name: 'ctaSecundario', label: 'Botón secundario' },
      { name: 'badge', label: 'Etiqueta destacada', size: 'full' }
    ];
    box.innerHTML = '<div class="grid cols-2"><div class="card"><div class="card-head"><h3>Portada (hero)</h3></div><div class="card-body" id="f">' + UI.form(fields, hero) +
      '<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn primary" id="save">' + icon('check') + 'Guardar</button></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Vista previa</h3><a class="btn xs ghost" href="../index.html" target="_blank">Abrir web →</a></div><div class="card-body"><div id="prev" style="border-radius:14px;padding:28px;background:linear-gradient(135deg,var(--sidebar-bg),var(--primary-700));color:#fff"></div></div></div></div>';
    var f = box.querySelector('#f');
    function prev() {
      var g = function (n) { return esc(f.querySelector('[name=' + n + ']').value); };
      box.querySelector('#prev').innerHTML = (g('badge') ? '<span class="badge" style="background:rgba(255,255,255,.15);color:#fff;border-color:transparent">' + g('badge') + '</span>' : '') +
        '<h2 style="font-size:28px;margin:12px 0 8px;line-height:1.15">' + g('titulo') + '</h2><p style="color:#cfe3e7">' + g('subtitulo') + '</p>' +
        '<div class="row" style="margin-top:14px"><span class="btn accent">' + g('ctaPrimario') + '</span><span class="btn" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.4)">' + g('ctaSecundario') + '</span></div>' +
        '<p class="small" style="margin-top:18px;color:#9fc3ca">' + esc(c.nombre) + ' · ' + esc(c.eslogan || '') + '</p>';
    }
    f.oninput = prev; prev();
    box.querySelector('#save').onclick = function () { var r = UI.readForm(f, fields); if (!r.ok) return; S.setConfig({ hero: Object.assign({}, hero, r.values) }); aviso(); };
  }

  /* ---------- Equipo ---------- */
  function formEquipo(e) {
    var fields = [
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'especialidad', label: 'Especialidad / cargo', required: true },
      { name: 'tipo', label: 'Tipo', type: 'select', options: [{ value: 'odontologo', label: 'Odontólogo (agenda citas)' }, { value: 'higienista', label: 'Higienista' }, { value: 'asistente', label: 'Asistente dental' }] },
      { name: 'orden', label: 'Orden', type: 'number', min: 0, size: 'quarter' },
      { name: 'bio', label: 'Biografía (web)', type: 'textarea', size: 'full', rows: 3 },
      { name: 'foto', label: 'Foto (URL)', size: 'full', help: 'O sube una imagen pequeña (máx. 200 KB).' },
      { name: 'fotoFile', type: 'html', html: '<input type="file" accept="image/*" id="foto-file">' },
      { name: 'activo', type: 'checkbox', text: 'Mostrar en la web', default: true }
    ];
    UI.formModal({
      title: e ? 'Editar integrante' : 'Nuevo integrante del equipo', size: 'lg', fields: fields, values: e || { tipo: 'odontologo', activo: true, orden: S.get('equipo').length + 1 },
      onOpen: function (m) {
        m.el.querySelector('#foto-file').onchange = function (ev) {
          var f = ev.target.files[0]; if (!f) return;
          if (f.size > 200 * 1024) { UI.toast('La imagen supera 200 KB.', 'error'); return; }
          var r = new FileReader(); r.onload = function () { m.el.querySelector('[name=foto]').value = r.result; UI.toast('Imagen cargada.', 'success'); }; r.readAsDataURL(f);
        };
      },
      onDelete: e ? function (m) { UI.confirm('¿Quitar a ' + e.nombre + ' del equipo?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('equipo', e.id); m.close(); App.refresh(); } }); } : null,
      onSubmit: function (v) {
        if (e) S.update('equipo', e.id, v);
        else S.add('equipo', Object.assign(v, { color: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'][S.get('equipo').length % 6], comision: 0, horario: { lun: ['08:00', '17:00'], mar: ['08:00', '17:00'], mie: ['08:00', '17:00'], jue: ['08:00', '17:00'], vie: ['08:00', '17:00'], sab: null, dom: null } }));
        aviso(); App.refresh();
      }
    });
  }
  function tabEquipo(box) {
    var eq = S.get('equipo').sort(function (a, b) { return (a.orden || 99) - (b.orden || 99); });
    box.innerHTML = '<div class="row between mb"><p class="muted" style="margin:0">Integrantes que aparecen en la sección «Nuestro equipo» de la web. Horarios y comisiones se gestionan en <a href="#/personal">Personal</a>.</p><button class="btn primary sm" id="nuevo">' + icon('plus', 'sm') + 'Agregar</button></div>' +
      '<div class="grid cols-4">' + eq.map(function (e) {
        return '<div class="card svc-card"><div class="row" style="flex-wrap:nowrap">' + U.avatar(e.nombre, e.foto, 'lg') + '<div style="min-width:0"><b>' + esc(e.nombre) + '</b><div class="small muted">' + esc(e.especialidad) + '</div></div></div>' +
          '<p class="small muted" style="flex:1">' + esc((e.bio || '').slice(0, 130)) + ((e.bio || '').length > 130 ? '…' : '') + '</p>' +
          '<div class="row between"><label class="check small"><span class="switch"><input type="checkbox" data-web="' + e.id + '"' + (e.activo !== false ? ' checked' : '') + '><span></span></span>En la web</label><button class="btn xs" data-ed="' + e.id + '">' + icon('edit', 'sm') + 'Editar</button></div></div>';
      }).join('') + '</div>';
    box.querySelector('#nuevo').onclick = function () { formEquipo(null); };
    box.querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { formEquipo(S.getById('equipo', b.getAttribute('data-ed'))); }; });
    box.querySelectorAll('[data-web]').forEach(function (i) { i.onchange = function () { S.update('equipo', i.getAttribute('data-web'), { activo: i.checked }); UI.toast(i.checked ? 'Visible en la web.' : 'Oculto en la web.', 'success'); }; });
  }

  /* ---------- Testimonios ---------- */
  function formTestimonio(t) {
    var fields = [
      { name: 'nombre', label: 'Nombre (como se mostrará)', required: true },
      { name: 'servicio', label: 'Tratamiento', list: 'dl-sv', datalist: S.get('servicios').map(function (s) { return s.nombre; }) },
      { name: 'texto', label: 'Testimonio', type: 'textarea', required: true, size: 'full', validate: function (v) { return v.length < 10 ? 'Mínimo 10 caracteres.' : ''; } },
      { name: 'estrellas', label: 'Calificación', type: 'select', options: [5, 4, 3, 2, 1].map(function (n) { return { value: n, label: '★★★★★'.slice(0, n) + ' (' + n + ')' }; }), size: 'third' },
      { name: 'fecha', label: 'Fecha', type: 'date', size: 'third' },
      { name: 'publicado', type: 'checkbox', text: 'Publicado en la web' }
    ];
    UI.formModal({
      title: t ? 'Editar testimonio' : 'Nuevo testimonio', fields: fields, values: t || { estrellas: 5, fecha: U.hoy(), publicado: true },
      onDelete: t ? function (m) { UI.confirm('¿Eliminar el testimonio de ' + t.nombre + '?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('testimonios', t.id); m.close(); App.refresh(); } }); } : null,
      onSubmit: function (v) { v.estrellas = +v.estrellas; if (t) S.update('testimonios', t.id, v); else S.add('testimonios', v); aviso(); App.refresh(); }
    });
  }
  function tabTestimonios(box) {
    var ts = S.get('testimonios');
    var rows = ts.filter(function (t) { return st.filtroT === '' || (st.filtroT === 'pend' ? !t.publicado : t.publicado); });
    box.innerHTML = '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar"><div class="pill-tabs" id="ft"><button data-f="">Todos</button><button data-f="pend">Por aprobar (' + ts.filter(function (t) { return !t.publicado; }).length + ')</button><button data-f="pub">Publicados</button></div><span class="spacer"></span><button class="btn sm primary" id="nuevo">' + icon('plus', 'sm') + 'Nuevo</button></div></div><div id="tbl"></div></div>';
    box.querySelectorAll('#ft button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-f') === st.filtroT); b.onclick = function () { st.filtroT = b.getAttribute('data-f'); tabTestimonios(box); }; });
    UI.table(box.querySelector('#tbl'), {
      rows: rows, sort: { key: 'fecha', dir: 'desc' }, onRow: formTestimonio, empty: 'Sin testimonios.',
      columns: [
        { key: 'nombre', label: 'Paciente', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted">' + esc(r.servicio || '') + '</div>'; } },
        { key: 'texto', label: 'Testimonio', render: function (r) { return '<span class="small">“' + esc(r.texto) + '”</span>'; } },
        { key: 'estrellas', label: 'Calificación', render: function (r) { return '<span class="stars">' + '★★★★★'.slice(0, r.estrellas) + '<span style="color:var(--border-strong)">' + '★★★★★'.slice(r.estrellas) + '</span></span>'; } },
        { key: 'fecha', label: 'Fecha', render: function (r) { return U.fecha(r.fecha); } },
        { key: 'publicado', label: 'Publicado', render: function (r) { return (!r.publicado ? '<button class="btn xs primary" data-act="aprobar">Aprobar</button> ' : '') + UI.switchHtml('pub', r.publicado, 'Publicado'); } }
      ],
      onAction: function (a, r, elx) {
        var v = a === 'aprobar' ? true : elx.checked;
        S.update('testimonios', r.id, { publicado: v });
        UI.toast(v ? 'Testimonio publicado en la web.' : 'Testimonio retirado de la web.', 'success');
        if (a === 'aprobar') tabTestimonios(box);
      }
    });
    box.querySelector('#nuevo').onclick = function () { formTestimonio(null); };
  }

  /* ---------- Promociones ---------- */
  function formPromo(p) {
    var fields = [
      { name: 'titulo', label: 'Título', required: true, size: 'full' },
      { name: 'descripcion', label: 'Descripción', type: 'textarea', required: true, size: 'full', rows: 3 },
      { name: 'descuento', label: 'Descuento (%)', type: 'number', min: 0, max: 100, required: true, size: 'third' },
      { name: 'vigenteHasta', label: 'Vigente hasta', type: 'date', required: true, size: 'third' },
      { name: 'activa', type: 'checkbox', text: 'Activa (visible en la web)', default: true }
    ];
    UI.formModal({
      title: p ? 'Editar promoción' : 'Nueva promoción', fields: fields, values: p || { activa: true, descuento: 10, vigenteHasta: U.addDays(U.hoy(), 30) },
      onDelete: p ? function (m) { UI.confirm('¿Eliminar la promoción?', { danger: true, ok: 'Eliminar' }).then(function (ok) { if (ok) { S.remove('promociones', p.id); m.close(); App.refresh(); } }); } : null,
      onSubmit: function (v) { if (p) S.update('promociones', p.id, v); else S.add('promociones', v); aviso(); App.refresh(); }
    });
  }
  function tabPromos(box) {
    var hoy = U.hoy();
    box.innerHTML = '<div class="row between mb"><p class="muted" style="margin:0">Las promociones activas y vigentes se muestran en la web.</p><button class="btn primary sm" id="nuevo">' + icon('plus', 'sm') + 'Nueva promoción</button></div><div class="card" id="tbl"></div>';
    UI.table(box.querySelector('#tbl'), {
      rows: S.get('promociones'), sort: { key: 'vigenteHasta', dir: 'desc' }, onRow: formPromo, empty: 'Sin promociones.',
      columns: [
        { key: 'titulo', label: 'Promoción', render: function (r) { return '<b>' + esc(r.titulo) + '</b><div class="small muted">' + esc(r.descripcion) + '</div>'; } },
        { key: 'descuento', label: 'Descuento', num: true, render: function (r) { return '<span class="badge primary">' + r.descuento + '%</span>'; } },
        { key: 'vigenteHasta', label: 'Vigente hasta', render: function (r) { return U.fecha(r.vigenteHasta) + (r.vigenteHasta < hoy ? ' <span class="badge danger">Vencida</span>' : ''); } },
        { key: 'activa', label: 'Activa', render: function (r) { return UI.switchHtml('act', r.activa, 'Activa'); } }
      ],
      onAction: function (a, r, elx) { S.update('promociones', r.id, { activa: elx.checked }); UI.toast(elx.checked ? 'Promoción activada.' : 'Promoción desactivada.', 'success'); }
    });
    box.querySelector('#nuevo').onclick = function () { formPromo(null); };
  }

  function render(el) {
    var pend = S.get('testimonios').filter(function (t) { return !t.publicado; }).length;
    el.innerHTML = '<div class="page-head"><div><h1>Contenido del sitio web</h1><p>Todo lo que edites aquí se refleja en la web pública.</p></div><a class="btn" href="../index.html" target="_blank">' + icon('external') + 'Abrir sitio web</a></div>' +
      UI.tabs([{ id: 'general', label: 'Datos generales', icon: 'settings' }, { id: 'hero', label: 'Portada', icon: 'image' }, { id: 'equipo', label: 'Equipo', icon: 'users' },
        { id: 'testimonios', label: 'Testimonios', icon: 'star', count: pend || '', countCls: 'warning' }, { id: 'promociones', label: 'Promociones', icon: 'percent' }], st.tab) + '<div id="tab"></div>';
    UI.bindTabs(el, function (t) { st.tab = t; render(el); });
    ({ general: tabGeneral, hero: tabHero, equipo: tabEquipo, testimonios: tabTestimonios, promociones: tabPromos })[st.tab](el.querySelector('#tab'));
  }

  App.modulo({ id: 'contenido', titulo: 'Contenido web', icono: 'globe', seccion: 'web', roles: ['admin'], deps: ['config', 'equipo', 'testimonios', 'promociones'], render: render });
})();
