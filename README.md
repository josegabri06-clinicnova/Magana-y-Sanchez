# Plataforma de carpintería con IA (prototipo)

El carpintero mete las medidas; OpenAI, Gemini y Claude proponen distribuciones;
el programa calcula con reglas exactas el despiece, el corte y el presupuesto.

## Arrancar

    cp .env.example .env      # y pon una contraseña en ADMIN_PASSWORD
    node server.js

- **http://localhost:4321** es la web pública de la carpintería.
- **http://localhost:4321/admin** es el panel de administración: un panel sencillo para apuntar ingresos y gastos
  por cliente y trabajo, ver los movimientos de cada mes, los clientes y un resumen mensual con gráficas.
  Pide la contraseña de `ADMIN_PASSWORD`; sin ella configurada no se puede entrar. La sesión dura 12 horas.
  En «Más» se descarga todo como CSV para abrirlo en Excel.
- **http://localhost:4321/admin/herramientas** es el panel antiguo (diseño con IA, despiece, visitas, cobros…).

Los apuntes se guardan en `datos/registro.json` en local y en un Blob privado de Vercel (`registro/datos.json`)
al publicarlo. Cada escritura comprueba que nadie haya cambiado el registro entretanto, y cada día, antes del primer
cambio, se guarda una copia en `registro/copias/AAAA-MM-DD.json`.

## Web pública y modelos 3D

La web (`public/web/`) usa la misma paleta y el mismo monograma que el panel. Las piezas 3D están hechas en Blender:

- `monograma.glb`: el monograma MS en nogal y roble. Al entrar, sus piezas llegan volando, se montan
  y al seguir bajando el logo se encoge hasta la cabecera.
- `armario.glb`: un armario de 1.800 × 2.400 × 600 mm que pasa del despiece (tableros en el suelo) al mueble
  montado y cierra las puertas mientras se baja por «Cómo trabajamos».

- `listones.glb`: siete listones de nogal, roble, cerezo y pino que cruzan la pantalla entera, por delante de todo,
  en las transiciones entre secciones.
- `muestras.glb`: muestras de roble, nogal, pino, cerezo y lacado que giran en carrusel en «Materiales».

Además, la frase del manifiesto se ilumina palabra a palabra, las cartas de servicios se apilan, una cinta de
palabras se desliza con el scroll y, al final, el logo sale de la cabecera, vuelve al centro y regresa.

Las fotos de los trabajos están en `public/web/fotos/` (`g/` grande, hasta 1.600 px; `p/` miniatura), sin metadatos,
y los proyectos que las agrupan en `public/web/proyectos.js`: 36 proyectos y 221 fotos en 7 categorías. Aparecen en
las cartas de servicios, en el carril de «Trabajos destacados» y en «Todos los proyectos», con filtros y un visor a
pantalla completa (flechas, teclado, deslizar y miniaturas).

Los originales están en `blender/` (`web-3d.blend` y los scripts que generan cada modelo). Para cambiarlos,
edita en Blender y exporta como glTF binario (.glb) sobre los archivos de `public/web/`, conservando los
nombres de los objetos (`M_izq`, `S_arriba`, `Lateral_izq`, `Puerta_der`…), que la web usa para animarlos.
Three.js r128 va incluido en `public/web/vendor/` (licencia MIT) para no depender de servicios externos.
Si el navegador no tiene WebGL, la web muestra el logo plano y todo lo demás funciona igual.
El formulario de contacto de la web todavía no envía nada, y teléfono, correo y dirección están por rellenar.


## Páginas legales

`/aviso-legal`, `/politica-de-privacidad` y `/politica-de-cookies` se generan con `node seo/generar.mjs` a partir de
`seo/datos.mjs` (titular: Enrique Sánchez González, autónomo, y su NIF). Van con `noindex` y enlazadas desde el pie
de todas las páginas y desde el formulario, que muestra la información básica de protección de datos.
La web no usa cookies de análisis ni de publicidad, así que no necesita aviso de cookies; si algún día se añaden
(Google Analytics, píxeles…), habrá que poner un banner que pida permiso antes y actualizar la política de cookies.
Las solicitudes del formulario se borran solas al cabo de un año, como dice la política de privacidad.
Si cambia el texto legal, actualiza `LEGAL_FECHA` en `seo/generar.mjs`.

## Solicitudes de presupuesto por correo

El formulario de la web (`/api/contacto`) guarda cada solicitud en la pestaña **Solicitudes** del panel y además la manda por correo a **maganaysanchez@gmail.com**, por SMTP:

1. En la cuenta de Google maganaysanchez@gmail.com activa la verificación en dos pasos (Cuenta de Google → Seguridad).
2. Entra en <https://myaccount.google.com/apppasswords>, crea una contraseña de aplicación (p. ej. «Web») y copia las 16 letras.
3. En Vercel → proyecto → *Settings → Environment Variables* añade, en Production:
   - `SMTP_USER` = `maganaysanchez@gmail.com`
   - `SMTP_PASS` = la contraseña de aplicación (con o sin espacios, da igual)
4. Vuelve a desplegar y manda una solicitud de prueba desde la web. En el panel, la solicitud sale como «enviado» o «error».

Por defecto usa Gmail (`smtp.gmail.com`, puerto 465). Para otro proveedor (IONOS, Hostinger, Outlook…) añade también `SMTP_HOST` y `SMTP_PORT` (465 con SSL, o 587). `CORREO_DESTINO` cambia a dónde llega (varios separados por comas) y `CORREO_REMITENTE` desde qué dirección sale; con Gmail conviene dejarlo vacío para que salga de la propia cuenta. Al pulsar «Responder» en el correo se contesta directamente al cliente. El correo lleva botones para llamar, abrir WhatsApp y responder.

Si no hay SMTP configurado pero sí `RESEND_API_KEY`, se usa [Resend](https://resend.com) como alternativa. Sin ninguno de los dos, las solicitudes siguen llegando al panel.

## Tarjetas de visita

`/tarjeta/enrique` y `/tarjeta/manuel` son tarjetas 3D (frente con el monograma de Blender, dorso en nogal con un QR). Al escanear el QR con la cámara del iPhone aparece «Crear contacto». Se instalan como app desde Safari: *Compartir → Añadir a pantalla de inicio*, y funcionan sin conexión. Botones: llamar, WhatsApp, correo, guardar contacto (`.vcf` con foto), compartir y ver QR. Los QR se generan con `segno` a partir de la vCard; si cambia un teléfono hay que regenerar `qr-*.png` y `*.vcf`.

## Publicar en Vercel

El proyecto está preparado para Vercel (`vercel.json` y `api/index.js`):

- La web pública y los archivos de `public/` los sirve la CDN de Vercel; `/` muestra `web/index.html`.
- `/admin` y `/api/*` pasan por una función (`api/index.js`) que usa el mismo código que `server.js`.
- El panel (`privado/panel.html`) está fuera de `public/`, así que solo se entrega con la sesión iniciada.
- La sesión va firmada en la cookie (caduca en 12 h), porque en Vercel no hay memoria compartida entre peticiones.

En Vercel, en *Settings → Environment Variables*, hay que poner al menos `ADMIN_PASSWORD`; sin ella el panel
no deja entrar a nadie. Opcionales: `SESSION_SECRET` (cámbiala para cerrar todas las sesiones abiertas) y las claves
de IA de `.env.example`. Tras cambiar variables hay que volver a desplegar.

## Conectar las IA

    cp .env.example .env

Escribe tus claves en `.env` y reinicia. Cada propuesta consume saldo de tu cuenta.

## Proyectos con varios muebles

Cada proyecto puede tener varios muebles, cada uno con su diseño, despiece y plan de corte (se cortan
por separado, sin compartir tablero). El total, el CSV y los dos PDF los reúnen.
Los proyectos guardados con la versión anterior se convierten solos; queda una copia en `taller-demo-v2-copia`.

## Visita a obra

- Ancho y alto en tres puntos, fondo y holgura (10 mm si no se indica). Manda la medida menor y avisa si
  varían más de 10 mm. Las cuentas están en `public/hueco.js`.
- «Probar con…» abre el diseñador con las medidas ajustadas; no cambia nada hasta guardar.
- Comprobaciones, fecha, observaciones y hasta 20 fotos (antes, durante y después).
- Las fotos se guardan solo en el navegador de ese dispositivo, sin copia de seguridad, y no se envían a ninguna IA.

## Calendario

Reúne visitas, montajes, entregas, vencimientos de cobro y citas apuntadas a mano, con lo atrasado
y los próximos 14 días. No se sincroniza con el calendario del móvil ni envía avisos.

## Cobros

Plazos por proyecto (hay un plan de partida 40 · 40 · 20), marcados como cobrados a mano, y resumen en
Presupuestos › Cobros. Es control interno: **no emite facturas ni recibos y no mueve dinero**.

## Pedido de material

En Proyectos › Material se eligen encargos y salen tableros, canto, y herrajes, para copiar, CSV o PDF.
El documento no lleva clientes ni precios, y nada se envía solo.

- Por defecto los tableros se suman mueble a mueble. «Cortar juntos» puede ahorrar tableros, y entonces
  hay que cortar con el plan conjunto (cada pieza lleva la letra de su mueble).
- El canto va sin mermas. Tableros de distinto material, grosor o formato no se mezclan.
- El optimizador no garantiza el mínimo posible de tableros.

## Asistente

Se explica el encargo en una frase y pregunta lo que falte. Nunca inventa medidas, y lo que supone
(acabado, número de cajones, módulos añadidos) queda escrito antes de crear el proyecto.
Sin claves usa reglas sencillas (`lib/asistente.js`); con una clave en `.env` interpreta la primera IA disponible
(Anthropic, OpenAI o Gemini). Los nombres de clientes ya registrados se quitan antes de enviar el texto.

## Los dos PDF

- **PDF taller** (ficha y diseñador): despiece, plan de corte y presupuesto con costes y margen. Es interno.
- **Presupuesto cliente** (ficha): descripción, dibujo, importe, IVA, condiciones y firma. Sin costes ni margen.
  Las condiciones que trae son un texto provisional y faltan los datos fiscales de la empresa.

## Imágenes realistas

Con clave de OpenAI o Gemini se genera una imagen del diseño, opcionalmente sobre una foto
de la estancia. Es orientativa y puede no coincidir exactamente con el despiece.

## Pruebas

    node --test

## Seguridad y límites

- Las claves solo las usa el servidor; el navegador no las recibe.
- El servidor solo escucha en tu ordenador. **No lo publiques en internet tal cual**: el panel tiene
  una contraseña única, pero faltan usuarios individuales, HTTPS y límites de gasto por usuario.
- La foto (reducida y sin metadatos) se envía a OpenAI y Gemini al pedir la imagen.
- El tipo, medidas, material, estilo y notas se envían a las IA elegidas. No pongas datos personales del cliente.
- Las reglas de construcción (holguras, guías de 13 mm, bisagras) son genéricas.
  Un carpintero debe validarlas y revisar el despiece antes de cortar.
- Los precios incluidos son de ejemplo.
- Los datos se guardan en cada navegador: lo apuntado en el móvil no aparece en el ordenador.

## Presentación

En `presentacion/`: la propuesta en PDF, las capturas del prototipo y el código de las diapositivas.
El PDF se genera a partir de ese código y puede variar algo respecto a la versión publicada.

## SEO y GEO (buscadores y asistentes de IA)

- Nombre, dirección, teléfono, horario y textos de servicios están en `seo/datos.mjs` y deben coincidir con la ficha
  de Google Business Profile. Tras cambiarlos: `node seo/generar.mjs`, que rehace las páginas de servicio
  (`/cocinas-a-medida-murcia`, `/armarios-empotrados-murcia`…), `/preguntas-frecuentes`, `/zona-de-trabajo`,
  `sitemap.xml`, `robots.txt`, `llms.txt`, el manifiesto y el bloque JSON-LD de la portada.
- Las páginas generadas no se editan a mano. La portada (`public/index.html`) sí, salvo el bloque `seo:jsonld`.
- `robots.txt` deja entrar a Google, Bing y los rastreadores de IA (ChatGPT, Claude, Perplexity, Gemini…) y cierra
  `/admin` y `/api`, que además llevan `X-Robots-Tag: noindex`.
- `public/e81ea7c575f9c85f1c46263263b2c016.txt` es la clave de IndexNow (Bing y Yandex) para avisar de cambios.
- El formulario de contacto abre WhatsApp con el mensaje escrito.
