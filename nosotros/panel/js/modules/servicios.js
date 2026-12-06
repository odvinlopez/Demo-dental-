/* Servicios y precios (se muestran en la web: activo / destacado) */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;
  var st = { q: '', tabla: {} };
  function editable() { return App.user.rol === 'admin'; }

  function form(s) {
    var fields = [
      { name: 'nombre', label: 'Nombre del servicio', required: true },
      { name: 'slug', label: 'Slug (URL)', help: 'Se genera automáticamente si lo dejas vacío.', validate: function (v, all) { var sl = v || U.slug(all.nombre); return S.get('servicios').some(function (x) { return x.slug === sl && (!s || x.id !== s.id); }) ? 'Ya existe un servicio con ese slug.' : ''; } },
      { name: 'descripcion', label: 'Descripción (se muestra en la web)', type: 'textarea', size: 'full', required: true, rows: 3 },
      { name: 'precioDesde', label: 'Precio desde (Q)', type: 'money', required: true, min: 0, size: 'third' },
      { name: 'duracionMin', label: 'Duración (min)', type: 'number', required: true, min: 10, max: 480, step: 5, size: 'third' },
      { name: 'orden', label: 'Orden en la web', type: 'number', min: 0, size: 'third' },
      { name: 'imagen', label: 'Imagen (URL o ruta)', size: 'full', placeholder: 'img/servicios/limpieza.jpg', help: 'Opcional. La web usará su imagen por defecto si está vacío.' },
      { name: 'activo', type: 'checkbox', text: 'Activo (visible en la web y en la agenda)', default: true },
      { name: 'destacado', type: 'checkbox', text: 'Destacado en la página de inicio' }
    ];
    UI.formModal({
      title: s ? 'Editar servicio' : 'Nuevo servicio', size: 'lg', fields: fields, values: s || { activo: true, duracionMin: 30, orden: S.get('servicios').length + 1 },
      onDelete: s ? function (m) {
        var usado = S.get('citas').some(function (c) { return c.servicioId === s.id; });
        UI.confirm(usado ? 'Este servicio tiene citas asociadas. Te recomendamos desactivarlo en lugar de eliminarlo. ¿Eliminar de todas formas?' : '¿Eliminar «' + s.nombre + '»?', { danger: true, ok: 'Eliminar' }).then(function (ok) {
          if (ok) { S.remove('servicios', s.id); m.close(); UI.toast('Servicio eliminado.', 'success'); App.refresh(); }
        });
      } : null,
      onSubmit: function (v) {
        v.slug = v.slug || U.slug(v.nombre);
        if (v.orden === '') v.orden = 99;
        if (s) S.update('servicios', s.id, v); else S.add('servicios', Object.assign(v, { insumos: [], icono: '' }));
        UI.toast('Servicio guardado. Los cambios ya se reflejan en la web.', 'success'); App.refresh();
      }
    });
  }

  function render(el) {
    var servs = S.get('servicios');
    var hace30 = U.addDays(U.hoy(), -30);
    var citas = D.citas().filter(function (c) { return c.fecha >= hace30 && c.estado === 'completada'; });
    var porS = U.groupBy(citas, 'servicioId');
    var rows = servs.filter(function (s) { return U.match(st.q, [s.nombre, s.descripcion]); });
    el.innerHTML = '<div class="page-head"><div><h1>Servicios y precios</h1><p>' + servs.filter(function (s) { return s.activo !== false; }).length + ' activos en la web · ' + servs.filter(function (s) { return s.destacado && s.activo !== false; }).length + ' destacados</p></div>' +
      '<div class="row"><a class="btn" href="../index.html" target="_blank">' + icon('external') + 'Ver en la web</a>' + (editable() ? '<button class="btn primary" id="nuevo">' + icon('plus') + 'Nuevo servicio</button>' : '') + '</div></div>' +
      (editable() ? '' : '<div class="alert mb">' + icon('lock') + '<div>Solo el administrador puede modificar servicios y precios.</div></div>') +
      '<div class="card"><div class="card-body" style="padding-bottom:0"><div class="toolbar">' + UI.searchBox(st.q, 'Buscar servicio…') + '</div></div><div id="tbl"></div></div>';
    UI.table(el.querySelector('#tbl'), {
      rows: rows, state: st.tabla, sort: { key: 'orden' }, onRow: editable() ? form : null,
      columns: [
        { key: 'orden', label: '#', num: true, sort: function (r) { return +r.orden || 99; }, render: function (r) { return r.orden || ''; } },
        { key: 'nombre', label: 'Servicio', render: function (r) { return '<b>' + esc(r.nombre) + '</b><div class="small muted" style="max-width:420px">' + esc(r.descripcion) + '</div>'; } },
        { key: 'precioDesde', label: 'Precio desde', num: true, render: function (r) { return '<b>' + U.q(r.precioDesde) + '</b>'; } },
        { key: 'duracionMin', label: 'Duración', num: true, render: function (r) { return r.duracionMin + ' min'; } },
        { key: 'uso', label: 'Atendidos (30 d)', num: true, sort: function (r) { return (porS[r.id] || []).length; }, render: function (r) { return (porS[r.id] || []).length; } },
        { key: 'insumos', label: 'Insumos', num: true, sort: function (r) { return (r.insumos || []).length; }, render: function (r) { return '<a href="#/inventario" title="Configurar en Inventario → Consumo por servicio">' + (r.insumos || []).length + '</a>'; } },
        { key: 'activo', label: 'Activo', render: function (r) { return editable() ? UI.switchHtml('activo', r.activo !== false, 'Activo en la web') : (r.activo !== false ? 'Sí' : 'No'); } },
        { key: 'destacado', label: 'Destacado', render: function (r) { return editable() ? UI.switchHtml('destacado', !!r.destacado, 'Destacado en inicio') : (r.destacado ? 'Sí' : 'No'); } }
      ],
      onAction: function (a, r, elx) {
        var patch = {}; patch[a] = elx.checked;
        S.update('servicios', r.id, patch);
        UI.toast('«' + r.nombre + '» ' + (a === 'activo' ? (elx.checked ? 'activado' : 'desactivado') : (elx.checked ? 'marcado como destacado' : 'ya no es destacado')) + ' en la web.', 'success');
      }
    });
    var s = el.querySelector('[data-search]'); s.oninput = U.debounce(function () { st.q = s.value; render(el); var i = el.querySelector('[data-search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    var n = el.querySelector('#nuevo'); if (n) n.onclick = function () { form(null); };
  }

  App.modulo({ id: 'servicios', titulo: 'Servicios y precios', icono: 'tag', seccion: 'web', roles: ['admin', 'recepcion'], deps: ['servicios'], render: render });
})();
