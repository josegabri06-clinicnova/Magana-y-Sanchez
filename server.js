import http from 'node:http';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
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
  '/': ['web/index.html', 'text/html'], '/web/web.css': ['web/web.css', 'text/css'], '/web/web.js': ['web/web.js', 'text/javascript'],
  '/web/vendor/three.min.js': ['web/vendor/three.min.js', 'text/javascript'], '/web/vendor/GLTFLoader.js': ['web/vendor/GLTFLoader.js', 'text/javascript'],
  '/web/monograma.glb': ['web/monograma.glb', 'model/gltf-binary'], '/web/armario.glb': ['web/armario.glb', 'model/gltf-binary'],
  '/web/roble.jpg': ['web/roble.jpg', 'image/jpeg'], '/web/nogal.jpg': ['web/nogal.jpg', 'image/jpeg'],
  '/web/pino.jpg': ['web/pino.jpg', 'image/jpeg'], '/web/cerezo.jpg': ['web/cerezo.jpg', 'image/jpeg'],
  '/web/listones.glb': ['web/listones.glb', 'model/gltf-binary'], '/web/muestras.glb': ['web/muestras.glb', 'model/gltf-binary'],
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
const PRIVADAS = { '/admin': ['index.html', 'text/html'] };
const ACCESO = ['acceso.html', 'text/html'];
const COOKIE = 'ms_sesion';
const DURACION_SESION = 12 * 60 * 60 * 1000;
const resumen = (t) => createHash('sha256').update(String(t)).digest();
const leerCookie = (req) => (String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`)) || [])[1];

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

export function crearServidor(env = process.env) {
  const llamadas = [];
  const sesiones = new Map();
  const fallos = [];
  const conSesion = (req) => {
    const t = leerCookie(req);
    const caduca = t && sesiones.get(t);
    if (!caduca) return false;
    if (caduca < Date.now()) { sesiones.delete(t); return false; }
    return true;
  };
  const claveCorrecta = (clave) => Boolean(env.ADMIN_PASSWORD) && typeof clave === 'string'
    && timingSafeEqual(resumen(clave), resumen(env.ADMIN_PASSWORD));
  const hayCupo = () => {
    const ahora = Date.now();
    while (llamadas.length && ahora - llamadas[0] > 60_000) llamadas.shift();
    if (llamadas.length >= 10) return false;
    llamadas.push(ahora);
    return true;
  };
  return http.createServer(async (req, res) => {
    const enviar = (codigo, datos, tipo = 'application/json', extra = {}) => {
      const texto = /^(text\/|application\/json)/.test(tipo);
      res.writeHead(codigo, { ...CABECERAS, ...extra, 'content-type': texto ? `${tipo}; charset=utf-8` : tipo });
      res.end(tipo === 'application/json' ? JSON.stringify(datos) : datos);
    };
    try {
      // Solo se atiende a localhost (protege contra "DNS rebinding").
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return enviar(403, { error: 'Host no permitido' });
      const ruta = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && ESTATICOS[ruta]) {
        const [archivo, tipo] = ESTATICOS[ruta];
        return enviar(200, await readFile(new URL(`public/${archivo}`, import.meta.url)), tipo);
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
        const token = randomBytes(32).toString('hex');
        sesiones.set(token, ahora + DURACION_SESION);
        return enviar(200, { ok: true }, 'application/json',
          { 'set-cookie': `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DURACION_SESION / 1000}` });
      }
      if (req.method === 'POST' && ruta === '/api/salir') {
        sesiones.delete(leerCookie(req));
        return enviar(200, { ok: true }, 'application/json', { 'set-cookie': `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
      }
      // Todo lo demás de la API es del panel de administración.
      if (ruta.startsWith('/api/') && !conSesion(req)) return enviar(401, { error: 'Inicia sesión en el panel de administración' });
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
      if (e instanceof ErrorDatos) return enviar(400, { error: e.message });
      console.error(e.message);
      return enviar(500, { error: 'Error interno' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  crearServidor().listen(PUERTO, '127.0.0.1', () => console.log(`Plataforma en http://localhost:${PUERTO}`));
}
