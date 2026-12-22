# salva-legal: el sitio de Oportia

Oportia se llamaba Salvá hasta el 30/11/2026, antes de salir al público, así
que el sitio no menciona el nombre viejo. En una segunda etapa el sitio pasó
de `salvaapp.com.ar` a `oportia.com.ar` (ver "El cambio de dominio", abajo);
los esquemas `salva://` no cambiaron.

Todo lo que se ve en **https://oportia.com.ar**: la portada, las páginas
legales y las páginas a las que llevan los links que manda la app. Es HTML,
CSS y un poco de JavaScript, sin build: lo que está en `main` es lo que se
publica.

Vive separado del repo de la app (`salva`) porque ese repo es privado y
GitHub Pages sobre un repo privado es pago. Es la **única** copia del sitio:
la app tenía una en `docs/web/` y se borró, porque estaba vieja y se podía
editar creyendo que era la web.

## Cómo se publica

- **Push a `main` → GitHub Pages lo publica.** No hay otro paso. Para
  trabajar, una rama y un merge a `main` cuando esté lista.
- `CNAME` tiene el dominio (`oportia.com.ar`). Si se borra, GitHub Pages
  deja de servir el dominio propio.
- `.nojekyll` hace que GitHub Pages publique `.well-known/` (sin él, Jekyll
  ignora las carpetas que empiezan con punto). No borrarlo.
- **Cloudflare** está delante: tiene el DNS del dominio y el reenvío de
  `soporte@oportia.com.ar` y `hola@oportia.com.ar`. Para las rutas `/oferta*`, `/comercio*`, `/hoy*` y `/sitemap.xml` hay
  además un Worker (código en el repo de la app, `cloudflare/compartir/`)
  que le pone a la página la vista previa de esa oferta o ese local para
  WhatsApp. Si el Worker y el proxy de Cloudflare ya están prendidos es un
  paso del dueño (punto 25 de `docs/pendientes-del-dueno.md` en la app).
- Las direcciones viejas de `aletandil.github.io/salva-legal/…` siguen
  andando: GitHub las redirige al dominio.

## Qué hay

**Marketing.** Se pueden cambiar con libertad (textos, diseño, imágenes):

| Archivo | Qué es |
|---|---|
| `index.html`, `portada.css`, `portada.js` | La portada. El selector «¿En qué ciudad estás?» lleva a `/hoy/<ciudad>` con las ciudades de la base (las que tienen locales primero); `portada.js` pide `ofertas.js` un rato después de cargar, o al tocar el selector, para no demorar el hero |
| `para-comercios.html` | Todo para comercios: la promo, publicar, entregar, cobrar. Usa `portada.css` y `portada.js`. En `#sumate`, el formulario corto «Quiero sumar mi local» (nombre, rubro, ciudad, WhatsApp y mail opcional), que llama a `quiero_sumar_mi_local` (7550 en la app) y le abre una alerta al admin. Se llama así y no `comercios.html` para no confundirse con `comercio.html` (la de un local) |
| `img/app/captura-*.webp` | Capturas de la app. Las del 2026-12-21 salieron del emulador con la versión de ese día y los datos de `scripts/capturas_play` (una pastelería, un café y una panadería: las capturas del sitio muestran comida), a 786 de ancho y pasadas a webp con `cwebp`, la de 393 con `-resize 393 852`. Las de antes salían de `test/widget/capturas_del_sitio_test.dart`, que todavía usa una florería y un almacén con detergente: si se vuelve a usar, cambiarle los datos. Cada una en claro y oscuro, a 786 y 393 de ancho. `paso-*` y `comercio-publicar` son escenas de la bienvenida; `paso-cerca` (el mapa) e `impacto` son de escenas que ya no están en la app |
| `404.html` | La página de "no está" |
| `estilo.css`, `fuentes/`, `img/`, íconos | Lo compartido |
| `tiendas.js` | La dirección de la ficha del App Store (`window.SALVA_APP_STORE`), en un solo lugar: la usan la portada y `para-comercios.html` (vía `portada.js`), `oferta.html`, `comercio.html`, `hoy.html`, `cuenta.html` y `404.html`. Lo único que la repite es el JSON-LD de `index.html`, que no puede leer JS, el `href` inicial del botón del App Store en `hoy.html` y `comercio.html`, y los de la portada, `para-comercios.html` y `equipo.html`, para quien no corre JS (el script lo pisa con el de acá) |
| `ofertas.js`, `ofertas.css` | Lo que comparten `hoy.html` y `comercio.html`: la tarjeta de oferta, la fila de local, los links a las tiendas con sus UTM y el pedido a la base. También el tamaño de las fotos del Storage (`width` y `height`, originales: sin `/render/image/`, que se cobra), la lista de ciudades para elegir y la llamada del formulario de alta. El HTML que arma `ofertas.js` es el mismo que arma el servidor (ver "Lo que cruza con el repo de la app") |
| `sitemap.xml`, `robots.txt` | Para buscadores |

**Legales.** Las lee Play y las linkea la app (`lib/core/config/sitio.dart`
en el repo de la app). Se puede cambiar el texto; **la ruta no**:

| Archivo | Qué es |
|---|---|
| `privacidad.html` | Política de privacidad. Si la app cambia qué datos usa, se actualiza acá y en el formulario de Seguridad de los datos de Play |
| `terminos.html` | Términos y condiciones |
| `eliminar-cuenta.html` | Cómo borrar la cuenta (Play la pide como URL pública) |

**Las que abre la app.** Cada una recibe parámetros que arma la app y salta
a la app con `salva://`. **No se les cambia la ruta, los parámetros ni la
lógica** sin cambiar la app a la vez: hay links ya mandados por WhatsApp y
por mail que las van a seguir abriendo, y teléfonos con versiones viejas de
la app. El diseño se puede tocar.

| Página | Quién la abre | Qué hace |
|---|---|---|
| `oferta.html?id=…` | Link de "Compartir oferta" | Muestra la oferta y lleva a la app, a Play o, en iPhone, al App Store |
| `comercio.html?id=…` | Link de un local y el QR del cartel | Muestra el local con sus ofertas abiertas y lleva a la app, a Play o al App Store |
| `hoy.html?ciudad=…` y `/hoy/<ciudad>` | "Compartir las ofertas de hoy" (el slug de la ciudad); `/hoy/tandil` es la dirección para la bio de Instagram y la prensa, que resuelve el Worker | Muestra las ofertas vigentes y los locales de la ciudad y lleva a la app, a Play o al App Store. `/hoy` solo, la lista de ciudades |
| `retiro.html#…` | "Retira otra persona" | Muestra el código y el QR de una compra |
| `equipo.html#…` | Invitación al equipo de un local | Abre la app con la invitación |
| `cuenta.html?tipo=…` | Links de los mails de cuenta (Supabase) | Dice si la cuenta quedó confirmada o la contraseña cambiada y abre la app |
| `volver.html` | Vuelta de Mercado Pago después de pagar | Pasa la consulta a `salva://pago` |
| `vinculado.html` | Vuelta de vincular Mercado Pago | Le pasa el resultado a la app |
| `oauth/consent.html` | Supabase Auth, cuando una app (ChatGPT) pide conectarse a Oportia: manda a `/oauth/consent?authorization_id=…` | Sólo reenvía al panel del comercio (`comercios.oportia.com.ar/#/oauth/consent`) con el mismo `authorization_id`; el permiso se da ahí, porque el panel usa rutas con `#` |

Las que no tienen nada que mostrar a un buscador llevan `noindex`; `robots.txt`
explica por qué no se bloquean ahí.

`oferta.html`, `hoy.html`, `comercio.html` (vía `ofertas.js`) y `retiro.html` leen de Supabase con la URL del proyecto y la
clave **pública**: lo que se puede leer con ella lo decide la base. Nunca va
acá la `service_role`.

**No tocar:**

- `img/generica/`: copia de las fotos de ejemplo de la app
  (`assets/images/generica/` en el repo de la app). Cuando una oferta usa
  una, la vista previa del link (Edge Function `compartir`) la baja de acá
  por su nombre. Si la app suma o renombra una, se copia también acá; sin
  ella, la tarjeta sale con el arte del rubro.
- `.well-known/assetlinks.json` y `.well-known/apple-app-site-association`:
  los archivos de App Links (Android) y Universal Links (iOS). assetlinks tiene la huella de la firma de Play para que
  Android abra los links en la app (App Links) y recupere la sesión en un
  teléfono nuevo. Un error acá y los links abren el navegador.
- `img/logo-mail.png`: el logo de los mails de cuenta. Las plantillas de
  Supabase (`supabase/templates/` en la app) lo cargan de
  `https://oportia.com.ar/img/logo-mail.png` (los mails viejos, de
  `salvaapp.com.ar`, llegan por la redirección); moverlo o renombrarlo rompe el
  logo de todos los mails, también de los que ya están en las bandejas.
- `compartir.jpg`: la vista previa genérica de los links; la Edge Function
  `compartir` de la app la nombra por su dirección.

## Previsualizar en la compu

```bash
python3 -m http.server 8000
```

y abrir <http://localhost:8000>. Las páginas que abre la app necesitan sus
parámetros (por ejemplo `oferta.html?id=<id de una oferta publicada>`) y
leen de la base de producción.

## Lo que cruza con el repo de la app

- **`oferta.html`, `comercio.html`, `hoy.html` y `ofertas.js` tienen una copia** en la app, en
  `supabase/functions/compartir/testdata/`, para los tests que comprueban que
  la vista previa y la lista se inyectan bien en las páginas de verdad, y que
  `ofertas.js` arma exactamente el mismo HTML que `contenido.ts` (la función
  `compartir`). Si cambian acá, hay que volver a copiarlas allá.
- **Indexación (1880 en la app).** Google lee lo que llega en el HTML: el
  Worker pone entre las marcas `<!-- contenido -->` de `hoy.html` y
  `comercio.html` la lista ya armada, la dirección canónica y el JSON-LD
  (`ItemList`, `Product`/`Offer`, `LocalBusiness`). Las marcas no se borran.
  Las rutas de estas páginas van con `/` adelante (`/estilo.css`): la misma
  página se sirve como `/hoy/tandil`.
- **`sitemap.xml`** tiene las páginas fijas; el Worker le suma al servirlo
  cada ciudad (`/hoy/<slug>`) y cada local, desde la base. Una ciudad sin
  locales (próxima, o abierta pero vacía) no entra y sale con `noindex`
  (7551 en la app).
- **El formulario de `para-comercios.html`** llama a
  `quiero_sumar_mi_local` (7550 en la app). Sus claves de error
  (`telefono_invalido`, `demasiados_pedidos`…) las traduce `portada.js`;
  si la función cambia de parámetros, cambia acá.
- `.well-known/assetlinks.json` y `.well-known/apple-app-site-association`
  (sin extensión) tienen que coincidir con la app: el paquete
  `com.oportia.salva`, la huella de la firma de Play y el appID
  `TY62F6BVKD.com.oportia.salva`. Los dominios que la app declara
  (`AndroidManifest.xml`, los entitlements de iOS) tienen que servir estos
  archivos, cada uno en su propio dominio.

## El cambio de dominio (`salvaapp.com.ar` → `oportia.com.ar`)

El sitio pasa a `oportia.com.ar`; `oportia.ar` redirige ahí y el panel de
comercios es `comercios.oportia.com.ar`. Las rutas y los parámetros de las
páginas no cambian, sólo el dominio, así que un link viejo con la ruta
cambiada de dominio es el link nuevo.

Tres cosas mandan el orden del corte:

- **GitHub Pages sirve un solo dominio propio: el de `CNAME`.** En cuanto
  llega a `main` el `CNAME` nuevo, GitHub deja de contestar por
  `salvaapp.com.ar` (le da 404). Desde ahí el dominio viejo vive sólo de lo
  que haga Cloudflare.
- **Android no sigue redirecciones al leer `/.well-known/assetlinks.json`**,
  y el CDN de Apple tampoco con `apple-app-site-association`: los quieren con
  200 en el mismo dominio. Si en `salvaapp.com.ar` esa ruta redirige o da
  404, los teléfonos con versiones de la app que declaran ese dominio dejan
  de abrir sus links en la app (y en Android 11 o anterior, si falla uno de
  los dominios de la app, fallan todos). Por eso `/.well-known/*` del
  dominio viejo **no se redirige: se sirve**.
- Las Redirect Rules de Cloudflare corren **antes** que los Workers: una
  regla que no exceptúe `/.well-known/` le gana a cualquier Worker.

### Qué tiene que estar antes de mergear

1. **DNS de `oportia.com.ar` en Cloudflare**, como hoy `salvaapp.com.ar`:
   `A` a `185.199.108.153`, `185.199.109.153`, `185.199.110.153` y
   `185.199.111.153`; `AAAA` a `2606:50c0:8000::153`, `2606:50c0:8001::153`,
   `2606:50c0:8002::153` y `2606:50c0:8003::153`; `www` `CNAME` a
   `aletandil.github.io`. Con la nube naranja (hace falta para el Worker de
   la vista previa) y SSL en **Full**: así hay https desde el primer minuto,
   sin esperar el certificado de GitHub.
2. **Verificar `oportia.com.ar` en GitHub** (Settings de la cuenta → Pages →
   Verified domains, un registro `TXT`), para que nadie más pueda apuntar un
   repo a ese dominio.
3. **Mails**: Email Routing de Cloudflare en `oportia.com.ar` para
   `soporte@` y `hola@`. El reenvío de `soporte@salvaapp.com.ar` se deja
   como está (las redirecciones son sólo HTTP, no tocan el MX).
4. **El Worker de la vista previa** (`cloudflare/compartir/` en la app) con
   las rutas de `oportia.com.ar` (`/oferta*`, `/comercio*`, `/hoy*`,
   `/sitemap.xml`), desplegado. Las de `salvaapp.com.ar` pueden quedar: la
   redirección les gana.
5. **El Worker de `/.well-known/` del dominio viejo**, en la ruta
   `salvaapp.com.ar/.well-known/*`. Pide el archivo al dominio nuevo y, si
   todavía no contesta (antes de mergear), al de siempre; así se puede
   prender antes del corte y no hay un minuto sin los archivos:

   ```js
   // Sirve /.well-known/* en salvaapp.com.ar sin redirigir: Android y Apple
   // no siguen redirecciones para estos archivos.
   export default {
     async fetch(pedido) {
       const { pathname } = new URL(pedido.url);
       let r = await fetch('https://oportia.com.ar' + pathname, { redirect: 'manual' });
       if (r.status !== 200) r = await fetch(pedido); // GitHub Pages, antes del corte
       return new Response(r.body, {
         status: r.status,
         headers: { 'content-type': 'application/json', 'cache-control': 'max-age=3600' },
       });
     },
   };
   ```

   Comprobar: `curl -sI https://salvaapp.com.ar/.well-known/assetlinks.json`
   da 200 y `application/json`.
6. Afuera del sitio, con el nuevo dominio sumado (sin sacar el viejo hasta
   que no queden versiones de la app que lo usen): las Redirect URLs de
   Supabase Auth (`cuenta.html`), la Redirect URI de la aplicación de Mercado
   Pago (`vinculado.html`), y la app con los dos dominios en el
   `AndroidManifest.xml` y en los entitlements de iOS.

### El corte

7. Mergear `oportia-dominio` a `main`. GitHub Pages toma el `CNAME` nuevo
   (un par de minutos) y `salvaapp.com.ar` deja de contestar por GitHub.
8. Apenas `curl -sI https://oportia.com.ar/` da 200, prender en
   `salvaapp.com.ar` la **Redirect Rule** (tenerla armada y apagada de
   antes; el hueco es el de la publicación de GitHub, conviene hacerlo a una
   hora sin movimiento):
   - Cuándo: `http.host in {"salvaapp.com.ar" "www.salvaapp.com.ar"} and not starts_with(http.request.uri.path, "/.well-known/")`
   - A dónde: dinámica, `concat("https://oportia.com.ar", http.request.uri.path)`,
     **301**, **conservando la query**. El `#…` de `retiro.html` y
     `equipo.html` lo conserva el navegador solo.
   - `comercios.salvaapp.com.ar` → `https://comercios.oportia.com.ar`, igual.
9. En `oportia.ar` (y `www.oportia.ar`): un registro proxied cualquiera
   (`A` a `192.0.2.1`, nube naranja) y una Redirect Rule 301 a
   `concat("https://oportia.com.ar", http.request.uri.path)` con la query.
10. Comprobar: `curl -sI https://salvaapp.com.ar/oferta.html?id=x` da 301 a
    `https://oportia.com.ar/oferta.html?id=x`; los dos `.well-known` dan 200
    en los dos dominios; una oferta compartida se ve con su vista previa en
    WhatsApp desde `oportia.com.ar`.
11. Después: en Search Console, la propiedad `oportia.com.ar` y "Cambio de
    dirección" desde la de `salvaapp.com.ar`; en Play Console y App Store
    Connect, las URLs de privacidad, de borrar la cuenta y de soporte.

### Qué queda en `salvaapp.com.ar`

La zona en Cloudflare (registros con nube naranja), la Redirect Rule, el
Worker de `/.well-known/*` y el reenvío de `soporte@`. El dominio se sigue
renovando (vence el 2027-10-03) mientras circulen links viejos, mails de
cuenta con el logo de `salvaapp.com.ar/img/logo-mail.png` (llega por la
redirección) y teléfonos con versiones de la app que lo declaran.

## Pendiente de decisión

`terminos.html` dice que Oportia cobra una **comisión del 15 %** por venta, y
la app también habla de comisión. El dueño todavía no definió el modelo
comercial (comisión por venta, plan mensual o los dos): la portada, a
propósito, no promete ninguno. Si se decide otra cosa, cambian los términos
y la app juntos.

Lo que sí está decidido es la promo de lanzamiento: los primeros 2 meses de
cada local, desde que se aprueba, sin comisión (en la app, la migración
1240). La portada y `para-comercios.html` la dicen, sin el porcentaje de
después: 2 meses desde que se aprueba el local, sin comisión de Oportia también
en lo cobrado en el mostrador, y Mercado Pago cobra lo suyo aparte. El código
no tiene fecha límite para sumarse, así que el sitio no promete ninguna.

Las funciones nuevas que cuenta el sitio (mapa, alertas, "Mis productos",
"Por vencer", modo mostrador, "Tu año salvando"…) están en la app; antes de
publicar el sitio, que la versión de la app que las trae y sus migraciones
estén en producción.
