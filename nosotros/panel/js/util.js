/* Utilidades generales del panel */
(function (g) {
  'use strict';
  var U = {};
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  U.MESES = MESES; U.MESES_C = MESES_C; U.DIAS = DIAS; U.DIAS_C = DIAS_C;
  U.DIA_KEYS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];

  U.esc = function (s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  U.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  U.ymd = function (d) { d = d || new Date(); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); };
  U.hoy = function () { return U.ymd(new Date()); };
  U.parse = function (s) {
    if (!s) return null;
    if (s instanceof Date) return new Date(s);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) { var q = s.split('/'); return new Date(+q[2], +q[1] - 1, +q[0]); }
    var d = new Date(s); return isNaN(d) ? null : d;
  };
  /** Normaliza cualquier fecha (ISO, dd/mm/aaaa, Date) a 'YYYY-MM-DD' local */
  U.toYmd = function (s) { var d = U.parse(s); return d ? U.ymd(d) : ''; };
  U.addDays = function (s, n) { var d = U.parse(s) || new Date(); d.setDate(d.getDate() + n); return U.ymd(d); };
  U.diffDays = function (a, b) { var x = U.parse(a), y = U.parse(b); x.setHours(0, 0, 0, 0); y.setHours(0, 0, 0, 0); return Math.round((x - y) / 864e5); };
  U.startOfWeek = function (s) { var d = U.parse(s); var dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return U.ymd(d); };
  U.monthKey = function (s) { var d = U.parse(s); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1); };
  U.fecha = function (s, opt) {
    var d = U.parse(s); if (!d) return '—';
    if (opt === 'corta') return d.getDate() + ' ' + MESES_C[d.getMonth()];
    if (opt === 'larga') return DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
    if (opt === 'dia') return DIAS_C[d.getDay()] + ' ' + d.getDate() + ' ' + MESES_C[d.getMonth()];
    return d.getDate() + ' ' + MESES_C[d.getMonth()] + ' ' + d.getFullYear();
  };
  U.fechaHora = function (s) { var d = U.parse(s); if (!d) return '—'; return U.fecha(d) + ', ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };
  U.relativo = function (s) {
    var d = U.parse(s); if (!d) return '';
    var min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'ahora';
    if (min < 60) return 'hace ' + min + ' min';
    var h = Math.round(min / 60); if (h < 24) return 'hace ' + h + ' h';
    var dd = Math.round(h / 24); if (dd < 30) return 'hace ' + dd + ' d';
    return U.fecha(d);
  };
  U.horaToMin = function (h) { if (!h) return 0; var p = String(h).split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
  U.minToHora = function (m) { return U.pad(Math.floor(m / 60)) + ':' + U.pad(m % 60); };
  U.normHora = function (h) {
    if (!h) return '';
    var m = String(h).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i);
    if (!m) return String(h);
    var hh = +m[1], mm = m[2] ? +m[2] : 0, ap = (m[3] || '').toLowerCase();
    if (ap.indexOf('p') === 0 && hh < 12) hh += 12;
    if (ap.indexOf('a') === 0 && hh === 12) hh = 0;
    return U.pad(hh) + ':' + U.pad(mm);
  };
  U.edad = function (fn) { var d = U.parse(fn); if (!d) return ''; var h = new Date(); var e = h.getFullYear() - d.getFullYear(); if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) e--; return e; };

  var fmtQ = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', minimumFractionDigits: 2 });
  var fmtQ0 = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 });
  var fmtN = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 2 });
  U.q = function (n) { return fmtQ.format(+n || 0); };
  U.q0 = function (n) { return fmtQ0.format(+n || 0); };
  U.qk = function (n) { n = +n || 0; return Math.abs(n) >= 1000 ? 'Q' + fmtN.format(Math.round(n / 100) / 10) + 'k' : 'Q' + fmtN.format(Math.round(n)); };
  U.n = function (n) { return fmtN.format(+n || 0); };
  U.round2 = function (n) { return Math.round((+n || 0) * 100) / 100; };
  U.pct = function (n) { return (Math.round(n * 10) / 10) + '%'; };
  U.bytes = function (b) { if (b < 1024) return b + ' B'; if (b < 1048576) return Math.round(b / 1024) + ' KB'; return (b / 1048576).toFixed(1) + ' MB'; };

  U.norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  U.match = function (q, campos) { q = U.norm(q).trim(); if (!q) return true; var t = U.norm(campos.join(' ')); return q.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; }); };
  U.slug = function (t) { return U.norm(t).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); };
  U.iniciales = function (n) { return String(n || '?').replace(/^(Dr|Dra|Lic|Licda)\.\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join(''); };
  U.colorDe = function (s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; var cols = ['#0b7285', '#1d6fb8', '#6d4fc2', '#0f766e', '#a1570f', '#9d3a6b', '#3f6212', '#475569']; return cols[Math.abs(h) % cols.length]; };
  U.avatar = function (nombre, foto, cls) {
    if (foto) return '<img class="avatar ' + (cls || '') + '" src="' + U.esc(foto) + '" alt="">';
    return '<span class="avatar ' + (cls || '') + '" style="background:' + U.colorDe(nombre) + '">' + U.esc(U.iniciales(nombre)) + '</span>';
  };
  U.sum = function (arr, f) { return arr.reduce(function (s, x) { return s + (+(typeof f === 'function' ? f(x) : x[f]) || 0); }, 0); };
  U.groupBy = function (arr, f) { var o = {}; arr.forEach(function (x) { var k = typeof f === 'function' ? f(x) : x[f]; (o[k] = o[k] || []).push(x); }); return o; };
  U.byId = function (arr) { var o = {}; arr.forEach(function (x) { o[x.id] = x; }); return o; };
  U.sortBy = function (arr, f, desc) { return arr.slice().sort(function (a, b) { var x = f(a), y = f(b); if (x < y) return desc ? 1 : -1; if (x > y) return desc ? -1 : 1; return 0; }); };
  U.uid = function (p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  U.debounce = function (fn, ms) { var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 200); }; };

  /** Exporta CSV (UTF-8 con BOM para Excel). columns: [{key|value(fn), label}] */
  U.csv = function (filename, rows, columns) {
    function cell(v) { if (v === null || v === undefined) v = ''; v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var out = [columns.map(function (c) { return cell(c.label); }).join(',')];
    rows.forEach(function (r) { out.push(columns.map(function (c) { return cell(c.value ? c.value(r) : r[c.key]); }).join(',')); });
    var blob = new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  U.download = function (filename, text, type) {
    var blob = new Blob([text], { type: type || 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  };

  g.U = U;
})(window);
