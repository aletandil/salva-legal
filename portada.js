// La portada y la página para comercios: entradas al hacer scroll, el precio
// que se tacha y la reserva del teléfono (que termina en el ticket), los QR
// de las pantallitas, la cabecera que gana borde al bajar, el menú del
// teléfono, el recorrido de "Cómo funciona", la sección del menú en la que
// estás, y los botones del App Store y de Play.
//
// Nada de esto es necesario para leer la página: sin JS, todo está visible
// desde el principio (el CSS sólo esconde con `.js`), y con "reducir
// movimiento" el CSS no anima nada aunque este archivo marque las clases.
(function () {
  'use strict';

  // ----- App Store -----
  // Los botones vienen como links reales a la ficha, para que anden sin
  // JavaScript (antes eran <span> que este archivo convertía, y sin JS no
  // llevaban a ningún lado). La URL de verdad vive en tiendas.js, que se
  // carga antes que este archivo: si cambia, acá se pone la nueva. Si
  // tiendas.js la deja vacía, quedan como "Próximamente", sin `href`.
  // `undefined` es que tiendas.js no cargó: quedan los links del HTML, que
  // ya traen la dirección. Vacía a propósito sí es "Próximamente".
  var appStore = typeof window.SALVA_APP_STORE === 'string'
    ? window.SALVA_APP_STORE.trim() : null;
  document.querySelectorAll('[data-app-store]').forEach(function (el) {
    if (appStore === null) return;
    if (/^https:\/\/apps\.apple\.com\//.test(appStore)) {
      el.href = appStore;
    } else {
      el.removeAttribute('href');
      el.setAttribute('aria-disabled', 'true');
      el.querySelector('small').textContent = 'Próximamente en';
    }
  });

  // ----- Google Play -----
  // Los botones traen en el `referrer` que vinieron del sitio
  // (`utm_source=sitio`, `utm_medium` la página). Si la página se abrió
  // con UTM propias —la bio de Instagram, una nota, una campaña—, van ésas,
  // que son el dato más fino (docs/features/origen-de-las-cuentas.md en el
  // repo de la app). Sólo con la forma esperada: vienen de afuera.
  (function () {
    var q = new URLSearchParams(location.search), del = {};
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      var v = (q.get(k) || '').trim().toLowerCase();
      var largo = k === 'utm_campaign' ? 60 : 40;
      if (new RegExp('^[a-z0-9_.-]{1,' + largo + '}$').test(v)) del[k] = v;
    });
    if (!del.utm_source && !del.utm_medium && !del.utm_campaign) return;
    document.querySelectorAll('a[href^="https://play.google.com/store/apps/details?id=com.oportia.salva"]')
      .forEach(function (a) {
        var u = new URL(a.href);
        var propio = new URLSearchParams(u.searchParams.get('referrer') || '');
        var partes = ['utm_source=' + (del.utm_source || propio.get('utm_source') || 'sitio')];
        var medio = del.utm_medium || propio.get('utm_medium');
        if (medio) partes.push('utm_medium=' + medio);
        if (del.utm_campaign) partes.push('utm_campaign=' + del.utm_campaign);
        u.searchParams.set('referrer', partes.join('&'));
        a.href = u.toString();
      });
  })();

  // ofertas.js (la lista de ciudades y el formulario de alta) y la lista
  // de ciudades se piden un rato después de cargar la página, o antes si
  // alguien toca el selector o el formulario. Pedidos enseguida, Lighthouse
  // los contaba como parte de lo que tarda en verse el título del hero (que
  // entra animado y termina después de que salen) y lo daba 0,7 s más
  // tarde, aunque en el teléfono no cambiaba nada. Una sola vez para los dos.
  var ofertas = null;
  var pedir = null;
  function conOfertas(hacer) {
    if (!ofertas) {
      ofertas = new Promise(function (listo) {
        pedir = function () {
          if (!pedir) return;
          pedir = null;
          var s = document.createElement('script');
          s.src = 'ofertas.js';
          s.onload = function () { listo(window.SalvaOfertas || null); };
          s.onerror = function () { listo(null); };
          document.head.appendChild(s);
        };
        var despues = function () { setTimeout(function () { if (pedir) pedir(); }, 1500); };
        if (document.readyState === 'complete') despues();
        else window.addEventListener('load', despues);
        ['elegir-ciudad', 'quiero-sumarme'].forEach(function (id) {
          var el = document.getElementById(id);
          if (!el) return;
          ['pointerdown', 'focusin'].forEach(function (ev) {
            el.addEventListener(ev, function () { if (pedir) pedir(); }, { once: true });
          });
        });
      });
    }
    ofertas.then(hacer);
  }

  // ----- ¿En qué ciudad estás? -----
  // Las ciudades salen de la base (ofertas.js, `ciudadesParaElegir`): las
  // que tienen locales primero y, en otro grupo, las que todavía no. Nada
  // escrito acá: la ciudad nueva aparece sola el día que se abre. Si la
  // lista no llega, queda el link a /hoy, que la arma ella misma.
  conOfertas(function (S) {
    var form = document.getElementById('elegir-ciudad');
    if (!form) return;
    var fila = form.querySelector('.elegir-fila');
    var select = form.querySelector('select');
    var sinCiudades = function () {
      // Si la persona ya había llegado al selector con el teclado, esconder
      // la fila le dejaba el foco en el body y tenía que empezar de nuevo.
      var teniaElFoco = fila.contains(document.activeElement);
      fila.classList.add('sin-ciudades');
      if (teniaElFoco) form.querySelector('.ver-hoy').focus();
    };
    if (!S || !S.ciudadesParaElegir) return sinCiudades();
    S.ciudadesParaElegir().then(function (ciudades) {
      if (!ciudades.length) return sinCiudades();
      select.options[0].textContent = 'Elegí tu ciudad';
      var grupos = [
        { etiqueta: 'Con comercios', lista: ciudades.filter(function (c) { return c.conLocales; }) },
        { etiqueta: 'Todavía sin comercios', lista: ciudades.filter(function (c) { return !c.conLocales; }) }
      ];
      grupos.forEach(function (g) {
        if (!g.lista.length) return;
        var og = document.createElement('optgroup');
        og.label = g.etiqueta;
        g.lista.forEach(function (c) {
          var o = document.createElement('option');
          o.value = c.slug;
          o.textContent = c.nombre;
          og.appendChild(o);
        });
        select.appendChild(og);
      });
      // Con una sola que tiene locales, ya elegida: es casi seguro la de
      // quien llegó.
      if (grupos[0].lista.length === 1) select.value = grupos[0].lista[0].slug;
    }).catch(sinCiudades);
    // A la dirección linda (`/hoy/<slug>`), no a `hoy?ciudad=`: es la que se
    // comparte y la que Google tiene como la de la página.
    form.addEventListener('submit', function (e) {
      if (!/^[a-z0-9-]{1,60}$/.test(select.value)) return;
      e.preventDefault();
      location.href = '/hoy/' + select.value;
    });
  });

  // ----- «Quiero sumar mi local» (para-comercios.html) -----
  // Sin JavaScript no se ve (el CSS lo muestra con `.js`): no habría cómo
  // mandarlo, y quedan el WhatsApp y el mail de la sección. Cada no de la
  // base tiene su texto, junto al campo que hay que corregir.
  (function () {
    var caja = document.getElementById('quiero-sumarme');
    if (!caja) return;
    var form = caja.querySelector('form');
    var error = caja.querySelector('.pedir-alta-error');
    var listo = caja.querySelector('.pedir-alta-listo');
    var boton = form.querySelector('button[type="submit"]');

    // Las ciudades de Oportia como sugerencia; se puede escribir cualquiera.
    conOfertas(function (S) {
      if (!S || !S.ciudadesParaElegir) return;
      S.ciudadesParaElegir().then(function (ciudades) {
        var lista = document.getElementById('alta-ciudades');
        ciudades.forEach(function (c) {
          var o = document.createElement('option');
          o.value = c.nombre;
          lista.appendChild(o);
        });
      }, function () {});
    });

    var WHATSAPP = 'https://wa.me/5492494679737?text=Hola%2C%20quiero%20sumar%20mi%20local%20a%20Oportia.';
    // marcar() agrega siempre "Escribinos por WhatsApp" al final: un texto
    // que ya lo decía salía con la frase dos veces seguidas.
    var textos = {
      nombre_invalido: ['nombre', 'Escribí el nombre del local.'],
      rubro_invalido: ['rubro', 'Contanos qué vende tu local: panadería, almacén…'],
      ciudad_invalida: ['ciudad', 'Escribí la ciudad del local.'],
      telefono_invalido: ['telefono', 'Revisá el WhatsApp: con característica, sin el 0 ni el 15. Por ejemplo, 249 467-9737.'],
      mail_invalido: ['mail', 'Revisá el mail, o dejalo vacío: es opcional.'],
      demasiados_pedidos: [null, 'Llegaron muchos pedidos en un rato. Probá de nuevo en una hora.'],
      sin_conexion: [null, 'No pudimos mandarlo: revisá la conexión y probá de nuevo.']
    };

    function marcar(campo, texto) {
      form.querySelectorAll('[aria-invalid]').forEach(function (el) {
        el.removeAttribute('aria-invalid');
        el.removeAttribute('aria-describedby');
      });
      if (!texto) { error.hidden = true; return; }
      error.id = 'alta-error';
      error.innerHTML = texto +
        ' <a href="' + WHATSAPP + '">Escribinos por WhatsApp</a>.';
      error.hidden = false;
      var el = campo && form.elements[campo];
      if (el) {
        el.setAttribute('aria-invalid', 'true');
        el.setAttribute('aria-describedby', 'alta-error');
        el.focus();
      }
    }

    // Lo mismo que mira la base, para no hacer un viaje por algo obvio. La
    // regla de verdad es la de la base: si acá pasa y allá no, se dice
    // con su clave.
    function revisar(d) {
      if (d.nombre.length < 2) return 'nombre_invalido';
      if (d.rubro.length < 2) return 'rubro_invalido';
      if (d.ciudad.length < 2) return 'ciudad_invalida';
      if (!/^\+?[0-9]{8,15}$/.test(d.telefono.replace(/[\s().\/-]/g, ''))) return 'telefono_invalido';
      if (d.mail && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.mail)) return 'mail_invalido';
      return null;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (boton.disabled) return;
      var v = function (n) { return (form.elements[n].value || '').trim(); };
      var d = {
        nombre: v('nombre'), rubro: v('rubro'), ciudad: v('ciudad'),
        telefono: v('telefono'), mail: v('mail'), trampa: v('web')
      };
      var mal = revisar(d);
      if (mal) { marcar(textos[mal][0], textos[mal][1]); return; }
      marcar(null, null);
      boton.disabled = true;
      boton.textContent = 'Mandando…';
      new Promise(function (ya) { conOfertas(ya); if (pedir) pedir(); }).then(function (S) {
        return S && S.quieroSumarMiLocal ? S.quieroSumarMiLocal(d) : Promise.reject('sin_conexion');
      }).then(function () {
        form.hidden = true;
        listo.hidden = false;
        listo.focus();
      }, function (clave) {
        var t = textos[clave] || [null, 'Algo salió mal y no se mandó. Probá de nuevo en un rato.'];
        marcar(t[0], t[1]);
      }).then(function () {
        boton.disabled = false;
        boton.textContent = 'Quiero sumar mi local';
      });
    });
  })();

  // ----- Los QR de las pantallitas -----
  // Un QR de mentira pero con cara de QR: los tres cuadrados de las esquinas,
  // las líneas de sincronía y el resto salpicado a partir del código, así
  // cada ticket tiene el suyo y sale igual en cada visita. No se puede
  // escanear, y no hace falta: es un dibujo. Sin JS queda el ícono de QR.
  function dibujarQr(el) {
    var texto = el.getAttribute('data-qr') || 'SALVA';
    var semilla = 7;
    for (var k = 0; k < texto.length; k++) semilla = (semilla * 31 + texto.charCodeAt(k)) >>> 0;
    function azar() { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; }
    var n = 25, d = '';
    function enEsquina(x, y) { return (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9); }
    function ojo(x, y) { d += 'M' + x + ' ' + y + 'h7v7h-7zM' + (x + 1) + ' ' + (y + 1) + 'v5h5v-5zM' + (x + 2) + ' ' + (y + 2) + 'h3v3h-3z'; }
    ojo(0, 0); ojo(n - 7, 0); ojo(0, n - 7);
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (enEsquina(x, y)) continue;
        var lleno = (x === 6 || y === 6) ? (x + y) % 2 === 0 : azar() < 0.48;
        if (lleno) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      }
    }
    el.innerHTML = '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="' + d + '"/></svg>';
  }
  document.querySelectorAll('[data-qr]').forEach(dibujarQr);

  var mueve = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ----- Cabecera -----
  var cabecera = document.getElementById('cabecera');
  if (!cabecera) return;
  function borde() { cabecera.classList.toggle('con-borde', window.scrollY > 8); }
  window.addEventListener('scroll', borde, { passive: true });
  borde();

  // ----- Menú del teléfono -----
  // Se cierra al elegir una sección, con Escape y al tocar afuera: es un
  // atajo, no un lugar donde quedarse.
  var botonMenu = cabecera.querySelector('.boton-menu');
  function menu(abrir) {
    cabecera.classList.toggle('abierta', abrir);
    botonMenu.setAttribute('aria-expanded', String(abrir));
  }
  if (botonMenu) {
    botonMenu.addEventListener('click', function () { menu(!cabecera.classList.contains('abierta')); });
    cabecera.querySelectorAll('.menu a').forEach(function (a) {
      a.addEventListener('click', function () { menu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && cabecera.classList.contains('abierta')) { menu(false); botonMenu.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!cabecera.contains(e.target)) menu(false);
    });
  }

  // ----- Recorrido de "Cómo funciona" -----
  // Se llena según cuánto de la lista ya pasó por la mitad baja de la
  // pantalla; un paso se marca cuando la barra llega a él.
  var pasos = document.querySelector('.pasos');
  var recorrido = document.querySelector('.recorrido');
  var itemsPaso = pasos ? pasos.querySelectorAll('.paso') : [];
  var pendiente = false;
  function avanzar() {
    pendiente = false;
    var r = pasos.getBoundingClientRect();
    var avance = Math.min(1, Math.max(0, (window.innerHeight * 0.8 - r.top) / r.height));
    if (recorrido) recorrido.style.setProperty('--avance', avance.toFixed(3));
    itemsPaso.forEach(function (paso, i) {
      var p = paso.getBoundingClientRect();
      paso.classList.toggle('hecho', p.top + p.height * 0.5 < window.innerHeight * 0.8 && avance > i / itemsPaso.length);
    });
  }
  if (pasos) {
    window.addEventListener('scroll', function () {
      if (!pendiente) { pendiente = true; requestAnimationFrame(avanzar); }
    }, { passive: true });
    avanzar();
  }

  // ----- Entradas -----
  var entradas = document.querySelectorAll('[data-entrada]');
  var tachables = document.querySelectorAll('[data-tachar]');

  // Después del tachado, en el teléfono alguien reserva: sale la
  // confirmación, queda una menos y sube el ticket con el QR. Con "reducir
  // movimiento" el teléfono se queda en el listado: el ticket sólo tiene
  // sentido como el final de algo que se movió.
  function tachar(el, demora) {
    setTimeout(function () {
      el.classList.add('tachado');
      var telefono = el.closest('.telefono');
      if (!telefono) return;
      setTimeout(function () { telefono.classList.add('reservado'); }, 1700);
      if (mueve) setTimeout(function () { telefono.classList.add('con-ticket'); }, 3900);
    }, demora);
  }

  // ----- Sección del menú en la que estás -----
  var enlaces = {};
  cabecera.querySelectorAll('.menu a[href^="#"]').forEach(function (a) { enlaces[a.getAttribute('href').slice(1)] = a; });

  if (!('IntersectionObserver' in window)) {
    entradas.forEach(function (el) { el.classList.add('visible'); });
    tachables.forEach(function (el) { el.classList.add('tachado'); });
    return;
  }

  var observador = new IntersectionObserver(function (vistos) {
    vistos.forEach(function (v) {
      if (!v.isIntersecting) return;
      v.target.classList.add('visible');
      observador.unobserve(v.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  entradas.forEach(function (el) { observador.observe(el); });

  // El precio viejo se tacha cuando ya se lo vio un momento: si se tacha
  // mientras todavía está entrando, nadie llega a ver que había otro precio.
  var tachador = new IntersectionObserver(function (vistos) {
    vistos.forEach(function (v) {
      if (!v.isIntersecting) return;
      tachar(v.target, 1300);
      tachador.unobserve(v.target);
    });
  }, { threshold: 0.6 });
  tachables.forEach(function (el) { tachador.observe(el); });

  var espia = new IntersectionObserver(function (vistos) {
    vistos.forEach(function (v) {
      var a = enlaces[v.target.id];
      if (!a) return;
      if (v.isIntersecting) {
        Object.keys(enlaces).forEach(function (k) { enlaces[k].removeAttribute('aria-current'); });
        a.setAttribute('aria-current', 'true');
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(enlaces).forEach(function (id) {
    var seccion = document.getElementById(id);
    if (seccion) espia.observe(seccion);
  });
})();
