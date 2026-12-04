import http from 'node:http';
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
const ESTATICOS = {
  '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/estilo.css': ['estilo.css', 'text/css'],
  '/ui.js': ['ui.js', 'text/javascript'], '/datos.js': ['datos.js', 'text/javascript'], '/panel.js': ['panel.js', 'text/javascript'],
  '/ficha.js': ['ficha.js', 'text/javascript'], '/informe.js': ['informe.js', 'text/javascript'],
  '/oferta.js': ['oferta.js', 'text/javascript'],
  '/asistente.js': ['asistente.js', 'text/javascript'],
  '/visita.js': ['visita.js', 'text/javascript'], '/fotos.js': ['fotos.js', 'text/javascript'], '/hueco.js': ['hueco.js', 'text/javascript'],
  '/cuentas.js': ['cuentas.js', 'text/javascript'], '/cobros.js': ['cobros.js', 'text/javascript'],
  '/calendario.js': ['calendario.js', 'text/javascript'], '/pedido.js': ['pedido.js', 'text/javascript'],
  '/monograma-limpio.png': ['monograma-limpio.png', 'image/png'], '/monograma.png': ['monograma.png', 'image/png'],
};
const CABECERAS = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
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
  const hayCupo = () => {
    const ahora = Date.now();
    while (llamadas.length && ahora - llamadas[0] > 60_000) llamadas.shift();
    if (llamadas.length >= 10) return false;
    llamadas.push(ahora);
    return true;
  };
  return http.createServer(async (req, res) => {
    const enviar = (codigo, datos, tipo = 'application/json') => {
      res.writeHead(codigo, { ...CABECERAS, 'content-type': tipo.startsWith('image/') ? tipo : `${tipo}; charset=utf-8` });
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
