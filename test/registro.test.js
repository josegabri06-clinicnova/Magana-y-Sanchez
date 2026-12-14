import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { crearManejador } from '../server.js';
import { almacenMemoria, modificar, guardarMovimiento, csv } from '../lib/registro.js';

async function panel(almacen = almacenMemoria()) {
  const s = http.createServer(crearManejador({ ADMIN_PASSWORD: 'taller' }, { almacen })).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}`;
  const a = await fetch(url + '/api/acceso', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave: 'taller' }) });
  const cookie = a.headers.get('set-cookie').split(';')[0];
  const post = async (ruta, cuerpo) => { const r = await fetch(url + ruta, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(cuerpo) }); return { status: r.status, ...(await r.json()) }; };
  const get = (ruta) => fetch(url + ruta, { headers: { cookie } });
  return { s, url, post, get, almacen };
}

test('apuntar un ingreso con un cliente nuevo lo crea y guarda el importe en céntimos', async () => {
  const p = await panel();
  try {
    const r = await p.post('/api/registro/movimiento', { tipo: 'ingreso', fecha: '2026-12-14', importe: '1.250,50', clienteNombre: 'Ana López', trabajo: 'Armario dormitorio', categoria: 'Anticipo' });
    assert.equal(r.status, 200);
    assert.equal(r.clientes.length, 1);
    assert.equal(r.movimientos[0].importe, 125050);
    assert.equal(r.movimientos[0].clienteId, r.clientes[0].id);
    // el mismo nombre (sin importar mayúsculas ni tildes) reutiliza el cliente
    const r2 = await p.post('/api/registro/movimiento', { tipo: 'gasto', fecha: '2026-12-14', importe: 80, clienteNombre: 'ana lopez', trabajo: 'Armario dormitorio', categoria: 'Herrajes' });
    assert.equal(r2.clientes.length, 1);
    assert.equal(r2.movimientos.length, 2);
  } finally { p.s.close(); }
});

test('rechaza datos sin sentido y no deja borrar un cliente con apuntes', async () => {
  const p = await panel();
  try {
    assert.equal((await p.post('/api/registro/movimiento', { tipo: 'ingreso', fecha: '2026-12-14', importe: -5, clienteNombre: 'X' })).status, 400);
    assert.equal((await p.post('/api/registro/movimiento', { tipo: 'gasto', fecha: '2026-02-30', importe: 5 })).status, 400);
    assert.match((await p.post('/api/registro/movimiento', { tipo: 'ingreso', fecha: '2026-12-14', importe: 5 })).error, /cliente/);
    const r = await p.post('/api/registro/movimiento', { tipo: 'ingreso', fecha: '2026-12-01', importe: 100, clienteNombre: 'Bar Pepe' });
    const b = await p.post('/api/registro/cliente/borrar', { id: r.clientes[0].id });
    assert.equal(b.status, 400);
    const m = await p.post('/api/registro/movimiento/borrar', { id: r.movimientos[0].id });
    assert.equal(m.movimientos.length, 0);
    assert.equal((await p.post('/api/registro/cliente/borrar', { id: r.clientes[0].id })).clientes.length, 0);
  } finally { p.s.close(); }
});

test('sin sesión no se puede leer ni escribir el registro', async () => {
  const s = http.createServer(crearManejador({ ADMIN_PASSWORD: 'taller' }, { almacen: almacenMemoria() })).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}`;
  try {
    assert.equal((await fetch(url + '/api/registro')).status, 401);
    assert.equal((await fetch(url + '/api/registro/excel')).status, 401);
    assert.equal((await fetch(url + '/api/registro/movimiento', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 401);
  } finally { s.close(); }
});

test('dos cambios a la vez no se pisan: el segundo se reintenta sobre los datos nuevos', async () => {
  const a = almacenMemoria();
  const escribir = a.escribir.bind(a);
  let colado = false;
  a.escribir = async (d, etag) => {
    if (!colado) { colado = true; await modificar({ ...a, escribir }, guardarMovimiento, { tipo: 'gasto', fecha: '2026-12-01', importe: 10 }); }
    return escribir(d, etag);
  };
  await modificar(a, guardarMovimiento, { tipo: 'gasto', fecha: '2026-12-02', importe: 20 });
  assert.equal((await a.leer()).datos.movimientos.length, 2);
});

test('el Excel (CSV) usa punto y coma, coma decimal y neutraliza fórmulas', () => {
  const t = csv({ clientes: [{ id: 'c', nombre: '=HYPERLINK("x")' }], movimientos: [{ fecha: '2026-12-01', tipo: 'gasto', clienteId: 'c', trabajo: 'Puerta; roble', categoria: 'Material', importe: 12345, nota: '' }] });
  assert.ok(t.startsWith('﻿Fecha;Tipo'));
  assert.match(t, /-123,45/);
  assert.match(t, /"'=HYPERLINK\(""x""\)"/);
  assert.match(t, /"Puerta; roble"/);
});

test('el panel simple está en /admin y el antiguo en /admin/herramientas', async () => {
  const p = await panel();
  try {
    assert.match(await (await p.get('/admin')).text(), /id="v-apuntar"/);
    assert.match(await (await p.get('/admin/herramientas')).text(), /v-panel/);
    const r = await p.get('/api/registro/excel');
    assert.match(r.headers.get('content-disposition'), /attachment/);
  } finally { p.s.close(); }
});
