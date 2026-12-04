import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarHueco } from '../public/hueco.js';

const armario = { tipo: 'armario', ancho: 2400, alto: 2400, fondo: 600 };

test('en un hueco manda la medida menor y avisa de los desplomes', () => {
  const r = analizarHueco({ anchos: ['2412', '2395', '2408'], altos: [2500, 2498, 2501] }, armario);
  assert.deepEqual([r.ancho, r.alto, r.encaje], [2395, 2498, 'no']);
  assert.deepEqual(r.cambios, { ancho: 2385, alto: 2488 });
  assert.ok(r.avisos.some((a) => a.includes('17 mm')));
});

test('un mueble exento solo se reduce si no cabe', () => {
  const bajo = { tipo: 'mueble_bajo', ancho: 1800, alto: 550, fondo: 450 };
  const r = analizarHueco({ anchos: [3000], altos: [2500], fondo: 400, holgura: 5 }, bajo);
  assert.deepEqual(r.cambios, { fondo: 400 });
  assert.equal(r.encaje, 'no');
});

test('sin ancho o sin alto no hay cuentas; holgura justa se señala', () => {
  assert.equal(analizarHueco({ anchos: [2000] }, armario), null);
  assert.equal(analizarHueco({ anchos: [2404], altos: [2450], holgura: '' }, armario).encaje, 'justo');
});
