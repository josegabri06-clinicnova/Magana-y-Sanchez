import test from 'node:test';
import assert from 'node:assert/strict';
import { rejillaMes, sumarDias, planEstandar, resumenCobros, eventos, atrasados, proximos } from '../public/cuentas.js';
import { calcularPedido } from '../server.js';

test('la rejilla cubre semanas completas de lunes a domingo', () => {
  const dic = rejillaMes(2026, 11);
  assert.deepEqual([dic[0], dic.at(-1), dic.length], ['2026-11-30', '2027-01-03', 35]);
  assert.equal(rejillaMes(2026, 1).length, 35); // febrero de 2026 empieza en domingo
  assert.equal(sumarDias('2026-03-28', 2), '2026-03-30'); // cambio de hora
});

test('el plan 40-40-20 suma exactamente el total y no pone fechas pasadas', () => {
  const plan = planEstandar(1000.01, '2026-12-04', '2026-12-08');
  assert.equal(plan.reduce((s, c) => s + Math.round(c.importe * 100), 0), 100001);
  assert.deepEqual(plan.map((c) => c.fecha), ['2026-12-04', '2026-12-04', '2026-12-08']);
});

test('resumen de cobros: pendiente, atrasado y descuadre', () => {
  const p = { total: 1000, cobros: [{ importe: 400, fecha: '2026-01-01', cobrado: '2026-01-02' }, { importe: 400, fecha: '2026-02-01', cobrado: null }] };
  assert.deepEqual(resumenCobros(p, '2026-03-01'), { total: 1000, cobrado: 400, pendiente: 600, atrasado: 400, descuadre: 200 });
  assert.equal(resumenCobros({ total: 500 }, '2026-03-01').descuadre, 0);
});

test('la agenda reúne fechas y separa lo atrasado de lo que viene', () => {
  const lista = eventos({
    proyectos: [{ id: 'a', nombre: 'A', estado: 'taller', entrega: '2026-12-10', montaje: '2026-12-01', visita: { fecha: '2026-11-01' }, tareas: { medidas: true }, cobros: [{ concepto: 'Señal', importe: 100, fecha: '2026-11-20', cobrado: null }] }],
    citas: [{ id: 'k', fecha: '2026-12-05', hora: '10:00', texto: 'Llamar' }],
  }, '2026-12-04');
  assert.deepEqual(atrasados(lista, '2026-12-04').map((e) => e.tipo), ['cobro', 'montaje']);
  assert.deepEqual(proximos(lista, '2026-12-04', 14).map((e) => e.tipo), ['cita', 'entrega']);
});

test('el pedido suma muebles y nunca pide más tableros juntos que por separado', () => {
  const uno = { mueble: { tipo: 'mueble_bajo', ancho: 1200, alto: 600, fondo: 400 }, diseno: { modulos: [{ tipo: 'puertas', cantidad: 1 }, { tipo: 'cajones', cantidad: 2 }] } };
  const solo = calcularPedido({ muebles: [uno] });
  const tres = calcularPedido({ muebles: [uno, uno, uno] });
  assert.equal(tres.herrajes.bisagras, 3 * solo.herrajes.bisagras);
  assert.deepEqual(tres.referencias, ['A', 'B', 'C']);
  for (const g of tres.grupos) {
    assert.ok(g.juntos <= g.separados);
    assert.equal(g.plan.length, g.juntos);
  }
  const piezas = (r) => r.grupos.flatMap((g) => g.plan.flat()).length;
  assert.equal(piezas(tres), 3 * piezas(solo)); // no se pierde ni se duplica ninguna pieza
  assert.ok(tres.coste.juntos <= tres.coste.separados);
  assert.throws(() => calcularPedido({ muebles: [] }), /de 1 a 60/);
});
