// Lo que comparten hoy.html y comercio.html: cómo se dibuja una oferta y un
// local, los links a las tiendas y el pedido a la base.
//
// El HTML de las listas lo arma también, del lado del servidor, la Edge
// Function `compartir` (supabase/functions/compartir/contenido.ts en el
// repo de la app), y el Worker de Cloudflare lo pone en la página antes de
// que llegue: así Google lee las ofertas sin correr JavaScript, y quien
// abre el link las ve sin esperar. Este archivo arma exactamente el mismo
// HTML para cuando la página llega sin él (el Worker no contestó, o se
// abre desde la compu sin Cloudflare). Hay una copia en la app, en
// `supabase/functions/compartir/testdata/`, y un test que compara las dos
// salidas: si se cambia acá, se copia allá.
//
// Se arma texto y no nodos para poder comparar. Todo lo que viene de la
// base pasa por `escapar`: el título y el nombre del local los escribe el
// comercio.
(function (global) {
  'use strict';

  var ZONA = 'America/Argentina/Buenos_Aires';
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var PAQUETE = 'com.oportia.salva';

  function escapar(t) {
    return String(t)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // A la argentina, como en la app: "$ 4.000", y con centavos si los tiene
  // ("$ 2.999,50"). Igual que `plata` de la función (vista.ts): redondear
  // acá hacía que la lista dijera "$ 3.000" y la oferta, en la app y en la
  // vista previa, "$ 2.999,50". Se cuenta en centavos enteros para que
  // 0,1 + 0,2 no deje un ",30000001". Los puntos a mano: no todos los
  // navegadores traen `es-AR`.
  function plata(n) {
    var centavos = Math.round(Number(n == null ? 0 : n) * 100);
    var abs = Math.abs(centavos);
    var miles = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var resto = abs % 100;
    var numero = resto === 0 ? miles : miles + ',' + (resto < 10 ? '0' : '') + resto;
    return (centavos < 0 ? '-' : '') + '$ ' + numero;
  }

  // El "desde" de la ciudad: por unidad y, si no hay, por kilo con "/kg"
  // (7420). El mismo que `desdeDe` de la función.
  function desdeDe(fila) {
    if (fila.precio_desde != null) return plata(fila.precio_desde);
    if (fila.precio_desde_kilo != null) return plata(fila.precio_desde_kilo) + '/kg';
    return null;
  }

  // Lo que queda: por kilo, en kilos (la base lo guarda en pasos, 1150):
  // "Quedan 6" de una oferta de a 500 g eran 3 kg. Lo usa también
  // oferta.html, que decía los pasos crudos ("Quedan 6", "Queda 1" por
  // 500 g): por eso va exportado y no copiado allá.
  function quedanDe(o) {
    var n = Number(o.quedan || 0);
    var paso = Number(o.gramos || 0);
    if (o.vende_por === 'kilo' && paso > 0) {
      return 'Quedan ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n * paso / 1000) + ' kg';
    }
    return n === 1 ? 'Queda 1' : 'Quedan ' + n;
  }

  // Por kilo (1150), el precio del kilo con "/kg", como la app.
  function precioDe(o, campo) {
    var gramos = Number(o.gramos || 0);
    if (o.vende_por === 'kilo' && gramos > 0) return plata(Number(o[campo] || 0) * 1000 / gramos) + '/kg';
    return plata(o[campo]);
  }

  // La hora en Tandil, sin depender del idioma del navegador.
  function enTandil(iso) {
    var p = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA, year: 'numeric', month: 'numeric', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
    var semana = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
    return { dia: DIAS[semana], fecha: p.day + '/' + p.month, hora: p.hour + ':' + p.minute };
  }

  // "hoy", "mañana" o "el viernes 21/11".
  function cuando(iso, ahora) {
    var d = enTandil(iso);
    if (d.fecha === enTandil(ahora.toISOString()).fecha) return 'hoy';
    if (d.fecha === enTandil(new Date(ahora.getTime() + 864e5).toISOString()).fecha) return 'mañana';
    return 'el ' + d.dia + ' ' + d.fecha;
  }

  // Si cierra de madrugada, el día de antes: un local que cierra a la 1
  // cierra "el sábado", como en la app.
  function retiro(o, ahora) {
    if (!o.retiro_desde || !o.retiro_hasta) return null;
    var desde = new Date(o.retiro_desde), hasta = o.retiro_hasta, t;
    if (o.retiro_en_horario_del_local) {
      var pared = Number(enTandil(hasta).hora.slice(0, 2)) < 6
        ? new Date(new Date(hasta).getTime() - 6 * 3600000).toISOString()
        : hasta;
      t = 'en el horario del local, hasta ' + cuando(pared, ahora);
    } else if (desde <= ahora) {
      t = 'hasta ' + cuando(hasta, ahora) + ' a las ' + enTandil(hasta).hora;
    } else if (cuando(o.retiro_desde, ahora) === cuando(hasta, ahora)) {
      t = cuando(o.retiro_desde, ahora) + ' de ' + enTandil(o.retiro_desde).hora + ' a ' + enTandil(hasta).hora;
    } else {
      t = cuando(o.retiro_desde, ahora) + ' ' + enTandil(o.retiro_desde).hora + ' a ' +
        cuando(hasta, ahora) + ' ' + enTandil(hasta).hora;
    }
    return capital(t);
  }

  function cuantas(n) { return n === 1 ? '1 oferta' : n + ' ofertas'; }
  function inicial(nombre) { return (String(nombre).trim().charAt(0) || 'S').toUpperCase(); }

  // Las fotos de ejemplo de la app tienen copia en img/generica/.
  function fotoDeEjemplo(sitio, archivo) {
    return archivo && /^[a-z0-9_]{1,40}\.jpg$/.test(archivo) ? sitio + '/img/generica/' + archivo : null;
  }

  // Una foto del Storage con el tamaño en que se ve (`width` y `height`),
  // para que la página no salte cuando llega. Va la original: achicarla con
  // las transformaciones de Supabase se cobra por imagen, y el dueño decidió
  // no usarla (2026-12-21). Sólo para direcciones que ya pasaron por
  // `fotoPublica`; las de ejemplo (del sitio) salen sólo con `src`. La misma
  // que `atributosDeFoto` de la función (vista.ts).
  var PUBLICO = '/storage/v1/object/public/';
  var ANCHO_DE_TARJETA = 400, ALTO_DE_TARJETA = 250, AVATAR = 48, AVATAR_GRANDE = 76;

  function atributosDeFoto(url, ancho, alto) {
    if (url.indexOf(PUBLICO) < 0) return 'src="' + escapar(url) + '"';
    return 'src="' + escapar(url) + '" width="' + ancho + '" height="' + alto + '"';
  }


  // Una ciudad sin locales (próxima, o abierta sin ninguno todavía): falta
  // el primero, y quien tiene uno tiene adónde ir.
  function ciudadConLocales(fila) {
    if (!fila.ciudad.disponible) return false;
    return fila.locales === undefined || fila.locales.length > 0;
  }

  function sinComercios(ciudad) {
    return '<div class="tarjeta vacia sin-comercios"><p><strong>Todavía no hay comercios en ' + escapar(ciudad) +
      '.</strong></p><p>¿Tenés uno? <a href="/para-comercios.html#sumate">Sumalo a Oportia</a>: publicás lo que tiene ' +
      'vencimiento y lo vendés en vez de perderlo.</p></div>';
  }

  function tarjetaDeOferta(o, sitio, ahora, fotoPublica) {
    var agotada = o.agotada === true;
    var ejemplo = fotoDeEjemplo(sitio, o.foto_ilustrativa);
    var foto = o.foto && fotoPublica(o.foto)
      ? o.foto
      : ejemplo || (o.foto_del_comercio && fotoPublica(o.foto_del_comercio) ? o.foto_del_comercio : null);
    var p = [];
    p.push('<li class="oferta' + (agotada ? ' agotada' : '') + '">');
    p.push('<a href="/oferta.html?id=' + escapar(o.id || '') + '">');
    p.push('<div class="foto">');
    p.push(foto
      ? '<img ' + atributosDeFoto(foto, ANCHO_DE_TARJETA, ALTO_DE_TARJETA) + ' alt="" loading="lazy">'
      : '<div class="rubro">' + escapar(o.rubro || 'Oportia') + '</div>');
    if (foto && foto === ejemplo) p.push('<span class="ilustrativa">Foto ilustrativa</span>');
    // Topado en 99, como la app y la vista previa: toda oferta cobra algo,
    // y la base redondea $ 400 sobre $ 100.000 a 100, que se lee "gratis".
    if ((o.descuento || 0) > 0 && !agotada) p.push('<span class="descuento">\u2212' + Math.min(o.descuento, 99) + '%</span>');
    p.push('</div>');
    p.push('<div class="cuerpo">');
    p.push('<h3>' + escapar(o.titulo || '') + '</h3>');
    p.push('<p class="local">' + escapar(o.comercio || '') + (o.direccion ? ' · ' + escapar(o.direccion) : '') + '</p>');
    // Con variantes, el de la más barata (6821): "desde", como la app.
    var desde = o.con_variantes === true ? 'desde ' : '';
    p.push('<div class="precios"><span class="precio">' + escapar(desde + precioDe(o, 'precio')) + '</span>');
    if (Number(o.precio_original) > Number(o.precio)) {
      p.push('<span class="antes">' + escapar(precioDe(o, 'precio_original')) + '</span>');
    }
    p.push('</div>');
    var r = retiro(o, ahora);
    if (r) p.push('<span class="retiro">' + escapar(r) + '</span>');
    p.push('<p class="estado">' + (agotada ? 'Agotada por ahora' : escapar(quedanDe(o))) + '</p>');
    p.push('</div></a></li>');
    return p.join('');
  }

  function filaDeLocal(l, fotoPublica) {
    var avatar = l.foto && fotoPublica(l.foto)
      ? '<img class="avatar" ' + atributosDeFoto(l.foto, AVATAR, AVATAR) + ' alt="" loading="lazy">'
      : '<span class="avatar" aria-hidden="true">' + escapar(inicial(l.nombre)) + '</span>';
    var detalle = [l.rubro, l.direccion].filter(Boolean).join(' · ');
    return '<li><a href="/comercio.html?id=' + escapar(l.id) + '">' + avatar +
      '<span class="datos"><strong>' + escapar(l.nombre) + '</strong>' +
      (detalle ? '<span class="tenue">' + escapar(detalle) + '</span>' : '') +
      '</span>' +
      (l.ofertas > 0 ? '<span class="cuantas">' + escapar(cuantas(l.ofertas)) + '</span>' : '') +
      '</a></li>';
  }

  function contenidoDeCiudad(fila, sitio, ahora, fotoPublica) {
    var c = fila.ciudad;
    var t = enTandil(ahora.toISOString());
    var hoy = capital(t.dia + ' ' + t.fecha);
    var html = ['<div class="servido" data-ciudad="' + escapar(c.slug) + '">'];
    if (!c.disponible) {
      html.push(
        '<header class="portada"><p class="antetitulo">Próximamente</p>' +
        '<h1>Oportia está por llegar a ' + escapar(c.nombre) + '</h1>' +
        '<p class="resumen">Anotate en la app y te avisamos el día que abre. Cuantos más se ' +
        'anoten, antes llegamos.</p></header>',
        sinComercios(c.nombre),
        '</div>');
      return html.join('\n');
    }
    var n = Number(fila.total) || 0;
    var locales = fila.locales || [];
    var desde = n > 0 ? desdeDe(fila) : null;
    if (!ciudadConLocales(fila)) {
      html.push(
        '<header class="portada"><p class="antetitulo">' + escapar(hoy) + '</p>' +
        '<h1>Las ofertas de hoy en ' + escapar(c.nombre) + '</h1>' +
        '<p class="resumen">Los comercios publican lo que tiene vencimiento, casi siempre cerca del ' +
        'cierre.</p></header>',
        sinComercios(c.nombre),
        '</div>');
      return html.join('\n');
    }
    // "de 2 locales": los que tienen algo en la lista, como la vista previa.
    var conOfertas = {};
    fila.ofertas.forEach(function (o) { conOfertas[o.comercio_id] = true; });
    var k = Object.keys(conOfertas).length;
    var resumen = n > 0
      ? capital(cuantas(n)) + ' de ' + (k === 1 ? '1 local' : k + ' locales') +
        (desde ? ', desde ' + desde : '') + '. Reservá en la app y retirá en el local.'
      : 'Los comercios publican lo que tiene vencimiento, casi siempre cerca del cierre.';
    html.push(
      '<header class="portada"><p class="antetitulo">' + escapar(hoy) + '</p>' +
      '<h1>Las ofertas de hoy en ' + escapar(c.nombre) + '</h1>' +
      '<p class="resumen">' + escapar(resumen) + '</p></header>');
    html.push('<section class="seccion" aria-labelledby="t-ofertas">');
    html.push('<h2 id="t-ofertas">Para reservar hoy</h2>');
    if (fila.ofertas.length) {
      html.push('<ul class="grilla">' + fila.ofertas.map(function (o) {
        return tarjetaDeOferta(o, sitio, ahora, fotoPublica);
      }).join('\n') + '</ul>');
      if (n > fila.ofertas.length) html.push('<p class="nota">Hay ' + (n - fila.ofertas.length) + ' más en la app.</p>');
    } else {
      html.push(
        '<div class="tarjeta vacia"><p><strong>Hoy todavía no hay ofertas en ' + escapar(c.nombre) + '.</strong></p>' +
        '<p>Los comercios publican lo que les queda casi siempre cerca del cierre. Volvé a mirar ' +
        'más tarde, o bajá la app y seguí a tus locales: te avisamos cuando publican.</p></div>');
    }
    html.push('</section>');
    if (locales.length) {
      html.push(
        '<section class="seccion" aria-labelledby="t-locales">' +
        '<h2 id="t-locales">Los locales de ' + escapar(c.nombre) + ' en Oportia</h2>' +
        '<ul class="locales">' + locales.map(function (l) { return filaDeLocal(l, fotoPublica); }).join('\n') + '</ul>' +
        '</section>');
    }
    html.push('</div>');
    return html.join('\n');
  }

  function contenidoDelLocal(fila, sitio, ahora, fotoPublica) {
    var l = fila.local;
    var avatar = l.foto && fotoPublica(l.foto)
      ? '<img class="avatar grande" ' + atributosDeFoto(l.foto, AVATAR_GRANDE, AVATAR_GRANDE) + ' alt="">'
      : '<span class="avatar grande" aria-hidden="true">' + escapar(inicial(l.nombre)) + '</span>';
    var disponibles = fila.ofertas.filter(function (o) { return !o.agotada; }).length;
    var html = ['<div class="servido" data-local="' + escapar(l.id) + '">'];
    html.push(
      '<header class="portada local">' + avatar + '<div>' +
      (l.rubro ? '<p class="antetitulo">' + escapar(l.rubro) + '</p>' : '') +
      '<h1>' + escapar(l.nombre) + '</h1>' +
      '<p class="resumen">' + (l.direccion ? escapar(l.direccion) + ' · ' : '') +
      escapar(disponibles > 0 ? capital(cuantas(disponibles)) + ' para reservar ahora' : 'Está en Oportia') + '</p>' +
      '</div></header>');
    html.push('<section class="seccion" aria-labelledby="t-ofertas">');
    html.push('<h2 id="t-ofertas">Sus ofertas</h2>');
    if (fila.ofertas.length) {
      html.push('<ul class="grilla">' + fila.ofertas.map(function (o) {
        return tarjetaDeOferta(o, sitio, ahora, fotoPublica);
      }).join('\n') + '</ul>');
    } else {
      html.push(
        '<div class="tarjeta vacia"><p><strong>Ahora no tiene ofertas abiertas.</strong></p>' +
        '<p>Publica en Oportia lo que tiene vencimiento, a precio rebajado. Seguilo en la app y ' +
        'te avisamos apenas publica: lo reservás y lo pagás en la app, y lo retirás en el local.</p></div>');
    }
    html.push('</section>');
    html.push(
      '<p class="otra"><a href="/hoy/' + escapar(fila.ciudad.slug) + '">Mirá todas las ofertas de hoy en ' +
      escapar(fila.ciudad.nombre) + '</a></p>');
    html.push('</div>');
    return html.join('\n');
  }

  // ---------------------------------------------------------------- tiendas

  // Lo que va en el referrer de Play: Play lo guarda con la instalación y
  // la app lo lee al abrir por primera vez (de dónde vino quien instaló,
  // `origenDelReferrer` en lib/features/auth/data/origen_de_la_cuenta.dart).
  //
  // Las UTM del link con que se abrió la página, si las trae: el QR del
  // cartel llega con `utm_source=cartel&utm_medium=qr&utm_campaign=local`,
  // una oferta que compartió el comercio con `utm_source=comercio`, la bio
  // de Instagram con las suyas. Son el dato más fino y la base atribuye por
  // ellas, así que se pasan tal cual. Sin UTM, las del sitio:
  // `utm_source=sitio` y `utm_medium` la página (`hoy`, `comercio`,
  // `oferta`). Antes el medio era siempre la página, y el `qr` del cartel
  // llegaba a la app como `comercio`.
  //
  // El id (la ciudad, el local o la oferta) va en `utm_content`, para Play
  // Console. En la página de un local va además en `comercio=<id>`, que es
  // donde lo busca la app: sin eso, quien instalaba desde el cartel no
  // quedaba como cliente que trajo ese local.
  //
  // Si el link trae `codigo` (el de invitación de quien lo compartió), va
  // como `utm_source=invitacion`: es lo que busca la app para precompletar
  // "¿Te invitó alguien?" (`codigoDelReferrer`). Todo lo de afuera, sólo con
  // la forma esperada.
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function utmDelLink(pagina, consulta) {
    var q = new URLSearchParams(consulta || '');
    var limpia = function (clave, largo) {
      var v = (q.get(clave) || '').trim().toLowerCase();
      return new RegExp('^[a-z0-9_.-]{1,' + largo + '}$').test(v) ? v : '';
    };
    var codigo = (q.get('codigo') || '').trim().toUpperCase();
    return {
      codigo: /^[A-Z0-9]{8}$/.test(codigo) ? codigo : '',
      fuente: limpia('utm_source', 40) || 'sitio',
      medio: limpia('utm_medium', 40) || pagina,
      campana: limpia('utm_campaign', 60)
    };
  }

  function referrer(pagina, contenido, consulta) {
    var u = utmDelLink(pagina, consulta);
    var partes = u.codigo
      ? ['utm_source=invitacion', 'codigo=' + u.codigo]
      : ['utm_source=' + u.fuente];
    partes.push('utm_medium=' + u.medio);
    if (contenido) partes.push('utm_content=' + encodeURIComponent(contenido));
    if (u.campana) partes.push('utm_campaign=' + u.campana);
    if (pagina === 'comercio' && UUID.test(contenido || '')) partes.push('comercio=' + contenido.toLowerCase());
    return partes.join('&');
  }

  function play(pagina, contenido, consulta) {
    return 'https://play.google.com/store/apps/details?id=' + PAQUETE +
      '&referrer=' + encodeURIComponent(referrer(pagina, contenido, consulta));
  }

  // `salva://<camino>` abre la app; en Android por `intent:`, que si no la
  // tiene manda a Play (con el mismo referrer).
  //
  // Con `consulta` (el `location.search` de la página), el salto lleva las
  // UTM: la app las lee del link que la abre (`origenDelEnlace`) igual que
  // del App Link, y sin ellas quien llegaba por el cartel y ya tenía la app
  // entraba sin origen. Las mismas que van a Play, sin el código de
  // invitación, que la app no lee de un link.
  function abrirLaApp(camino, linkAPlay, android, consulta) {
    if (consulta != null) {
      var u = utmDelLink(camino.split(/[/?]/)[0], consulta);
      var utm = ['utm_source=' + u.fuente, 'utm_medium=' + u.medio];
      if (u.campana) utm.push('utm_campaign=' + u.campana);
      camino += (camino.indexOf('?') < 0 ? '?' : '&') + utm.join('&');
    }
    return android
      ? 'intent://' + camino + '#Intent;scheme=salva;package=' + PAQUETE +
        ';S.browser_fallback_url=' + encodeURIComponent(linkAPlay) + ';end'
      : 'salva://' + camino;
  }

  // ---------------------------------------------------------------- la base

  // La URL y la clave pública del proyecto. La clave es pública por
  // diseño: lo que se puede leer con ella lo decide la base, y las
  // funciones que llaman estas páginas sólo devuelven lo que la app
  // muestra sin cuenta.
  var API = {
    url: 'https://jjlrlfykiqheiliyeuwk.supabase.co',
    clave: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpqbHJsZnlraXFoZWlsaXlldXdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkxMzIzODQsImV4cCI6MjEwNDcwODM4NH0.7XpWeksD6BIPe0T02g6Qr5_be008a-Rfq4Z2E6TTxG0'
  };
  // Para probar contra la base local, como oferta.html:
  // `?api=http://127.0.0.1:54321&key=<anon local>`. Sólo direcciones
  // locales, y sólo si la página misma se abrió en local: en el dominio de
  // verdad, un link armado haría que el navegador de quien lo abre le pegue
  // a un servicio de su propia máquina (y el formulario de alta le mandaría
  // ahí los datos del local).
  if (global.location) {
    var q = new URLSearchParams(global.location.search);
    var enLocal = global.location.hostname === '127.0.0.1' ||
      global.location.hostname === 'localhost';
    if (enLocal && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(q.get('api') || '') && q.get('key')) {
      API.url = q.get('api');
      API.clave = q.get('key');
    }
  }

  // Con la red colgada (no caída: colgada), un pedido sin tope dejaba el
  // esqueleto para siempre en vez de caer en el aviso de error que cada
  // página ya tiene. 12 segundos y se corta como cualquier falla.
  function conTope(opciones) {
    if (typeof AbortController === 'undefined') return opciones;
    var control = new AbortController();
    setTimeout(function () { control.abort(); }, 12000);
    opciones.signal = control.signal;
    return opciones;
  }

  function rpc(nombre, parametros) {
    return fetch(API.url + '/rest/v1/rpc/' + nombre, conTope({
      method: 'POST',
      headers: {
        'apikey': API.clave, 'Authorization': 'Bearer ' + API.clave, 'Content-Type': 'application/json'
      },
      body: JSON.stringify(parametros)
    })).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }

  function leer(tabla, consulta) {
    return fetch(API.url + '/rest/v1/' + tabla + '?' + consulta, conTope({
      headers: { 'apikey': API.clave, 'Authorization': 'Bearer ' + API.clave }
    })).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }

  // Las ciudades para elegir (el selector de la portada y `/hoy`): primero
  // las que tienen algún local, después las abiertas sin locales y al final
  // las próximas, cada grupo en el orden del admin. Son dos lecturas que ya
  // se hacen sin cuenta —las ciudades (`cities_read_public`) y los locales
  // activos, que el mapa de la app muestra a cualquiera—: una función nueva
  // abierta a anon para esto sería una más en la lista sin necesidad. Si la
  // de los locales falla, salen igual, en el orden del admin.
  function ciudadesParaElegir() {
    return Promise.all([
      leer('cities', 'select=id,slug,name,disponible&is_active=eq.true&order=orden,name'),
      leer('merchants', 'select=city_id&is_active=eq.true').catch(function () { return []; })
    ]).then(function (r) {
      var conLocal = {};
      r[1].forEach(function (m) { conLocal[m.city_id] = true; });
      var grupo = function (c) { return c.conLocales ? 0 : c.disponible ? 1 : 2; };
      return r[0].map(function (c, i) {
        return {
          slug: c.slug, nombre: c.name, disponible: !!c.disponible,
          conLocales: !!c.disponible && !!conLocal[c.id], orden: i
        };
      }).sort(function (a, b) { return grupo(a) - grupo(b) || a.orden - b.orden; });
    });
  }

  // "Quiero sumar mi local" (para-comercios.html, 7550 en la app). A
  // diferencia de `rpc`, cuando la base dice que no devuelve su clave
  // (`telefono_invalido`, `demasiados_pedidos`…) para poder decir qué
  // corregir; sin clave, el código HTTP o 'sin_conexion'.
  function quieroSumarMiLocal(d) {
    return fetch(API.url + '/rest/v1/rpc/quiero_sumar_mi_local', conTope({
      method: 'POST',
      headers: {
        'apikey': API.clave, 'Authorization': 'Bearer ' + API.clave, 'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_nombre: d.nombre, p_rubro: d.rubro, p_ciudad: d.ciudad,
        p_telefono: d.telefono, p_mail: d.mail || null, p_trampa: d.trampa || null
      })
    })).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (r.ok) return b;
        return Promise.reject((b && typeof b.message === 'string' && /^[a-z_]+$/.test(b.message))
          ? b.message : r.status);
      });
    }, function () { return Promise.reject('sin_conexion'); });
  }

  // Sólo fotos de nuestro Storage: una `img` con cualquier dirección es un
  // rastreador servido desde acá.
  function fotoPublica(url) {
    return !!url && url.indexOf(API.url + '/storage/v1/object/public/') === 0 &&
      !/%(2e|2f|5c)|\.\.|[?#]/i.test(url.slice(API.url.length));
  }

  global.SalvaOfertas = {
    escapar: escapar,
    plata: plata,
    desdeDe: desdeDe,
    quedanDe: quedanDe,
    precioDe: precioDe,
    fotoDeEjemplo: fotoDeEjemplo,
    atributosDeFoto: atributosDeFoto,
    ciudadConLocales: ciudadConLocales,
    cuando: cuando,
    retiro: retiro,
    tarjetaDeOferta: tarjetaDeOferta,
    filaDeLocal: filaDeLocal,
    contenidoDeCiudad: contenidoDeCiudad,
    contenidoDelLocal: contenidoDelLocal,
    utmDelLink: utmDelLink,
    referrer: referrer,
    play: play,
    abrirLaApp: abrirLaApp,
    rpc: rpc,
    leer: leer,
    ciudadesParaElegir: ciudadesParaElegir,
    quieroSumarMiLocal: quieroSumarMiLocal,
    fotoPublica: fotoPublica,
    IOS: !!global.navigator && (/iPhone|iPad|iPod/i.test(global.navigator.userAgent) ||
      (/Macintosh/i.test(global.navigator.userAgent) && global.navigator.maxTouchPoints > 1)),
    ANDROID: !!global.navigator && /Android/i.test(global.navigator.userAgent)
  };
})(typeof window !== 'undefined' ? window : globalThis);
