import { crearAlmacen, modificar, publico, csv, guardarMovimiento, borrarMovimiento, guardarCliente, borrarCliente, ErrorRegistro,
  validarSolicitud, guardarSolicitud, marcarSolicitud, borrarSolicitud } from './lib/registro.js';
import { enviarSolicitud } from './lib/correo.js';
import http from 'node:http';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { validarMueble, normalizarDiseno, calcularDespiece, ErrorDatos } from './lib/despiece.js';
import { optimizarCorte } from './lib/corte.js';
import { calcularPresupuesto, validarPrecios, PRECIOS_EJEMPLO } from './lib/presupuesto.js';
import { disenar, disponibles } from './lib/ia.js';
import { asistir, proveedorAsistente } from './lib/asistente.js';
import { reunirPedido, letra } from './lib/pedido.js';
import { generarImagenes, leerFoto, imagenDisponible } from './lib/imagen.js';

try { process.loadEnvFile(fileURLToPath(new URL('.env', import.meta.url))); } catch { /* sin .env: modo ejemplo */ }

const PUERTO = Number(process.env.PORT) || 4321;
// La web pública está en "/"; la webapp solo se sirve en "/admin" con sesión iniciada.
const ESTATICOS = {
  '/': ['index.html', 'text/html'], '/web/paginas.css': ['web/paginas.css', 'text/css'],
  '/cocinas-a-medida-murcia': ['cocinas-a-medida-murcia.html', 'text/html'], '/armarios-empotrados-murcia': ['armarios-empotrados-murcia.html', 'text/html'], '/puertas-de-madera-murcia': ['puertas-de-madera-murcia.html', 'text/html'], '/muebles-a-medida-murcia': ['muebles-a-medida-murcia.html', 'text/html'], '/escaleras-de-madera-murcia': ['escaleras-de-madera-murcia.html', 'text/html'], '/carpinteria-para-negocios-murcia': ['carpinteria-para-negocios-murcia.html', 'text/html'], '/preguntas-frecuentes': ['preguntas-frecuentes.html', 'text/html'], '/zona-de-trabajo': ['zona-de-trabajo.html', 'text/html'],
  '/aviso-legal': ['aviso-legal.html', 'text/html'], '/politica-de-privacidad': ['politica-de-privacidad.html', 'text/html'], '/politica-de-cookies': ['politica-de-cookies.html', 'text/html'],
  '/robots.txt': ['robots.txt', 'text/plain'], '/sitemap.xml': ['sitemap.xml', 'application/xml'], '/llms.txt': ['llms.txt', 'text/plain; charset=utf-8'],
  '/site.webmanifest': ['site.webmanifest', 'application/manifest+json'], '/og.jpg': ['og.jpg', 'image/jpeg'], '/favicon.ico': ['favicon.ico', 'image/x-icon'],
  '/icon-48.png': ['icon-48.png', 'image/png'], '/icon-96.png': ['icon-96.png', 'image/png'], '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'], '/apple-touch-icon.png': ['apple-touch-icon.png', 'image/png'],
  '/e81ea7c575f9c85f1c46263263b2c016.txt': ['e81ea7c575f9c85f1c46263263b2c016.txt', 'text/plain'], '/web/web.css': ['web/web.css', 'text/css'], '/web/web.js': ['web/web.js', 'text/javascript'],
  '/web/vendor/three.min.js': ['web/vendor/three.min.js', 'text/javascript'], '/web/vendor/GLTFLoader.js': ['web/vendor/GLTFLoader.js', 'text/javascript'],
  '/web/monograma.glb': ['web/monograma.glb', 'model/gltf-binary'], '/web/armario.glb': ['web/armario.glb', 'model/gltf-binary'],
  '/web/roble.jpg': ['web/roble.jpg', 'image/jpeg'], '/web/nogal.jpg': ['web/nogal.jpg', 'image/jpeg'],
  '/web/pino.jpg': ['web/pino.jpg', 'image/jpeg'], '/web/cerezo.jpg': ['web/cerezo.jpg', 'image/jpeg'],
  '/web/proyectos.js': ['web/proyectos.js', 'text/javascript'],
  '/tarjeta/enrique': ['tarjeta/enrique.html', 'text/html'], '/tarjeta/manuel': ['tarjeta/manuel.html', 'text/html'],
  '/tarjeta/tarjeta.css': ['tarjeta/tarjeta.css', 'text/css'], '/tarjeta/tarjeta.js': ['tarjeta/tarjeta.js', 'text/javascript'], '/tarjeta/sw.js': ['tarjeta/sw.js', 'text/javascript'],
  '/tarjeta/enrique.vcf': ['tarjeta/enrique.vcf', 'text/vcard'], '/tarjeta/manuel.vcf': ['tarjeta/manuel.vcf', 'text/vcard'],
  '/tarjeta/enrique.webmanifest': ['tarjeta/enrique.webmanifest', 'application/manifest+json'], '/tarjeta/manuel.webmanifest': ['tarjeta/manuel.webmanifest', 'application/manifest+json'],
  '/tarjeta/qr-enrique.png': ['tarjeta/qr-enrique.png', 'image/png'], '/tarjeta/qr-manuel.png': ['tarjeta/qr-manuel.png', 'image/png'],
  '/tarjeta/icono-180.png': ['tarjeta/icono-180.png', 'image/png'], '/tarjeta/icono-192.png': ['tarjeta/icono-192.png', 'image/png'],
  '/tarjeta/icono-512.png': ['tarjeta/icono-512.png', 'image/png'], '/tarjeta/icono-maskable.png': ['tarjeta/icono-maskable.png', 'image/png'],
  '/web/listones.glb': ['web/listones.glb', 'model/gltf-binary'], '/web/muestras.glb': ['web/muestras.glb', 'model/gltf-binary'],
  '/gestion/gestion.css': ['gestion/gestion.css', 'text/css'], '/gestion/gestion.js': ['gestion/gestion.js', 'text/javascript'],
  '/acceso.css': ['acceso.css', 'text/css'], '/acceso.js': ['acceso.js', 'text/javascript'], '/app.js': ['app.js', 'text/javascript'], '/estilo.css': ['estilo.css', 'text/css'],
  '/ui.js': ['ui.js', 'text/javascript'], '/datos.js': ['datos.js', 'text/javascript'], '/panel.js': ['panel.js', 'text/javascript'],
  '/ficha.js': ['ficha.js', 'text/javascript'], '/informe.js': ['informe.js', 'text/javascript'],
  '/oferta.js': ['oferta.js', 'text/javascript'],
  '/asistente.js': ['asistente.js', 'text/javascript'],
  '/visita.js': ['visita.js', 'text/javascript'], '/fotos.js': ['fotos.js', 'text/javascript'], '/hueco.js': ['hueco.js', 'text/javascript'],
  '/cuentas.js': ['cuentas.js', 'text/javascript'], '/cobros.js': ['cobros.js', 'text/javascript'],
  '/calendario.js': ['calendario.js', 'text/javascript'], '/pedido.js': ['pedido.js', 'text/javascript'],
  '/monograma-limpio.png': ['monograma-limpio.png', 'image/png'], '/monograma.png': ['monograma.png', 'image/png'],
};
// El panel vive fuera de public/ para que ningún servidor estático lo entregue sin sesión.
const PRIVADAS = { '/admin': ['../privado/gestion.html', 'text/html'], '/admin/herramientas': ['../privado/panel.html', 'text/html'] };
const ACCESO = ['acceso.html', 'text/html'];
const COOKIE = 'ms_sesion';
const DURACION_SESION = 12 * 60 * 60 * 1000;
const resumen = (t) => createHash('sha256').update(String(t)).digest();
const leerCookie = (req) => (String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{13}\\.[a-f0-9]{64})`)) || [])[1];

const CABECERAS = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store',
};

export function calcularTodo(cuerpo) {
  const mueble = validarMueble(cuerpo.mueble);
  const diseno = normalizarDiseno(cuerpo.diseno, mueble);
  const despiece = calcularDespiece(mueble, diseno);
  const t = cuerpo.tablero || {};
  const acotar = (v, min, max, def) => { const n = Number(v); return v !== '' && v != null && n >= min && n <= max ? n : def; };
  const opciones = {
    largoTablero: acotar(t.largo, 600, 4200, 2440), anchoTablero: acotar(t.ancho, 600, 2200, 1220),
    sierra: acotar(t.sierra, 0, 10, 4), veta: Boolean(t.veta),
  };
  const principal = optimizarCorte(despiece.piezas.filter((p) => p.tablero === 'principal'), opciones);
  const trasera = optimizarCorte(despiece.piezas.filter((p) => p.tablero === 'trasera'), opciones);
  const noCaben = [...principal.noCaben, ...trasera.noCaben];
  const precios = validarPrecios(cuerpo.precios);
  const presupuesto = noCaben.length ? null : calcularPresupuesto({
    tablerosPrincipal: principal.tableros.length, tablerosTrasera: trasera.tableros.length,
    cantoMetros: despiece.cantoMetros, herrajes: despiece.herrajes,
  }, precios);
  return { mueble, diseno, despiece, corte: { opciones, principal, trasera, noCaben }, presupuesto, precios };
}

export function calcularPedido(cuerpo) {
  if (!Array.isArray(cuerpo.muebles) || !cuerpo.muebles.length || cuerpo.muebles.length > 60) throw new ErrorDatos('El pedido admite de 1 a 60 muebles');
  const calculos = cuerpo.muebles.map((m) => calcularTodo(m ?? {}));
  return { ...reunirPedido(calculos), referencias: calculos.map((_, i) => letra(i)) };
}

async function leerJson(req, maximo = 20_000) {
  // Exigir JSON impide que otra web envíe formularios a este servidor.
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new ErrorDatos('Formato no admitido');
  let total = 0;
  const trozos = [];
  for await (const c of req) {
    total += c.length;
    if (total > maximo) throw new ErrorDatos('Petición demasiado grande');
    trozos.push(c);
  }
  try { return JSON.parse(Buffer.concat(trozos).toString('utf8')) || {}; } catch { throw new ErrorDatos('JSON no válido'); }
}

// La sesión va firmada en la propia cookie (caducidad + HMAC), así funciona también en Vercel,
// donde cada petición puede caer en una instancia distinta y no hay memoria compartida.
export function crearManejador(env = process.env, opciones = {}) {
  let almacenListo;
  const almacen = () => (almacenListo ||= (opciones.almacen ? Promise.resolve(opciones.almacen) : crearAlmacen(env))
    .catch((e) => { almacenListo = null; throw e; }));
  const llamadas = [];
  const cerradas = new Set();   // sesiones cerradas con «Cerrar sesión» en esta instancia
  const fallos = [];
  const envios = new Map();   // IP -> marcas de tiempo de solicitudes enviadas (antispam)
  const enVercel = env.VERCEL === '1';
  const secreto = () => createHash('sha256').update(`ms-sesion:${env.SESSION_SECRET || ''}:${env.ADMIN_PASSWORD}`).digest();
  const firmar = (caduca) => `${caduca}.${createHmac('sha256', secreto()).update(String(caduca)).digest('hex')}`;
  const conSesion = (req) => {
    const t = leerCookie(req);
    if (!t || !env.ADMIN_PASSWORD || cerradas.has(t)) return false;
    const caduca = Number(t.split('.')[0]);
    if (!(caduca > Date.now())) return false;
    return timingSafeEqual(Buffer.from(firmar(caduca)), Buffer.from(t));
  };
  const atributos = `HttpOnly; SameSite=Strict; Path=/${enVercel ? '; Secure' : ''}`;
  const claveCorrecta = (clave) => Boolean(env.ADMIN_PASSWORD) && typeof clave === 'string'
    && timingSafeEqual(resumen(clave), resumen(env.ADMIN_PASSWORD));
  const hayCupo = () => {
    const ahora = Date.now();
    while (llamadas.length && ahora - llamadas[0] > 60_000) llamadas.shift();
    if (llamadas.length >= 10) return false;
    llamadas.push(ahora);
    return true;
  };
  return async (req, res) => {
    const enviar = (codigo, datos, tipo = 'application/json', extra = {}) => {
      const texto = /^(text\/|application\/(json|manifest\+json))/.test(tipo);
      res.writeHead(codigo, { ...CABECERAS, ...extra, 'content-type': texto ? `${tipo}; charset=utf-8` : tipo });
      res.end(tipo === 'application/json' ? JSON.stringify(datos) : datos);
    };
    try {
      // En local solo se atiende a localhost (protege contra "DNS rebinding"); en Vercel el dominio lo pone la plataforma.
      if (!enVercel && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return enviar(403, { error: 'Host no permitido' });
      const url = new URL(req.url, 'http://localhost');
      // En Vercel todas las rutas dinámicas llegan a /api/index con la ruta original en ?__ruta=
      const ruta = (url.pathname === '/api/index' && url.searchParams.get('__ruta')) || url.pathname;
      if (req.method === 'GET' && ESTATICOS[ruta]) {
        const [archivo, tipo] = ESTATICOS[ruta];
        return enviar(200, await readFile(new URL(`public/${archivo}`, import.meta.url)), tipo);
      }
      // Fotos de proyectos: solo nombres del tipo /web/fotos/g/f071.jpg (sin rutas arbitrarias)
      const foto = req.method === 'GET' && ruta.match(/^\/web\/fotos\/(g|p)\/(f\d{3})\.jpg$/);
      if (foto) {
        try { return enviar(200, await readFile(new URL(`public/web/fotos/${foto[1]}/${foto[2]}.jpg`, import.meta.url)), 'image/jpeg'); }
        catch { return enviar(404, { error: 'No encontrado' }); }
      }
      if (req.method === 'GET' && PRIVADAS[ruta]) {
        const [archivo, tipo] = conSesion(req) ? PRIVADAS[ruta] : ACCESO;
        return enviar(200, await readFile(new URL(`public/${archivo}`, import.meta.url)), tipo);
      }
      if (req.method === 'POST' && ruta === '/api/acceso') {
        const cuerpo = await leerJson(req, 2_000);
        if (!env.ADMIN_PASSWORD) return enviar(503, { error: 'Falta configurar ADMIN_PASSWORD en el archivo .env' });
        const ahora = Date.now();
        while (fallos.length && ahora - fallos[0] > 60_000) fallos.shift();
        if (fallos.length >= 5) return enviar(429, { error: 'Demasiados intentos, espera un minuto' });
        if (!claveCorrecta(cuerpo.clave)) { fallos.push(ahora); return enviar(401, { error: 'Contraseña incorrecta' }); }
        const token = firmar(ahora + DURACION_SESION);
        return enviar(200, { ok: true }, 'application/json',
          { 'set-cookie': `${COOKIE}=${token}; ${atributos}; Max-Age=${DURACION_SESION / 1000}` });
      }
      // Solicitud de presupuesto desde la web pública (sin sesión)
      if (req.method === 'POST' && ruta === '/api/contacto') {
        const cuerpo = await leerJson(req, 6_000);
        if (cuerpo.empresa) return enviar(200, { ok: true });   // campo trampa: solo lo rellenan los robots
        const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        const ahora = Date.now(), marcas = (envios.get(ip) || []).filter((t) => ahora - t < 10 * 60_000);
        if (marcas.length >= 4) return enviar(429, { error: 'Has enviado varias solicitudes seguidas; llámanos o espera unos minutos' });
        const solicitud = validarSolicitud(cuerpo);
        envios.set(ip, [...marcas, ahora]);
        const a = await almacen();
        const { id } = await modificar(a, guardarSolicitud, solicitud);
        const correo = await enviarSolicitud(env, solicitud, opciones.fetch, opciones.smtp).catch((e) => { console.error(e.message); return 'error'; });
        await modificar(a, marcarSolicitud, { id, correo }).catch(() => {});
        return enviar(200, { ok: true });
      }
      if (req.method === 'POST' && ruta === '/api/salir') {
        const t = leerCookie(req);
        if (t) cerradas.add(t);
        return enviar(200, { ok: true }, 'application/json', { 'set-cookie': `${COOKIE}=; ${atributos}; Max-Age=0` });
      }
      // Todo lo demás de la API es del panel de administración.
      if (ruta.startsWith('/api/') && !conSesion(req)) return enviar(401, { error: 'Inicia sesión en el panel de administración' });
      // ---- Registro del taller (clientes, ingresos y gastos) ----
      if (ruta.startsWith('/api/registro')) {
        const OPS = { '/api/registro/movimiento': guardarMovimiento, '/api/registro/movimiento/borrar': borrarMovimiento,
          '/api/registro/cliente': guardarCliente, '/api/registro/cliente/borrar': borrarCliente,
          '/api/registro/solicitud': marcarSolicitud, '/api/registro/solicitud/borrar': borrarSolicitud };
        if (req.method === 'GET' && ruta === '/api/registro') return enviar(200, publico((await (await almacen()).leer()).datos));
        if (req.method === 'GET' && ruta === '/api/registro/excel') {
          const nombre = `magana-y-sanchez-${new Date().toISOString().slice(0, 10)}.csv`;
          return enviar(200, csv((await (await almacen()).leer()).datos), 'text/csv', { 'content-disposition': `attachment; filename="${nombre}"` });
        }
        if (req.method === 'POST' && OPS[ruta]) {
          const { datos, id } = await modificar(await almacen(), OPS[ruta], await leerJson(req, 20_000));
          return enviar(200, { id, ...publico(datos) });
        }
      }
      if (req.method === 'GET' && ruta === '/api/estado') return enviar(200, { proveedores: disponibles(env), precios: PRECIOS_EJEMPLO });
      if (req.method === 'POST' && ruta === '/api/disenar') {
        const cuerpo = await leerJson(req);
        if (!hayCupo()) return enviar(429, { error: 'Demasiadas peticiones, espera un minuto' });
        const mueble = validarMueble(cuerpo.mueble);
        return enviar(200, await disenar(mueble, Array.isArray(cuerpo.proveedores) ? cuerpo.proveedores : [], env));
      }
      if (req.method === 'POST' && ruta === '/api/asistente') {
        const cuerpo = await leerJson(req);
        if (cuerpo.ia && cuerpo.texto && proveedorAsistente(env) && !hayCupo()) return enviar(429, { error: 'Demasiadas peticiones, espera un minuto' });
        return enviar(200, await asistir(cuerpo, env));
      }
      if (req.method === 'POST' && ruta === '/api/imagen') {
        const cuerpo = await leerJson(req, 4_000_000);
        const mueble = validarMueble(cuerpo.mueble);
        const diseno = normalizarDiseno(cuerpo.diseno, mueble);
        const foto = leerFoto(cuerpo.foto);
        if (!imagenDisponible(env)) return enviar(400, { error: 'Para generar imágenes añade una clave de OpenAI o Gemini en .env' });
        if (!hayCupo()) return enviar(429, { error: 'Demasiadas peticiones, espera un minuto' });
        return enviar(200, await generarImagenes(mueble, diseno, foto, env));
      }
      if (req.method === 'POST' && ruta === '/api/calcular') return enviar(200, calcularTodo(await leerJson(req)));
      if (req.method === 'POST' && ruta === '/api/pedido') return enviar(200, calcularPedido(await leerJson(req, 150_000)));
      return enviar(404, { error: 'No encontrado' });
    } catch (e) {
      if (e instanceof ErrorDatos || e instanceof ErrorRegistro) return enviar(400, { error: e.message });
      console.error(e.message);
      return enviar(500, { error: 'Error interno' });
    }
  };
}

export function crearServidor(env = process.env) {
  return http.createServer(crearManejador(env));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  crearServidor().listen(PUERTO, '127.0.0.1', () => console.log(`Plataforma en http://localhost:${PUERTO}`));
}
