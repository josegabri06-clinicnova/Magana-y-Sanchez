import test from 'node:test';
import assert from 'node:assert/strict';
import { asistir, interpretar, limpiarBorrador } from '../lib/asistente.js';
import { calcularTodo } from '../server.js';

const medidas = (t, pregunta) => { const c = interpretar(t, pregunta).cambios; return [c.ancho, c.alto, c.fondo]; };

test('entiende la forma de decir las medidas', () => {
  assert.deepEqual(medidas('de 2,40 por 2,40'), [2400, 2400, undefined]);
  assert.deepEqual(medidas('240 x 220 x 60 cm'), [2400, 2200, 600]);
  assert.deepEqual(medidas('1800x2400x600'), [1800, 2400, 600]);
  assert.deepEqual(medidas('2.400 mm de ancho, alto 2,5 m y fondo 350'), [2400, 2500, 350]);
  assert.deepEqual(medidas('ancho: 180, 60 de fondo y dos metros y medio de alto'), [1800, 2500, 600]);
  assert.deepEqual(medidas('un metro y medio de ancho'), [1500, undefined, undefined]);
  assert.deepEqual(medidas('unos 55', 'fondo'), [undefined, undefined, 550]);
});

test('no inventa medidas y pregunta lo que falta', async () => {
  const r = await asistir({ texto: 'Los clientes quieren un armario de 2,40 por 2,40 en roble, con sitio para abrigos y tres cajones.' });
  assert.equal(r.borrador.fondo, null);
  assert.equal(r.pregunta.campo, 'fondo');
  assert.deepEqual(r.borrador.modulos, [{ tipo: 'colgar', cantidad: 1 }, { tipo: 'cajones', cantidad: 3 }]);
  assert.equal(r.mueble, undefined);
  const fin = await asistir({ texto: '60 cm', borrador: r.borrador, pregunta: 'fondo' });
  assert.equal(fin.pregunta, null);
  assert.equal(fin.mueble.fondo, 600);
  assert.ok(fin.supuestos.some((s) => s.includes('añadido')));
  assert.ok(calcularTodo({ mueble: fin.mueble, diseno: fin.diseno, tablero: { veta: true } }).presupuesto.total > 0);
});

test('permite corregir, quitar y pedir propuesta', async () => {
  let r = await asistir({ texto: 'mueble bajo de 1,6 x 0,8 x 0,45 con puertas y cajones' });
  assert.equal(r.pregunta, null);
  r = await asistir({ texto: 'sin puertas y mejor 8 cajones', borrador: r.borrador });
  assert.deepEqual(r.borrador.modulos, [{ tipo: 'cajones', cantidad: 8 }]);
  assert.ok(r.diseno.modulos.filter((m) => m.tipo === 'cajones').length === 2);
  const p = await asistir({ texto: 'Proponlo tú', borrador: { tipo: 'estanteria', ancho: 1200, alto: 2200, fondo: 350 }, pregunta: 'modulos' });
  assert.equal(p.pregunta, null);
});

test('un borrador manipulado queda limpio', () => {
  const b = limpiarBorrador({ tipo: 'cohete', ancho: 1e9, material: '<script>', modulos: [{ tipo: 'x' }] });
  assert.deepEqual(b, { tipo: null, ancho: null, alto: null, fondo: null, material: null, estilo: null, modulos: null });
});
