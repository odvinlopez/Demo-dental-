/* Configuración general del panel y gestión de datos demo */
(function () {
  'use strict';
  var S = ClinicaStore, esc = U.esc;

  function render(el) {
    var c = D.cfg(), p = c.panel;
    var sillones = p.sillones.slice();
    var raw = localStorage.getItem(S.KEY) || '';
    var fields = [
      { name: 'razonSocial', label: 'Razón social', size: 'full' },
      { name: 'nit', label: 'NIT', size: 'third' },
      { name: 'moneda', label: 'Moneda', size: 'third', readonly: true },
      { name: 'simboloMoneda', label: 'Símbolo', size: 'third', readonly: true },
      { name: 'horaApertura', label: 'Apertura de agenda', type: 'time', required: true, size: 'third' },
      { name: 'horaCierre', label: 'Cierre de agenda', type: 'time', required: true, size: 'third', validate: function (v, all) { return v <= all.horaApertura ? 'Debe ser posterior a la apertura.' : ''; } },
      { name: 'intervaloMin', label: 'Intervalo de citas', type: 'select', size: 'third', options: [{ value: 15, label: '15 minutos' }, { value: 30, label: '30 minutos' }, { value: 60, label: '60 minutos' }] },
      { name: 'diasAlertaVencimiento', label: 'Alertar vencimientos con (días)', type: 'number', min: 1, max: 365, required: true, size: 'third' },
      { name: 'consumoAutomatico', label: 'Inventario', type: 'checkbox', text: 'Descontar insumos al completar citas (por defecto)', size: 'full' },
      { name: 'pieRecibo', label: 'Pie de recibo', type: 'textarea', size: 'full', rows: 2 }
    ];
    var vals = Object.assign({ moneda: c.moneda || 'GTQ', simboloMoneda: c.simboloMoneda || 'Q' }, p);
    el.innerHTML = '<div class="page-head"><div><h1>Configuración</h1><p>Ajustes generales del panel. Los datos públicos (teléfono, horarios, textos) se editan en <a href="#/contenido">Contenido web</a>.</p></div></div>' +
      '<div class="grid" style="grid-template-columns:1.5fr 1fr"><div class="stack"><div class="card"><div class="card-head"><h3>Clínica, agenda e inventario</h3></div><div class="card-body" id="f">' + UI.form(fields, vals) + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>Métodos de pago habilitados</h3></div><div class="card-body row" id="metodos">' + Object.keys(D.METODOS).map(function (k) { return '<label class="check" style="margin-right:14px"><input type="checkbox" value="' + k + '"' + (p.metodosPago.indexOf(k) >= 0 ? ' checked' : '') + '>' + D.METODOS[k] + '</label>'; }).join('') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3>Sillones / consultorios</h3><button class="btn xs" id="s-add">' + icon('plus', 'sm') + 'Agregar</button></div><div class="card-body" id="sillones"></div></div>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn primary" id="save">' + icon('check') + 'Guardar configuración</button></div></div>' +
      '<div class="stack"><div class="card"><div class="card-head"><h3>Datos de la demo</h3></div><div class="card-body stack">' +
      '<p class="small muted">Todo se guarda en el <b>localStorage</b> de este navegador bajo la clave <span class="mono">' + S.KEY + '</span> (' + U.bytes(raw.length) + '). La web pública usa los mismos datos.</p>' +
      '<button class="btn" id="exp" style="width:100%;justify-content:center">' + icon('download') + 'Exportar copia (JSON)</button>' +
      '<label class="btn" style="width:100%;justify-content:center">' + icon('upload') + 'Importar copia (JSON)<input type="file" id="imp" accept="application/json,.json" hidden></label>' +
      '<button class="btn danger" id="reset" style="width:100%;justify-content:center">' + icon('refresh') + 'Restablecer datos demo</button></div></div>' +
      '<div class="card"><div class="card-head"><h3>Acerca de</h3></div><div class="card-body small"><p><b>Panel Clínica Los Hermanos</b> · demo sin servidor.</p><p class="muted">HTML + CSS + JavaScript sin dependencias externas. Sincronización en vivo con la web mediante <span class="mono">ClinicaStore.subscribe</span> (evento <span class="mono">storage</span>).</p></div></div></div></div>';

    function pintarS() {
      el.querySelector('#sillones').innerHTML = sillones.map(function (s, k) { return '<div class="row" style="margin-bottom:8px;flex-wrap:nowrap"><input data-k="' + k + '" value="' + esc(s) + '" style="flex:1"><button class="btn xs ghost" data-rm="' + k + '"' + (sillones.length < 2 ? ' disabled' : '') + '>' + icon('trash', 'sm') + '</button></div>'; }).join('');
    }
    pintarS();
    el.querySelector('#sillones').oninput = function (e) { var k = e.target.getAttribute('data-k'); if (k !== null) sillones[+k] = e.target.value; };
    el.querySelector('#sillones').onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b && !b.disabled) { sillones.splice(+b.getAttribute('data-rm'), 1); pintarS(); } };
    el.querySelector('#s-add').onclick = function () { sillones.push('Sillón ' + (sillones.length + 1)); pintarS(); };

    el.querySelector('#save').onclick = function () {
      var r = UI.readForm(el.querySelector('#f'), fields); if (!r.ok) return;
      var metodos = Array.prototype.map.call(el.querySelectorAll('#metodos input:checked'), function (i) { return i.value; });
      if (!metodos.length) { UI.toast('Habilita al menos un método de pago.', 'error'); return; }
      var sl = sillones.map(function (s) { return s.trim(); }).filter(Boolean);
      if (!sl.length) { UI.toast('Debe haber al menos un sillón.', 'error'); return; }
      var v = r.values; delete v.moneda; delete v.simboloMoneda;
      v.intervaloMin = +v.intervaloMin; v.metodosPago = metodos; v.sillones = sl;
      S.setConfig({ panel: Object.assign({}, S.getConfig().panel || {}, v) });
      UI.toast('Configuración guardada.', 'success'); App.refresh();
    };
    el.querySelector('#exp').onclick = function () { U.download('clinica-demo-' + U.hoy() + '.json', S.exportar()); };
    el.querySelector('#imp').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        UI.confirm('Se reemplazarán todos los datos actuales por los del archivo. ¿Continuar?', { danger: true, ok: 'Importar' }).then(function (ok) {
          if (!ok) return;
          try { S.importar(rd.result); UI.toast('Datos importados.', 'success'); App.refresh(); } catch (err) { UI.toast('Archivo inválido: ' + err.message, 'error'); }
        });
      };
      rd.readAsText(f);
    };
    el.querySelector('#reset').onclick = App.resetDemo;
  }

  App.modulo({ id: 'configuracion', titulo: 'Configuración', icono: 'settings', seccion: 'admin', roles: ['admin'], deps: ['config'], render: render });
})();
