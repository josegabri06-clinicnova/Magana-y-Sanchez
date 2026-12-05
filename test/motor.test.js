import test from 'node:test';
import assert from 'node:assert/strict';
import { validarMueble, calcularDespiece, normalizarDiseno, repartirAnchos } from '../lib/despiece.js';
import { optimizarCorte } from '../lib/corte.js';
import { ejemplos, extraerJson } from '../lib/ia.js';
import { calcularTodo, crearServidor } from '../server.js';
import { leerFoto } from '../lib/imagen.js';

const base = { tipo: 'armario', ancho: 1800, alto: 2400, fondo: 600 };

test('los anchos de módulo suman exactamente el hueco', () => {
  const a = repartirAnchos(1743, [1, 1.3, 0.7]);
  assert.equal(a.reduce((x, y) => x + y), 1743);
});

test('despiece: laterales y anchos interiores', () => {
  const m = validarMueble(base);
  const d = normalizarDiseno({ modulos: [{ tipo: 'baldas', cantidad: 3 }, { tipo: 'baldas', cantidad: 3 }] }, m);
  const r = calcularDespiece(m, d);
  const lateral = r.piezas.find((p) => p.nombre === 'Lateral');
  assert.deepEqual([lateral.largo, lateral.ancho, lateral.cantidad], [2400, 592, 2]);
  assert.equal(r.geometria.modulos.reduce((s, x) => s + x.ancho, 0) + 3 * 19, 1800);
});

test('corte: sin solapes, dentro del tablero y respetando la sierra', () => {
  for (const tipo of ['armario', 'estanteria', 'mueble_bajo']) {
    const m = validarMueble({ ...base, tipo, alto: tipo === 'mueble_bajo' ? 800 : 2200 });
    for (const { diseno } of ejemplos(m)) {
      const piezas = calcularDespiece(m, diseno).piezas;
      const c = optimizarCorte(piezas, { largoTablero: 2440, anchoTablero: 1220, sierra: 4 });
      assert.equal(c.noCaben.length, 0);
      assert.equal(c.tableros.flat().length, piezas.reduce((s, p) => s + p.cantidad, 0));
      for (const t of c.tableros) {
        t.forEach((p, i) => {
          assert.ok(p.x >= 10 && p.y >= 10 && p.x + p.l <= 2430 && p.y + p.a <= 1210);
          for (const q of t.slice(i + 1)) {
            assert.ok(p.x + p.l + 4 <= q.x || q.x + q.l + 4 <= p.x || p.y + p.a + 4 <= q.y || q.y + q.a + 4 <= p.y);
          }
        });
      }
    }
  }
});

test('una respuesta rara de la IA queda acotada', () => {
  const m = validarMueble(base);
  const d = normalizarDiseno(extraerJson('```json\n{"modulos":[{"tipo":"x","cantidad":999,"peso":-4}]}\n```'), m);
  assert.deepEqual(d.modulos, [{ tipo: 'baldas', cantidad: 10, peso: 0.5 }]);
});

test('medidas imposibles se rechazan', () => {
  assert.throws(() => validarMueble({ ...base, ancho: 99999 }));
});

test('presupuesto completo y aviso si una pieza no cabe', () => {
  const diseno = { modulos: [{ tipo: 'puertas', cantidad: 2 }, { tipo: 'cajones', cantidad: 3 }] };
  assert.ok(calcularTodo({ mueble: base, diseno }).presupuesto.total > 0);
  const r = calcularTodo({ mueble: { ...base, alto: 2600 }, diseno });
  assert.equal(r.presupuesto, null);
  assert.ok(r.corte.noCaben.length > 0);
});

test('imagen: se rechaza lo que no sea una foto JPEG y el servidor avisa sin claves', async () => {
  assert.throws(() => leerFoto('data:image/svg+xml;base64,PHN2Zz4='));
  assert.equal(leerFoto(''), null);
  const s = crearServidor({ ADMIN_PASSWORD: 'taller' }).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const base_ = `http://127.0.0.1:${s.address().port}`;
  const acceso = await fetch(`${base_}/api/acceso`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave: 'taller' }) });
  const cookie = acceso.headers.get('set-cookie').split(';')[0];
  const r = await fetch(`${base_}/api/imagen`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ mueble: base, diseno: { modulos: [{ tipo: 'baldas' }] } }),
  });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /clave/);
  s.close();
});
