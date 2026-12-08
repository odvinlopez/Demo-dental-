/* Versión pública de demostración: clínica ficticia.
   Sobrescribe los datos de contacto y desactiva WhatsApp, teléfono y correo. */
(function () {
  var S = window.ClinicaStore;
  if (S) try {
    var c = S.getConfig() || {};
    S.setConfig({
      nombre: 'Clínica Los Hermanos', whatsapp: '50200000000', telefono: '+502 0000 0000', email: 'demo@example.com',
      direccion: 'Dirección de ejemplo, zona 1', ciudad: 'Ciudad ficticia', mapaUrl: '#ubicaciones',
      redes: { facebook: '#', instagram: '#', tiktok: '' },
      sobreNosotros: 'Nacimos con una idea simple: que ir al dentista se sienta como visitar a la familia. Atendemos a niños, jóvenes y adultos con un equipo de especialistas y un trato cercano. (Clínica ficticia de demostración.)',
      hero: Object.assign({}, c.hero, { subtitulo: 'Odontología integral: prevención, estética y rehabilitación con la calidez de una clínica familiar y tecnología moderna.' })
    });
  } catch (e) {}
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-msg], a[href^="tel:"], a[href^="mailto:"]');
    if (!a) return;
    e.preventDefault();
    var n = document.getElementById('notita'); if (!n) return;
    n.textContent = 'Demo: WhatsApp, teléfono y correo están desactivados en este sitio de ejemplo.';
    n.classList.add('v'); clearTimeout(n._t); n._t = setTimeout(function () { n.classList.remove('v'); }, 3200);
  }, true);
})();
