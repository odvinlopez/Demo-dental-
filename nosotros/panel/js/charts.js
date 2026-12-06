/* Gráficos SVG propios (sin librerías): barras verticales y barras horizontales */
(function (g) {
  'use strict';
  var Charts = {};

  function niceMax(v) {
    if (v <= 0) return 4;
    var paso = v / 4;
    var p = Math.pow(10, Math.floor(Math.log10(paso)));
    var n = paso / p;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * p * 4;
  }

  /**
   * Barras verticales de una sola serie.
   * data: [{label, value, tip?, soft?}]  opts: {format(v), height, labelEvery}
   */
  Charts.bars = function (el, data, opts) {
    opts = opts || {};
    var fmt = opts.format || function (v) { return U.n(v); };
    var cs = getComputedStyle(el), W = Math.max(320, Math.round((el.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0)) || 640)), H = opts.height || 240, padL = 54, padR = 10, padT = 22, padB = 28;
    var max = niceMax(Math.max.apply(null, data.map(function (d) { return d.value; }).concat([0])));
    var iw = W - padL - padR, ih = H - padT - padB;
    var bw = iw / Math.max(1, data.length);
    var barW = Math.max(4, Math.min(46, bw * 0.62));
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.esc(opts.aria || 'Gráfico de barras') + '">';
    for (var i = 0; i <= 4; i++) {
      var y = padT + ih - ih * i / 4;
      s += '<line class="grid-line" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<text class="axis-label" x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + U.esc(opts.axisFormat ? opts.axisFormat(max * i / 4) : fmt(max * i / 4)) + '</text>';
    }
    var every = opts.labelEvery || Math.ceil(data.length / 14);
    var maxIdx = -1, maxV = -Infinity;
    data.forEach(function (d, k) { if (d.value > maxV) { maxV = d.value; maxIdx = k; } });
    data.forEach(function (d, k) {
      var h = max ? ih * d.value / max : 0;
      var x = padL + bw * k + (bw - barW) / 2;
      var y = padT + ih - h;
      var r = Math.min(4, barW / 2, h);
      // barra con extremo redondeado arriba y anclada a la base
      var path = h > 0 ? 'M' + x + ',' + (padT + ih) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + barW - r) + 'Q' + (x + barW) + ',' + y + ' ' + (x + barW) + ',' + (y + r) + 'V' + (padT + ih) + 'Z' : '';
      s += '<g class="bar-g" data-i="' + k + '">';
      s += '<rect class="hit" x="' + (padL + bw * k) + '" y="' + padT + '" width="' + bw + '" height="' + ih + '" fill="transparent"/>';
      if (path) s += '<path class="bar' + (d.soft ? ' soft' : '') + '" d="' + path + '"/>';
      s += '</g>';
      if (k % every === 0 || k === data.length - 1) s += '<text class="axis-label" x="' + (x + barW / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + U.esc(d.label) + '</text>';
      if (opts.valueLabels && (k === maxIdx || k === data.length - 1) && d.value > 0) s += '<text class="value-label" x="' + (x + barW / 2) + '" y="' + (y - 6) + '" text-anchor="middle">' + U.esc(opts.short ? opts.short(d.value) : fmt(d.value)) + '</text>';
    });
    s += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + (padT + ih) + '" y2="' + (padT + ih) + '" stroke="var(--border-strong)"/>';
    s += '</svg>';
    el.innerHTML = '<div class="chart">' + s + '<div class="chart-tip hidden"></div></div>';
    var chart = el.querySelector('.chart'), tip = el.querySelector('.chart-tip'), svg = el.querySelector('svg');
    chart.addEventListener('mousemove', function (e) {
      var gEl = e.target.closest('.bar-g');
      if (!gEl) { tip.classList.add('hidden'); return; }
      var d = data[+gEl.getAttribute('data-i')];
      tip.innerHTML = '<b>' + U.esc(d.tipLabel || d.label) + '</b><br>' + U.esc(d.tip || fmt(d.value));
      var rect = chart.getBoundingClientRect();
      tip.style.left = (e.clientX - rect.left) + 'px';
      tip.style.top = (e.clientY - rect.top - 6) + 'px';
      tip.classList.remove('hidden');
    });
    chart.addEventListener('mouseleave', function () { tip.classList.add('hidden'); });
    return svg;
  };

  /** Barras horizontales (HTML). data: [{label, value, display?}] */
  Charts.hbars = function (el, data, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([0])) || 1;
    if (!data.length) { el.innerHTML = UI.empty(opts.empty || 'Sin datos para el período.', 'chart'); return; }
    el.innerHTML = data.map(function (d) {
      return '<div class="hbar" title="' + U.esc(d.label + ': ' + (d.display || d.value)) + '"><span class="name">' + U.esc(d.label) + '</span>' +
        '<span class="track"><span class="fill" style="width:' + (100 * d.value / max).toFixed(1) + '%"></span></span>' +
        '<span class="v">' + U.esc(d.display || U.n(d.value)) + '</span></div>';
    }).join('');
  };

  g.Charts = Charts;
})(window);
