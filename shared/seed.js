/*
 * Clínica Los Hermanos — datos de ejemplo (demo).
 * Expone window.ClinicaSeed.generar(fechaBase?) → objeto BD completo.
 * Las fechas son relativas al día actual, así la demo siempre "está viva".
 * Script clásico, sin módulos ni build.
 */
(function (global) {
  'use strict';

  function generar(base) {
    // PRNG determinista: los datos son siempre los mismos (salvo fechas relativas)
    var s = 20241205;
    function rnd() {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    var hoy = base ? new Date(base) : new Date();
    hoy.setHours(0, 0, 0, 0);
    function dia(off) { var d = new Date(hoy); d.setDate(d.getDate() + off); return d; }
    function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function iso(d, hora) {
      var x = new Date(d);
      if (hora) { var p = hora.split(':'); x.setHours(+p[0], +p[1], 0, 0); }
      return x.toISOString();
    }
    function slug(t) {
      return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    function avatar(nombre, color) {
      var ini = nombre.replace(/^(Dr|Dra|Lic|Licda)\.\s*/, '').split(' ').slice(0, 2).map(function (w) { return w[0]; }).join('');
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">' +
        '<rect width="240" height="240" fill="' + color + '"/>' +
        '<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-size="92" font-weight="700" fill="#fff">' + ini + '</text></svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    /* ---------------- Configuración ---------------- */
    var config = {
      nombre: 'Clínica Los Hermanos',
      eslogan: 'Sonrisas sanas para toda la familia',
      telefono: '+502 7765 4321',
      whatsapp: '50255443322',
      email: 'citas@example.com',
      direccion: '14 avenida 5-32, zona 1, Ciudad ficticia',
      ciudad: 'Ciudad ficticia, Guatemala',
      mapaUrl: 'https://maps.google.com/?q=Ciudad ficticia',
      horarios: [
        { dia: 'Lunes a viernes', horas: '8:00 – 18:00' },
        { dia: 'Sábado', horas: '8:00 – 13:00' },
        { dia: 'Domingo', horas: 'Cerrado' }
      ],
      horarioTexto: 'Lun–Vie 8:00–18:00 · Sáb 8:00–13:00',
      redes: {
        facebook: 'https://facebook.com/example',
        instagram: 'https://instagram.com/example',
        tiktok: ''
      },
      hero: {
        titulo: 'Tu sonrisa en manos de familia.',
        subtitulo: 'Odontología integral en la ciudad: prevención, estética y rehabilitación con la calidez de una clínica familiar y tecnología moderna.',
        ctaPrimario: 'Agendar cita',
        ctaSecundario: 'Ver tratamientos',
        badge: 'Más de 15 años cuidando sonrisas'
      },
      sobreNosotros: 'Clínica Los Hermanos nace con una idea simple: que ir al dentista se sienta como visitar a la familia. Atendemos a niños, jóvenes y adultos con un equipo de especialistas y un trato cercano.',
      moneda: 'GTQ',
      simboloMoneda: 'Q',
      // Ajustes internos del panel (la web puede ignorarlos)
      panel: {
        razonSocial: 'Clínica Los Hermanos, S.A.',
        nit: '9876543-2',
        sillones: ['Sillón 1', 'Sillón 2', 'Sillón 3'],
        horaApertura: '08:00',
        horaCierre: '18:00',
        intervaloMin: 30,
        diasAlertaVencimiento: 60,
        metodosPago: ['efectivo', 'tarjeta', 'transferencia', 'deposito'],
        pieRecibo: 'Gracias por su confianza. Este recibo no es factura contable (demo).',
        consumoAutomatico: true
      }
    };

    /* ---------------- Equipo (odontólogos) ---------------- */
    var coloresOdo = ['#257de0', '#f47230', '#00b894', '#f2a600'];
    var horarioLV = { lun: ['08:00', '17:00'], mar: ['08:00', '17:00'], mie: ['08:00', '17:00'], jue: ['08:00', '17:00'], vie: ['08:00', '17:00'], sab: ['08:00', '13:00'], dom: null };
    function hor(over) { var h = JSON.parse(JSON.stringify(horarioLV)); for (var k in over) h[k] = over[k]; return h; }
    var equipoBase = [
      ['Dr. Andrés Hernández', 'Rehabilitación oral e implantes', 'Cofundador de la clínica. Especialista en rehabilitación oral e implantología por la USAC, con formación de posgrado en México.', 30, 'COL-4521', hor({})],
      ['Dr. Luis Hernández', 'Ortodoncia', 'Cofundador. Ortodoncista con más de 12 años de experiencia en brackets metálicos, estéticos y alineadores.', 30, 'COL-4877', hor({ sab: null })],
      ['Dra. Mariela Ochoa', 'Odontopediatría', 'Hace que la primera visita de los niños sea divertida. Especialista en odontopediatría y prevención.', 25, 'COL-6120', hor({ lun: ['13:00', '18:00'], mie: ['13:00', '18:00'], vie: ['13:00', '18:00'] })],
      ['Dr. Kevin Ajú', 'Endodoncia y estética dental', 'Endodoncista apasionado por salvar piezas dentales y diseñar sonrisas naturales con carillas y resinas.', 25, 'COL-7034', hor({ mar: ['10:00', '18:00'], jue: ['10:00', '18:00'] })]
    ];
    var equipo = equipoBase.map(function (e, i) {
      return {
        id: 'eq_' + (i + 1), nombre: e[0], especialidad: e[1], bio: e[2],
        foto: avatar(e[0], coloresOdo[i]), activo: true,
        tipo: 'odontologo', colegiado: e[4], comision: e[3], color: coloresOdo[i],
        telefono: '+502 5' + ri(100, 999) + ' ' + ri(1000, 9999),
        email: slug(e[0].replace(/^(Dr|Dra)\.\s*/, '')).replace('-', '.') + '@example.com',
        horario: e[5], orden: i + 1
      };
    });

    /* ---------------- Usuarios del panel ---------------- */
    var usuarios = [
      { id: 'usr_0', usuario: 'demo', password: 'demo', nombre: 'Usuario Demo', rol: 'admin', equipoId: null, activo: true },
      { id: 'usr_1', usuario: 'admin', password: 'demo123', nombre: 'Rosa Hernández', rol: 'admin', equipoId: null, activo: true },
      { id: 'usr_2', usuario: 'recepcion', password: 'demo123', nombre: 'Karla Pérez', rol: 'recepcion', equipoId: null, activo: true },
      { id: 'usr_3', usuario: 'odontologo', password: 'demo123', nombre: 'Dr. Andrés Hernández', rol: 'odontologo', equipoId: 'eq_1', activo: true },
      { id: 'usr_4', usuario: 'dr.luis', password: 'demo123', nombre: 'Dr. Luis Hernández', rol: 'odontologo', equipoId: 'eq_2', activo: true }
    ];

    /* ---------------- Proveedores ---------------- */
    var proveedores = [
      { id: 'prv_1', nombre: 'Dental Depot Guatemala', contacto: 'Jorge Castillo', telefono: '+502 2334 5566', email: 'ventas@dentaldepot.gt', nit: '4561237-8', direccion: 'Blvd. Los Próceres 18-50, zona 10, Ciudad de Guatemala', diasEntrega: 3, notas: 'Crédito 30 días.' },
      { id: 'prv_2', nombre: 'Distribuidora Odontológica Quetzal', contacto: 'Ana Lucía Barrios', telefono: '+502 7761 2040', email: 'pedidos@odontoquetzal.com', nit: '2348765-1', direccion: '7a. calle 12-15, zona 3, Ciudad ficticia', diasEntrega: 1, notas: 'Entrega local al día siguiente.' },
      { id: 'prv_3', nombre: 'OrtoCentro GT', contacto: 'Marvin Coyoy', telefono: '+502 2471 8890', email: 'info@ortocentro.gt', nit: '7789012-4', direccion: 'Calzada Roosevelt 22-43, zona 11, Ciudad de Guatemala', diasEntrega: 5, notas: 'Especialistas en ortodoncia.' },
      { id: 'prv_4', nombre: 'Suministros Médicos del Altiplano', contacto: 'Sandra Tzoc', telefono: '+502 7763 1188', email: 'altiplano.suministros@gmail.com', nit: '6650341-9', direccion: 'Diagonal 2, 25-10, zona 1, Ciudad ficticia', diasEntrega: 2, notas: 'Desechables y esterilización.' },
      { id: 'prv_5', nombre: 'BioDent Importaciones', contacto: 'Roberto Méndez', telefono: '+502 2385 9012', email: 'rmendez@biodent.com.gt', nit: '9012345-6', direccion: 'Av. Reforma 9-55, zona 9, Ciudad de Guatemala', diasEntrega: 7, notas: 'Implantes e injertos. Pedido mínimo Q1,500.' }
    ];

    /* ---------------- Productos / insumos ---------------- */
    // [codigo, nombre, categoria, unidad, costo, stockDeseado, stockMin, proveedor, ubicacion, venceEnDias|null]
    var P = [
      ['ANE-001', 'Lidocaína 2% c/epinefrina (cartucho 1.8 ml)', 'Anestesia', 'cartucho', 4.5, 160, 100, 2, 'Gabinete A1', 420],
      ['ANE-002', 'Mepivacaína 3% sin vasoconstrictor (cartucho)', 'Anestesia', 'cartucho', 5.25, 38, 40, 2, 'Gabinete A1', 35],
      ['ANE-003', 'Articaína 4% 1:100,000 (cartucho)', 'Anestesia', 'cartucho', 7.8, 95, 50, 1, 'Gabinete A1', 300],
      ['ANE-004', 'Anestesia tópica benzocaína 20% gel (frasco 30 g)', 'Anestesia', 'frasco', 48, 4, 3, 2, 'Gabinete A1', 22],
      ['ANE-005', 'Agujas dentales cortas 30G', 'Anestesia', 'unidad', 1.6, 210, 100, 4, 'Gabinete A2', 900],
      ['ANE-006', 'Agujas dentales largas 27G', 'Anestesia', 'unidad', 1.7, 45, 50, 4, 'Gabinete A2', 900],
      ['DES-001', 'Guantes de nitrilo talla M', 'Desechables', 'par', 1.1, 520, 300, 4, 'Bodega B1', 700],
      ['DES-002', 'Guantes de nitrilo talla S', 'Desechables', 'par', 1.1, 140, 200, 4, 'Bodega B1', 700],
      ['DES-003', 'Mascarillas quirúrgicas 3 capas', 'Desechables', 'unidad', 0.75, 380, 200, 4, 'Bodega B1', 1000],
      ['DES-004', 'Baberos desechables', 'Desechables', 'unidad', 0.45, 600, 300, 4, 'Bodega B1', null],
      ['DES-005', 'Eyectores de saliva', 'Desechables', 'unidad', 0.35, 420, 250, 4, 'Bodega B1', null],
      ['DES-006', 'Vasos desechables', 'Desechables', 'unidad', 0.15, 700, 300, 4, 'Bodega B2', null],
      ['DES-007', 'Gorros desechables', 'Desechables', 'unidad', 0.4, 90, 150, 4, 'Bodega B2', null],
      ['DES-008', 'Rollos de algodón #2', 'Desechables', 'unidad', 0.08, 1800, 1000, 2, 'Gabinete A3', null],
      ['DES-009', 'Gasas estériles 2x2', 'Desechables', 'unidad', 0.2, 650, 400, 4, 'Gabinete A3', 540],
      ['RES-001', 'Resina compuesta nanohíbrida A2 (jeringa 4 g)', 'Restauración', 'jeringa', 165, 14, 6, 1, 'Gabinete C1', 250],
      ['RES-002', 'Resina compuesta nanohíbrida A3 (jeringa 4 g)', 'Restauración', 'jeringa', 165, 9, 6, 1, 'Gabinete C1', 48],
      ['RES-003', 'Ácido grabador fosfórico 37% (jeringa)', 'Restauración', 'jeringa', 38, 12, 5, 2, 'Gabinete C1', 380],
      ['RES-004', 'Adhesivo universal (frasco 5 ml)', 'Restauración', 'frasco', 420, 3, 2, 1, 'Gabinete C1', 28],
      ['RES-005', 'Ionómero de vidrio restaurador', 'Restauración', 'kit', 390, 2, 2, 1, 'Gabinete C2', 410],
      ['RES-006', 'Tiras de matriz metálica', 'Restauración', 'unidad', 1.2, 160, 80, 2, 'Gabinete C2', null],
      ['RES-007', 'Cuñas de madera anatómicas', 'Restauración', 'unidad', 0.6, 240, 100, 2, 'Gabinete C2', null],
      ['END-001', 'Limas K manuales #15-40 (blíster 6)', 'Endodoncia', 'blíster', 85, 18, 8, 1, 'Gabinete D1', null],
      ['END-002', 'Limas rotatorias NiTi (set)', 'Endodoncia', 'set', 520, 5, 4, 5, 'Gabinete D1', null],
      ['END-003', 'Conos de gutapercha surtidos (caja 120)', 'Endodoncia', 'caja', 95, 6, 3, 1, 'Gabinete D1', 520],
      ['END-004', 'Conos de papel absorbente (caja 200)', 'Endodoncia', 'caja', 70, 2, 3, 1, 'Gabinete D1', 600],
      ['END-005', 'Hipoclorito de sodio 5.25%', 'Endodoncia', 'ml', 0.06, 3200, 1500, 2, 'Bodega B3', 150],
      ['END-006', 'Cemento sellador endodóntico', 'Endodoncia', 'kit', 610, 2, 1, 5, 'Gabinete D2', 18],
      ['END-007', 'EDTA 17% líquido', 'Endodoncia', 'ml', 0.12, 900, 400, 2, 'Bodega B3', 210],
      ['ORT-001', 'Kit brackets metálicos Roth 0.022', 'Ortodoncia', 'kit', 380, 11, 5, 3, 'Gabinete E1', null],
      ['ORT-002', 'Arcos NiTi 0.014 superiores', 'Ortodoncia', 'unidad', 18, 34, 20, 3, 'Gabinete E1', null],
      ['ORT-003', 'Ligaduras elásticas (tira)', 'Ortodoncia', 'tira', 6, 26, 30, 3, 'Gabinete E1', 330],
      ['ORT-004', 'Tubos molares adheribles', 'Ortodoncia', 'unidad', 9, 60, 24, 3, 'Gabinete E2', null],
      ['ORT-005', 'Cadena elástica (rollo)', 'Ortodoncia', 'rollo', 45, 7, 4, 3, 'Gabinete E2', 280],
      ['HIG-001', 'Pasta profiláctica (frasco 340 g)', 'Higiene y prevención', 'frasco', 95, 5, 3, 2, 'Gabinete F1', 31],
      ['HIG-002', 'Barniz de flúor 5% (dosis unitaria)', 'Higiene y prevención', 'dosis', 12, 60, 30, 1, 'Gabinete F1', 190],
      ['HIG-003', 'Copas de profilaxis', 'Higiene y prevención', 'unidad', 2.5, 110, 60, 2, 'Gabinete F1', null],
      ['HIG-004', 'Kit de higiene para paciente', 'Higiene y prevención', 'kit', 14, 48, 40, 4, 'Recepción', null],
      ['HIG-005', 'Sellante de fosas y fisuras', 'Higiene y prevención', 'jeringa', 140, 4, 2, 1, 'Gabinete F1', -6],
      ['INS-001', 'Espejo bucal #5', 'Instrumental', 'unidad', 22, 30, 15, 1, 'Esterilización', null],
      ['INS-002', 'Explorador doble extremo', 'Instrumental', 'unidad', 35, 18, 10, 1, 'Esterilización', null],
      ['INS-003', 'Fresas de diamante (kit 10)', 'Instrumental', 'kit', 210, 6, 3, 1, 'Gabinete C3', null],
      ['INS-004', 'Cureta Gracey 11/12', 'Instrumental', 'unidad', 140, 6, 4, 5, 'Esterilización', null],
      ['EST-001', 'Bolsas de esterilización 90x230 mm', 'Esterilización', 'unidad', 0.55, 380, 200, 4, 'Esterilización', null],
      ['EST-002', 'Indicador biológico para autoclave', 'Esterilización', 'unidad', 28, 6, 8, 4, 'Esterilización', 120],
      ['EST-003', 'Desinfectante de superficies', 'Esterilización', 'litro', 65, 9, 4, 4, 'Bodega B3', 365],
      ['CIR-001', 'Sutura seda 3-0 con aguja', 'Cirugía e implantes', 'unidad', 16, 30, 15, 5, 'Gabinete G1', 640],
      ['CIR-002', 'Hojas de bisturí #15', 'Cirugía e implantes', 'unidad', 3.5, 70, 40, 4, 'Gabinete G1', 900],
      ['CIR-003', 'Implante dental cónico 4.0 x 10 mm', 'Cirugía e implantes', 'unidad', 1450, 4, 3, 5, 'Caja fuerte', null],
      ['CIR-004', 'Injerto óseo liofilizado 0.5 cc', 'Cirugía e implantes', 'vial', 690, 3, 2, 5, 'Refrigerador', 40],
      ['BLA-001', 'Gel blanqueador peróxido de hidrógeno 35%', 'Blanqueamiento', 'kit', 480, 3, 2, 1, 'Refrigerador', 26],
      ['BLA-002', 'Barrera gingival fotocurable', 'Blanqueamiento', 'jeringa', 95, 5, 3, 1, 'Refrigerador', 300],
      ['RAD-001', 'Películas radiográficas periapicales', 'Radiología', 'unidad', 3.2, 140, 100, 2, 'Rayos X', 260]
    ];
    var productos = P.map(function (p, i) {
      var venc = p[9] === null ? '' : ymd(dia(p[9]));
      return {
        id: 'prd_' + (i + 1), codigo: p[0], nombre: p[1], categoria: p[2], unidad: p[3], costo: p[4],
        stock: p[5], stockMin: p[6], proveedorId: 'prv_' + p[7], ubicacion: p[8],
        lote: p[9] === null ? '' : ('L' + (24 + ri(0, 1)) + pad(ri(1, 12)) + '-' + ri(100, 999)),
        vencimiento: venc, activo: true
      };
    });
    function prdId(cod) { for (var i = 0; i < productos.length; i++) if (productos[i].codigo === cod) return productos[i].id; return null; }
    function ins(list) { return list.map(function (x) { return { productoId: prdId(x[0]), cantidad: x[1] }; }); }
    var basico = [['DES-001', 2], ['DES-003', 1], ['DES-004', 1], ['DES-005', 1], ['DES-006', 1], ['EST-001', 1]];

    /* ---------------- Servicios ---------------- */
    var S = [
      ['Evaluación y diagnóstico', 'Revisión completa, radiografía periapical y plan de tratamiento personalizado.', 150, 30, true, 'evaluacion', [['RAD-001', 1]]],
      ['Limpieza dental profunda', 'Profilaxis con ultrasonido, pulido y aplicación de flúor para encías sanas.', 350, 45, true, 'limpieza', [['HIG-001', 0.05], ['HIG-002', 1], ['HIG-003', 1], ['DES-008', 4]]],
      ['Resinas estéticas', 'Restauraciones del color de tu diente para tratar caries y fracturas pequeñas.', 450, 60, false, 'resina', [['ANE-001', 1], ['ANE-005', 1], ['RES-001', 0.25], ['RES-003', 0.1], ['RES-004', 0.05], ['RES-006', 1], ['RES-007', 1], ['DES-008', 6]]],
      ['Endodoncia', 'Tratamiento de conductos para salvar piezas dañadas, sin dolor y con tecnología rotatoria.', 2200, 90, true, 'endodoncia', [['ANE-003', 2], ['ANE-005', 1], ['END-002', 0.1], ['END-003', 0.1], ['END-004', 0.1], ['END-005', 40], ['END-007', 10], ['RAD-001', 3]]],
      ['Extracción simple', 'Extracción de piezas dentales con anestesia local y cuidados posoperatorios.', 400, 45, false, 'extraccion', [['ANE-001', 2], ['ANE-006', 1], ['DES-009', 6], ['CIR-002', 1], ['CIR-001', 1]]],
      ['Blanqueamiento dental', 'Blanqueamiento en consultorio con luz LED; resultados visibles en una sesión.', 1800, 90, true, 'blanqueamiento', [['BLA-001', 1], ['BLA-002', 1], ['DES-008', 6]]],
      ['Ortodoncia con brackets', 'Brackets metálicos o estéticos para alinear tu sonrisa. Incluye controles mensuales.', 8500, 60, true, 'ortodoncia', [['ORT-001', 0.5], ['ORT-002', 1], ['ORT-003', 1], ['ORT-004', 1]]],
      ['Implante dental', 'Reemplazo permanente de piezas perdidas con implantes de titanio y corona.', 9500, 120, true, 'implante', [['ANE-003', 3], ['CIR-003', 1], ['CIR-001', 2], ['CIR-002', 1], ['DES-009', 10]]],
      ['Carillas de porcelana', 'Diseño de sonrisa con carillas ultradelgadas, precio por pieza.', 3200, 90, false, 'carillas', [['RES-003', 0.2], ['RES-004', 0.1], ['INS-003', 0.05]]],
      ['Odontopediatría', 'Atención dental para niños: limpiezas, selladores y tratamientos con paciencia y cariño.', 300, 45, false, 'pediatria', [['HIG-002', 1], ['HIG-005', 0.1], ['HIG-003', 1], ['HIG-004', 1]]]
    ];
    var servicios = S.map(function (x, i) {
      return {
        id: 'srv_' + (i + 1), nombre: x[0], slug: slug(x[0]), descripcion: x[1], precioDesde: x[2],
        duracionMin: x[3], activo: true, destacado: x[4], imagen: '', icono: x[5], orden: i + 1,
        insumos: ins(basico.concat(x[6]))
      };
    });

    /* ---------------- Pacientes ---------------- */
    var nombres = [
      ['María José', 'López García', 'F'], ['Carlos Eduardo', 'Pérez Morales', 'M'], ['Ana Lucía', 'Méndez Ruiz', 'F'],
      ['José Antonio', 'Xicará Tzul', 'M'], ['Sofía Alejandra', 'Ramírez Castillo', 'F'], ['Juan Pablo', 'Cifuentes Orozco', 'M'],
      ['Gabriela', 'Monzón de León', 'F'], ['Luis Fernando', 'Barrios Sac', 'M'], ['Andrea', 'Fuentes Juárez', 'F'],
      ['Diego Alejandro', 'Ixcot Ajcá', 'M'], ['Valeria', 'Gómez Coyoy', 'F'], ['Fernando', 'Estrada Rivas', 'M'],
      ['Lucía', 'Pú Quemé', 'F'], ['Héctor Rolando', 'Chávez Mazariegos', 'M'], ['Daniela', 'Hernández Tax', 'F'],
      ['Mario Roberto', 'Velásquez Son', 'M'], ['Isabel Cristina', 'Ochoa Figueroa', 'F'], ['Kevin Josué', 'Tzoc Batz', 'M'],
      ['Paola Andrea', 'De León Bautista', 'F'], ['Ricardo', 'Escobar Pineda', 'M'], ['Rosa María', 'Yax Cotí', 'F'],
      ['Esteban', 'Galindo Arriola', 'M'], ['Karla Beatriz', 'Sandoval Mejía', 'F'], ['Byron Estuardo', 'Rodas Maldonado', 'M'],
      ['Camila', 'Aguilar Recinos', 'F'], ['Jorge Mario', 'Quiché Tojín', 'M'], ['Alejandra', 'Marroquín Solís', 'F'],
      ['Oscar René', 'Santizo Gutiérrez', 'M'], ['Mónica', 'Cabrera Alvarado', 'F'], ['Edgar Leonel', 'Pac Chojolán', 'M'],
      ['Natalia', 'Girón Paz', 'F'], ['Sebastián', 'Reyes Calderón', 'M'], ['Wendy Carolina', 'Itzep Sáenz', 'F'],
      ['Julio César', 'Mazariegos Díaz', 'M'], ['Fabiola', 'Cardona Toledo', 'F'], ['Álvaro', 'Rosales Herrera', 'M'],
      ['Mariana', 'Villatoro Sic', 'F'], ['Pedro', 'Tum Lacán', 'M'], ['Silvia Elena', 'Navas Ortiz', 'F'], ['Mateo', 'Ajanel Cux', 'M']
    ];
    var alergiasPosibles = [['Penicilina'], ['Látex'], ['Ibuprofeno'], ['Sulfas'], ['Penicilina', 'Látex'], ['Lidocaína con epinefrina']];
    var estadosOdo = ['caries', 'obturado', 'caries', 'endodoncia', 'corona', 'ausente', 'obturado'];
    var dientes = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
    var pacientes = nombres.map(function (n, i) {
      var edad = i % 9 === 4 ? ri(6, 12) : ri(18, 68);
      var fn = new Date(hoy.getFullYear() - edad, ri(0, 11), ri(1, 28));
      var hace = i < 4 ? ri(0, Math.max(0, hoy.getDate() - 1)) : ri(hoy.getDate() + 1, 240);
      var creado = dia(-hace);
      var odo = {};
      var k = ri(0, 5);
      for (var j = 0; j < k; j++) odo[String(pick(dientes))] = pick(estadosOdo);
      var nombre1 = n[0].split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      var ape1 = n[1].split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      var notas = [];
      if (i % 3 === 0) notas.push({ id: 'nt_' + i + 'a', fecha: iso(dia(-ri(20, 120)), '10:30'), autor: 'Dr. Andrés Hernández', texto: 'Paciente refiere sensibilidad al frío en sector posterior. Se recomienda pasta desensibilizante y control en 3 meses.' });
      if (i % 4 === 1) notas.push({ id: 'nt_' + i + 'b', fecha: iso(dia(-ri(5, 60)), '15:00'), autor: 'Dr. Kevin Ajú', texto: 'Radiografía muestra lesión periapical en pieza ' + pick([36, 46, 26, 16]) + '. Se planifica endodoncia.' });
      var archivos = [];
      if (i % 5 === 0) archivos.push({ id: 'arc_' + i + 'a', nombre: 'radiografia-panoramica.jpg', tipo: 'image/jpeg', tamano: ri(800, 2400) * 1024, fecha: iso(dia(-ri(10, 90)), '09:00'), descripcion: 'Panorámica inicial' });
      if (i % 7 === 0) archivos.push({ id: 'arc_' + i + 'b', nombre: 'consentimiento-informado.pdf', tipo: 'application/pdf', tamano: ri(120, 400) * 1024, fecha: iso(dia(-ri(10, 90)), '09:10'), descripcion: 'Consentimiento firmado' });
      return {
        id: 'pac_' + (i + 1), nombre: n[0], apellido: n[1], sexo: n[2],
        fechaNacimiento: ymd(fn),
        dpi: String(ri(1000, 3999)) + ' ' + String(ri(10000, 99999)) + ' ' + pad(ri(1, 22)) + pad(ri(1, 30)),
        telefono: '+502 ' + pick(['3', '4', '5']) + ri(100, 999) + ' ' + ri(1000, 9999),
        email: nombre1 + '.' + ape1 + ri(1, 99) + '@' + pick(['gmail.com', 'hotmail.com', 'yahoo.com', 'outlook.com']),
        direccion: pick(['Zona 1', 'Zona 3', 'Zona 7', 'Zona 9', 'La Esperanza', 'Salcajá', 'Cantel', 'Olintepeque', 'San Mateo', 'Zunil']) + ', Ciudad ficticia',
        alergias: i % 6 === 2 ? pick(alergiasPosibles).slice() : [],
        antecedentes: i % 8 === 3 ? 'Hipertensión controlada.' : (i % 11 === 5 ? 'Diabetes tipo 2.' : ''),
        odontograma: odo, notas: notas, archivos: archivos,
        creadoEn: iso(creado, '10:00'), origen: 'panel'
      };
    });

    /* ---------------- Citas ---------------- */
    var citas = [];
    var ocupado = {};
    var sillones = config.panel.sillones;
    function slots(h, dur) { var p = h.split(':'); var m = +p[0] * 60 + +p[1]; var out = []; for (var x = m; x < m + dur; x += 30) out.push(x); return out; }
    function libre(f, h, dur, odo, sil) {
      var ss = slots(h, dur);
      if (ss[ss.length - 1] >= 18 * 60) return false;
      for (var i = 0; i < ss.length; i++) if (ocupado[f + 'o' + odo + ss[i]] || ocupado[f + 's' + sil + ss[i]]) return false;
      return true;
    }
    function marcar(f, h, dur, odo, sil) { slots(h, dur).forEach(function (x) { ocupado[f + 'o' + odo + x] = 1; ocupado[f + 's' + sil + x] = 1; }); }
    var horas = []; for (var hh = 8; hh < 17; hh++) { horas.push(pad(hh) + ':00'); horas.push(pad(hh) + ':30'); }
    var pesoServ = [0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 5, 6, 6, 7, 8, 9, 9, 6];
    var nCita = 0;
    var webNuevos = [
      ['Brenda Lisseth Coyoy', '+502 4789 1203', 'brenda.coyoy@gmail.com', 'Quisiera saber si atienden con seguro. Me duele una muela.'],
      ['Rodrigo Sic Pérez', '+502 5521 0098', 'rodrigo.sic@hotmail.com', 'Me interesa el blanqueamiento, ¿cuánto dura la sesión?']
    ];
    for (var off = -30; off <= 14; off++) {
      var d = dia(off);
      if (d.getDay() === 0) continue;
      var n = off === 0 ? 5 : (d.getDay() === 6 ? 1 : ri(1, 2));
      for (var c = 0; c < n && nCita < 62; c++) {
        var sv = servicios[pick(pesoServ)];
        var pac = pacientes[ri(0, pacientes.length - 1)];
        var odoIdx = sv.icono === 'ortodoncia' ? 1 : (sv.icono === 'pediatria' ? 2 : (sv.icono === 'endodoncia' || sv.icono === 'carillas' ? 3 : ri(0, 3)));
        var intentos = 0, h, sil;
        do { h = pick(d.getDay() === 6 ? horas.slice(0, 8) : horas); sil = ri(0, sillones.length - 1); intentos++; }
        while (!libre(ymd(d), h, sv.duracionMin, odoIdx, sil) && intentos < 40);
        if (intentos >= 40) continue;
        marcar(ymd(d), h, sv.duracionMin, odoIdx, sil);
        var estado;
        if (off < 0) { var r = rnd(); estado = r < 0.8 ? 'completada' : (r < 0.9 ? 'cancelada' : 'no_asistio'); }
        else if (off === 0) { estado = +h.split(':')[0] < 10 ? 'completada' : (rnd() < 0.7 ? 'confirmada' : 'pendiente'); }
        else { estado = rnd() < (off < 4 ? 0.65 : 0.35) ? 'confirmada' : 'pendiente'; }
        var origen = rnd() < 0.15 ? 'web' : 'panel';
        var creado = dia(off - ri(2, 12));
        nCita++;
        citas.push({
          id: 'cit_' + nCita,
          paciente: pac.nombre + ' ' + pac.apellido, pacienteId: pac.id,
          telefono: pac.telefono, email: pac.email,
          servicioId: sv.id, fecha: ymd(d), hora: h, duracionMin: sv.duracionMin,
          odontologoId: equipo[odoIdx].id, sillon: sillones[sil],
          mensaje: origen === 'web' ? pick(['Prefiero por la tarde si es posible.', 'Es mi primera vez en la clínica.', '', 'Tengo un poco de dolor.']) : '',
          notas: '', estado: estado, origen: origen,
          consumoAplicado: estado === 'completada',
          creadoEn: iso(creado, '09:' + pad(ri(0, 59)))
        });
      }
    }
    // Dos solicitudes web recientes, sin paciente registrado ni odontólogo asignado
    webNuevos.forEach(function (w, i) {
      nCita++;
      var sv = servicios[i === 0 ? 0 : 5];
      citas.push({
        id: 'cit_' + nCita, paciente: w[0], pacienteId: null, telefono: w[1], email: w[2],
        servicioId: sv.id, fecha: ymd(dia(2 + i * 3)), hora: i === 0 ? '10:00' : '15:30', duracionMin: sv.duracionMin,
        odontologoId: '', sillon: '', mensaje: w[3], notas: '', estado: 'pendiente', origen: 'web',
        consumoAplicado: false, creadoEn: iso(dia(-i), '0' + (7 + i) + ':45')
      });
    });

    /* ---------------- Pagos ---------------- */
    var pagos = [];
    var metodos = ['efectivo', 'efectivo', 'tarjeta', 'tarjeta', 'transferencia', 'deposito'];
    var nRec = 1000;
    function servById(id) { for (var i = 0; i < servicios.length; i++) if (servicios[i].id === id) return servicios[i]; }
    function addPago(fechaIso, pacId, sv, odoId, citaId, presId, monto, concepto) {
      nRec++;
      var precio = monto || sv.precioDesde;
      pagos.push({
        id: 'pag_' + nRec, numero: 'R-' + nRec, fecha: fechaIso, pacienteId: pacId, citaId: citaId || null,
        presupuestoId: presId || null, odontologoId: odoId,
        items: [{ servicioId: sv.id, descripcion: concepto || sv.nombre, cantidad: 1, precio: precio }],
        descuento: 0, total: precio, metodo: pick(metodos), referencia: '', usuario: 'Karla Pérez', anulado: false
      });
    }
    // Historial: 5 meses anteriores (sin cita asociada)
    for (var m = 5; m >= 1; m--) {
      var cant = 26 + (5 - m) * 3 + ri(0, 5);
      for (var q = 0; q < cant; q++) {
        var fd = new Date(hoy.getFullYear(), hoy.getMonth() - m, ri(1, 28));
        if (fd >= dia(-30)) continue; // el último mes lo cubren las citas
        var sv2 = servicios[pick([0, 1, 1, 1, 2, 2, 2, 3, 4, 4, 5, 9, 9, 8, 7])];
        var odo2 = sv2.icono === 'pediatria' ? equipo[2] : (sv2.icono === 'endodoncia' ? equipo[3] : pick(equipo));
        var mont = sv2.precioDesde >= 8000 ? Math.round(sv2.precioDesde / 4) : sv2.precioDesde + pick([0, 0, 0, 50, 100, 150]);
        addPago(iso(fd, pick(horas)), pick(pacientes).id, sv2, odo2.id, null, null, mont, sv2.precioDesde >= 8000 ? sv2.nombre + ' (abono)' : null);
      }
    }
    // Citas completadas
    citas.forEach(function (ct) {
      if (ct.estado !== 'completada') return;
      var sv = servById(ct.servicioId);
      var mont = sv.precioDesde >= 8000 ? Math.round(sv.precioDesde / 5) : sv.precioDesde + pick([0, 0, 50, 100]);
      addPago(iso(new Date(ct.fecha + 'T12:00:00'), ct.hora), ct.pacienteId, sv, ct.odontologoId, ct.id, null, mont, sv.precioDesde >= 8000 ? sv.nombre + ' (abono)' : null);
    });

    /* ---------------- Presupuestos ---------------- */
    var presupuestos = [];
    var presDef = [
      [0, 6, 'aceptado', 1, 8500, [3000, 1500]],
      [4, 7, 'aceptado', 0, 9500, [4000]],
      [9, 3, 'aceptado', 3, 2200 + 3000, [2200]],
      [12, 8, 'aceptado', 3, 3200 * 4, [5000, 2000]],
      [15, 6, 'aceptado', 1, 8500, [2500]],
      [20, 7, 'pendiente', 0, 9500, []],
      [25, 5, 'pendiente', 0, 1800, []],
      [30, 3, 'rechazado', 3, 2200, []]
    ];
    presDef.forEach(function (pd, i) {
      var pac = pacientes[pd[0]], sv = servicios[pd[1]];
      var f = dia(-ri(20, 75));
      var items = [{ servicioId: sv.id, descripcion: sv.nombre, cantidad: 1, precio: sv.precioDesde }];
      if (pd[4] !== sv.precioDesde) {
        if (sv.icono === 'carillas') items = [{ servicioId: sv.id, descripcion: sv.nombre + ' (4 piezas)', cantidad: 4, precio: 3200 }];
        else items.push({ servicioId: 'srv_9', descripcion: 'Corona de porcelana', cantidad: 1, precio: pd[4] - sv.precioDesde });
      }
      var pres = {
        id: 'pre_' + (i + 1), numero: 'P-' + (201 + i), pacienteId: pac.id, odontologoId: equipo[pd[3]].id,
        fecha: ymd(f), items: items, descuento: 0, total: pd[4], estado: pd[2],
        notas: pd[2] === 'aceptado' ? 'Plan de pagos acordado con el paciente.' : '', validoHasta: ymd(new Date(f.getTime() + 30 * 864e5))
      };
      presupuestos.push(pres);
      pd[5].forEach(function (monto, k) {
        var fp = new Date(f.getTime() + (k * 20 + 2) * 864e5);
        if (fp > hoy) fp = dia(-1);
        addPago(iso(fp, '11:00'), pac.id, sv, equipo[pd[3]].id, null, pres.id, monto, 'Abono a presupuesto ' + pres.numero);
      });
    });
    pagos.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    pagos.forEach(function (p, i) { p.numero = 'R-' + (1001 + i); p.id = 'pag_' + (1001 + i); });

    /* ---------------- Movimientos de inventario (consistentes) ---------------- */
    var eventos = {}; productos.forEach(function (p) { eventos[p.id] = []; });
    citas.forEach(function (ct) {
      if (ct.estado !== 'completada') return;
      var sv = servById(ct.servicioId);
      sv.insumos.forEach(function (it) {
        eventos[it.productoId].push({ fecha: iso(new Date(ct.fecha + 'T12:00:00'), ct.hora), tipo: 'salida', cantidad: it.cantidad, motivo: 'Consumo por cita: ' + sv.nombre, referencia: ct.id });
      });
    });
    // Orden de compra recibida hace 18 días
    var ordenRecibidaItems = [['DES-001', 200, 1.1], ['DES-003', 150, 0.75], ['DES-009', 300, 0.2], ['EST-001', 200, 0.55], ['HIG-004', 24, 14]];
    ordenRecibidaItems.forEach(function (it) {
      eventos[prdId(it[0])].push({ fecha: iso(dia(-18), '16:00'), tipo: 'entrada', cantidad: it[1], motivo: 'Recepción orden de compra OC-0041', referencia: 'oc_1' });
    });
    // Ajustes por conteo físico
    [['DES-006', -20, 'Conteo físico: vasos dañados por humedad'], ['INS-001', -2, 'Conteo físico: espejos extraviados'], ['ORT-003', 4, 'Conteo físico: sobrante encontrado']].forEach(function (a) {
      eventos[prdId(a[0])].push({ fecha: iso(dia(-9), '18:00'), tipo: 'ajuste', cantidad: a[1], motivo: a[2], referencia: '' });
    });
    var movimientos = []; var nMov = 0;
    productos.forEach(function (p) {
      var ev = eventos[p.id].sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
      var neto = 0;
      ev.forEach(function (e) { neto += e.tipo === 'salida' ? -e.cantidad : e.cantidad; });
      var inicial = Math.max(0, Math.ceil(p.stock - neto));
      var st = inicial;
      nMov++;
      movimientos.push({ id: 'mov_' + nMov, productoId: p.id, tipo: 'entrada', cantidad: inicial, stockAnterior: 0, stockResultante: inicial, motivo: 'Inventario inicial', referencia: '', lote: p.lote, usuario: 'Rosa Hernández', fecha: iso(dia(-45), '08:00') });
      ev.forEach(function (e) {
        var ant = st;
        st = Math.round((st + (e.tipo === 'salida' ? -e.cantidad : e.cantidad)) * 100) / 100;
        if (st < 0) st = 0;
        nMov++;
        movimientos.push({ id: 'mov_' + nMov, productoId: p.id, tipo: e.tipo, cantidad: e.cantidad, stockAnterior: ant, stockResultante: st, motivo: e.motivo, referencia: e.referencia, lote: p.lote, usuario: e.tipo === 'salida' ? 'Sistema' : 'Rosa Hernández', fecha: e.fecha });
      });
      p.stock = st;
    });
    movimientos.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });

    /* ---------------- Órdenes de compra ---------------- */
    function itemsOC(arr) { return arr.map(function (x) { return { productoId: prdId(x[0]), cantidad: x[1], costo: x[2] }; }); }
    function totalOC(items) { return items.reduce(function (s, x) { return s + x.cantidad * x.costo; }, 0); }
    var o1 = itemsOC(ordenRecibidaItems), o2 = itemsOC([['ORT-003', 40, 6], ['ORT-002', 20, 18]]), o3 = itemsOC([['CIR-003', 3, 1450], ['CIR-004', 2, 690]]);
    var ordenes = [
      { id: 'oc_1', numero: 'OC-0041', proveedorId: 'prv_4', fecha: ymd(dia(-21)), estado: 'recibida', items: o1, total: totalOC(o1), fechaRecepcion: ymd(dia(-18)), notas: 'Pedido mensual de desechables.' },
      { id: 'oc_2', numero: 'OC-0042', proveedorId: 'prv_3', fecha: ymd(dia(-3)), estado: 'enviada', items: o2, total: totalOC(o2), fechaRecepcion: '', notas: 'Confirmado por correo.' },
      { id: 'oc_3', numero: 'OC-0043', proveedorId: 'prv_5', fecha: ymd(dia(-1)), estado: 'borrador', items: o3, total: totalOC(o3), fechaRecepcion: '', notas: '' }
    ];

    /* ---------------- Testimonios, promociones, mensajes ---------------- */
    var testimonios = [
      ['Ana Lucía M.', 'Llevé a mis dos hijos con la Dra. Mariela y salieron felices. ¡Ya quieren regresar! Excelente paciencia y trato.', 5, true, 'Odontopediatría'],
      ['Carlos P.', 'Me hicieron una endodoncia sin nada de dolor. El Dr. Kevin explica todo muy bien. Totalmente recomendados.', 5, true, 'Endodoncia'],
      ['Gabriela M.', 'Terminé mi tratamiento de ortodoncia con el Dr. Luis y estoy encantada con mi sonrisa. Puntuales y muy profesionales.', 5, true, 'Ortodoncia'],
      ['Jorge Mario Q.', 'Atención de primera en la ciudad. Instalaciones limpias y modernas, y los precios son justos.', 5, true, 'Limpieza dental'],
      ['Isabel O.', 'Me colocaron un implante y el resultado es muy natural. Gracias al Dr. Andrés y a todo el equipo.', 5, true, 'Implante dental'],
      ['Fernando E.', 'Buena atención, solo tuve que esperar unos minutos más de lo previsto. Volvería sin duda.', 4, true, 'Evaluación'],
      ['Wendy I.', 'Hice mi cita por la página web y me confirmaron por WhatsApp en minutos. ¡Súper práctico!', 5, false, 'Blanqueamiento'],
      ['Pedro T.', 'Muy amables en recepción y me dieron facilidades de pago para mi tratamiento.', 4, false, 'Resinas']
    ].map(function (t, i) {
      return { id: 'tes_' + (i + 1), nombre: t[0], texto: t[1], estrellas: t[2], publicado: t[3], servicio: t[4], fecha: ymd(dia(-ri(3, 150))) };
    });
    var finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    var promociones = [
      { id: 'pro_1', titulo: 'Limpieza + evaluación', descripcion: 'Limpieza dental profunda con evaluación completa y aplicación de flúor por un precio especial.', descuento: 20, vigenteHasta: ymd(finMes), activa: true },
      { id: 'pro_2', titulo: 'Blanqueamiento de temporada', descripcion: 'Luce tu mejor sonrisa estas fiestas: blanqueamiento en consultorio con 15% de descuento.', descuento: 15, vigenteHasta: ymd(dia(25)), activa: true },
      { id: 'pro_3', titulo: 'Regreso a clases', descripcion: 'Chequeo dental para niños con sellantes incluidos.', descuento: 10, vigenteHasta: ymd(dia(-40)), activa: false }
    ];
    var mensajes = [
      ['Brenda Coyoy', 'brenda.coyoy@gmail.com', '+502 4789 1203', '¿Atienden con seguro médico? Tengo seguro con una aseguradora local y quisiera saber si lo aceptan.', 0, '08:15', false],
      ['Luis Alberto Tay', 'luis.tay@outlook.com', '+502 3012 4455', 'Buenas tardes, ¿cuál es el precio de los brackets estéticos? Gracias.', -1, '16:40', false],
      ['Marta Julia Son', 'mjson@yahoo.com', '+502 5590 2231', 'Quisiera cotizar 2 implantes dentales y saber si tienen planes de financiamiento.', -2, '11:05', false],
      ['Ricardo Escobar', 'ricardo.escobar23@gmail.com', '+502 4123 8890', 'Necesito una constancia de mi tratamiento para mi trabajo. ¿La puedo recoger el sábado?', -4, '09:30', true],
      ['Claudia Pérez', 'claudia.p@hotmail.com', '+502 5876 1122', '¿Tienen disponibilidad para niños de 4 años el próximo sábado por la mañana?', -6, '19:12', true],
      ['Henry Morales', 'hmorales@gmail.com', '', 'Felicitaciones por el excelente servicio, mi mamá quedó muy contenta con su prótesis.', -9, '13:22', true],
      ['Sonia Batz', 'sonia.batz@gmail.com', '+502 3344 5566', '¿Hacen limpiezas los domingos? Solo tengo ese día libre.', -12, '10:00', true],
      ['Esteban Galindo', 'egalindo@outlook.com', '+502 4455 6677', 'Quisiera reprogramar mi cita del jueves, ¿me pueden llamar?', -15, '17:45', true]
    ].map(function (m, i) {
      return { id: 'msg_' + (i + 1), nombre: m[0], email: m[1], telefono: m[2], mensaje: m[3], creadoEn: iso(dia(m[4]), m[5]), leido: m[6] };
    });

    /* ---------------- Cierres de caja ---------------- */
    var cierres = [];
    for (var cd = 1; cd <= 6; cd++) {
      var fdia = dia(-cd);
      if (fdia.getDay() === 0) continue;
      var f = ymd(fdia);
      var tot = { efectivo: 0, tarjeta: 0, transferencia: 0, deposito: 0 };
      pagos.forEach(function (p) { if (ymd(new Date(p.fecha)) === f) tot[p.metodo] += p.total; });
      var sistema = tot.efectivo + tot.tarjeta + tot.transferencia + tot.deposito;
      var dif = cd === 3 ? -20 : 0;
      cierres.push({ id: 'cie_' + cd, fecha: f, totales: tot, totalSistema: sistema, efectivoEsperado: tot.efectivo, efectivoContado: tot.efectivo + dif, diferencia: dif, fondoInicial: 500, usuario: 'Karla Pérez', notas: dif ? 'Faltante de Q20 por cambio mal entregado.' : '', creadoEn: iso(fdia, '18:10') });
    }

    return {
      version: 1,
      creadoEn: new Date().toISOString(),
      config: config,
      servicios: servicios,
      equipo: equipo,
      testimonios: testimonios,
      promociones: promociones,
      citas: citas,
      mensajes: mensajes,
      pacientes: pacientes,
      productos: productos,
      movimientos: movimientos,
      proveedores: proveedores,
      ordenes: ordenes,
      pagos: pagos,
      presupuestos: presupuestos,
      cierres: cierres,
      usuarios: usuarios
    };
  }

  global.ClinicaSeed = { generar: generar };
})(window);
