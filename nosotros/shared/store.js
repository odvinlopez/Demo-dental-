/*
 * Clínica Los Hermanos — ClinicaStore (demo sin backend).
 * Persistencia en localStorage bajo la clave 'clh_db_v1', compartida entre /web y /panel.
 * Script clásico: expone window.ClinicaStore.
 *
 * API (contrato):
 *   get(col)                 → copia del array (o del objeto en 'config')
 *   getById(col, id)         → copia del objeto o null
 *   add(col, obj)            → objeto guardado (con id generado si no lo trae)
 *   update(col, id, patch)   → objeto actualizado o null
 *   remove(col, id)          → true/false
 *   getConfig() / setConfig(patch)
 *   reset()                  → vuelve a los datos demo
 *   subscribe(fn)            → fn({colecciones, origen:'local'|'remoto', accion, id}); devuelve función para desuscribirse
 * Extras: set(col, arr), transaction(fn(db)), exportar(), importar(json), KEY.
 */
(function (global) {
  'use strict';

  var KEY = 'clh_db_v1';
  var EVENTO = 'clh:change';
  var cache = null, cacheRaw = null;

  // Ubicación de este script, para poder cargar seed.js si no se incluyó.
  var scriptSrc = (document.currentScript && document.currentScript.src) || '';

  var PREFIJOS = {
    citas: 'cit', mensajes: 'msg', servicios: 'srv', equipo: 'eq', testimonios: 'tes', promociones: 'pro',
    pacientes: 'pac', productos: 'prd', movimientos: 'mov', proveedores: 'prv', ordenes: 'oc',
    pagos: 'pag', presupuestos: 'pre', cierres: 'cie', usuarios: 'usr'
  };
  var CON_FECHA = { citas: 1, mensajes: 1, pacientes: 1, testimonios: 1 };

  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

  function asegurarSeed() {
    if (global.ClinicaSeed && global.ClinicaSeed.generar) return true;
    // seed.js no se cargó antes: lo cargamos de forma síncrona desde la misma carpeta.
    try {
      var url = scriptSrc ? scriptSrc.replace(/store\.js(\?.*)?$/, 'seed.js') : '/shared/seed.js';
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) { (0, eval)(xhr.responseText); }
    } catch (e) { console.error('[ClinicaStore] No se pudo cargar seed.js', e); }
    return !!(global.ClinicaSeed && global.ClinicaSeed.generar);
  }

  function sembrar() {
    var db = asegurarSeed() ? global.ClinicaSeed.generar() : { version: 1, config: {} };
    escribir(db);
    return db;
  }

  function escribir(db) {
    var raw = JSON.stringify(db);
    try { localStorage.setItem(KEY, raw); }
    catch (e) { console.error('[ClinicaStore] No se pudo guardar (¿cuota llena?)', e); }
    cache = db; cacheRaw = raw;
  }

  function leer() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* modo privado */ }
    if (raw === null) return sembrar();
    if (raw !== cacheRaw) {
      try { cache = JSON.parse(raw); cacheRaw = raw; }
      catch (e) { console.warn('[ClinicaStore] Datos corruptos, se re-siembran.'); return sembrar(); }
    }
    return cache;
  }

  function emitir(detalle) {
    detalle.origen = 'local';
    try { global.dispatchEvent(new CustomEvent(EVENTO, { detail: detalle })); } catch (e) { /* IE */ }
  }

  function nuevoId(col) {
    return (PREFIJOS[col] || col.slice(0, 3)) + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function lista(db, col) {
    if (!Array.isArray(db[col])) db[col] = [];
    return db[col];
  }

  var Store = {
    KEY: KEY,

    get: function (col) {
      var db = leer();
      if (col === 'config') return clone(db.config || {});
      return clone(db[col] || []);
    },

    getById: function (col, id) {
      var arr = leer()[col] || [];
      for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return clone(arr[i]);
      return null;
    },

    add: function (col, obj) {
      var db = leer();
      var item = clone(obj) || {};
      if (!item.id) item.id = nuevoId(col);
      if (CON_FECHA[col] && !item.creadoEn) item.creadoEn = new Date().toISOString();
      lista(db, col).push(item);
      escribir(db);
      emitir({ colecciones: [col], accion: 'add', id: item.id });
      return clone(item);
    },

    update: function (col, id, patch) {
      var db = leer();
      var arr = lista(db, col);
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].id === id) {
          var p = clone(patch) || {};
          for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) arr[i][k] = p[k];
          arr[i].id = id;
          escribir(db);
          emitir({ colecciones: [col], accion: 'update', id: id });
          return clone(arr[i]);
        }
      }
      return null;
    },

    remove: function (col, id) {
      var db = leer();
      var arr = lista(db, col);
      var n = arr.length;
      db[col] = arr.filter(function (x) { return x.id !== id; });
      if (db[col].length === n) return false;
      escribir(db);
      emitir({ colecciones: [col], accion: 'remove', id: id });
      return true;
    },

    /** Reemplaza una colección completa. */
    set: function (col, valor) {
      var db = leer();
      db[col] = clone(valor);
      escribir(db);
      emitir({ colecciones: [col], accion: 'set' });
    },

    /** Varias operaciones atómicas: fn recibe la BD (mutable); devuelve lista de colecciones tocadas. */
    transaction: function (fn, colecciones) {
      var db = clone(leer());
      var r = fn(db);
      escribir(db);
      emitir({ colecciones: colecciones || Object.keys(db), accion: 'transaction' });
      return r;
    },

    getConfig: function () { return clone(leer().config || {}); },

    setConfig: function (patch) {
      var db = leer();
      db.config = db.config || {};
      var p = clone(patch) || {};
      for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) db.config[k] = p[k];
      escribir(db);
      emitir({ colecciones: ['config'], accion: 'update' });
      return clone(db.config);
    },

    reset: function () {
      // Se escribe directamente (sin removeItem) para no provocar que otra pestaña re-siembre a la vez.
      cache = null; cacheRaw = null;
      var db = sembrar();
      emitir({ colecciones: Object.keys(db), accion: 'reset' });
      return true;
    },

    exportar: function () { return JSON.stringify(leer(), null, 2); },

    importar: function (json) {
      var db = typeof json === 'string' ? JSON.parse(json) : json;
      if (!db || typeof db !== 'object' || !db.config) throw new Error('Formato inválido');
      escribir(db);
      emitir({ colecciones: Object.keys(db), accion: 'import' });
    },

    subscribe: function (fn) {
      function onStorage(e) {
        if (e.key !== null && e.key !== KEY) return;
        var antes = null, despues = null;
        try { antes = e.oldValue ? JSON.parse(e.oldValue) : null; } catch (x) { /* */ }
        try { despues = e.newValue ? JSON.parse(e.newValue) : null; } catch (x) { /* */ }
        var cols = [];
        if (!antes || !despues) cols = Object.keys(despues || antes || {});
        else {
          var claves = {};
          Object.keys(antes).concat(Object.keys(despues)).forEach(function (k) { claves[k] = 1; });
          Object.keys(claves).forEach(function (k) {
            if (JSON.stringify(antes[k]) !== JSON.stringify(despues[k])) cols.push(k);
          });
        }
        if (e.newValue === null) { cache = null; cacheRaw = null; }
        if (!cols.length) return;
        fn({ colecciones: cols, origen: 'remoto', accion: 'storage', antes: antes, despues: despues });
      }
      function onLocal(e) { fn(e.detail || { colecciones: [], origen: 'local' }); }
      global.addEventListener('storage', onStorage);
      global.addEventListener(EVENTO, onLocal);
      return function () {
        global.removeEventListener('storage', onStorage);
        global.removeEventListener(EVENTO, onLocal);
      };
    }
  };

  global.ClinicaStore = Store;
})(window);
