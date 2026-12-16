import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { crearManejador } from '../server.js';
import { almacenMemoria } from '../lib/registro.js';
import { correoSolicitud } from '../lib/correo.js';

async function web(env, opciones) {
  const s = http.createServer(crearManejador({ ADMIN_PASSWORD: 'taller', ...env }, opciones)).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}`;
  const enviar = (c) => fetch(url + '/api/contacto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) });
  return { s, url, enviar };
}
const valida = { nombre: 'Lucía Pérez', telefono: '600 11 22 33', email: 'lucia@ejemplo.es', tipo: 'Cocina', mensaje: 'Cocina en L de 3 m', acepto: true };

test('una solicitud válida se guarda en el panel y se manda al correo del taller', async () => {
  const almacen = almacenMemoria(), llamadas = [];
  const fetchFalso = async (u, o) => { llamadas.push({ u, cuerpo: JSON.parse(o.body), auth: o.headers.authorization }); return new Response('{}', { status: 200 }); };
  const w = await web({ RESEND_API_KEY: 're_prueba' }, { almacen, fetch: fetchFalso });
  try {
    assert.equal((await w.enviar(valida)).status, 200);
    const { datos } = await almacen.leer();
    assert.equal(datos.solicitudes.length, 1);
    assert.equal(datos.solicitudes[0].correo, 'enviado');
    assert.equal(llamadas[0].u, 'https://api.resend.com/emails');
    assert.deepEqual(llamadas[0].cuerpo.to, ['maganaysanchez@gmail.com']);
    assert.equal(llamadas[0].cuerpo.reply_to, 'lucia@ejemplo.es');
    assert.equal(llamadas[0].auth, 'Bearer re_prueba');
  } finally { w.s.close(); }
});

test('con SMTP_USER y SMTP_PASS se envía por SMTP (y tiene prioridad sobre Resend)', async () => {
  const almacen = almacenMemoria(), enviados = [];
  const smtp = { sendMail: async (m) => { enviados.push(m); return { messageId: 'x' }; } };
  const fetchFalso = async () => { throw new Error('no debería llamar a Resend'); };
  const w = await web({ SMTP_USER: 'maganaysanchez@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop', RESEND_API_KEY: 're_prueba' }, { almacen, fetch: fetchFalso, smtp });
  try {
    assert.equal((await w.enviar(valida)).status, 200);
    assert.equal((await almacen.leer()).datos.solicitudes[0].correo, 'enviado');
    assert.equal(enviados.length, 1);
    assert.deepEqual(enviados[0].to, ['maganaysanchez@gmail.com']);
    assert.match(enviados[0].from, /<maganaysanchez@gmail\.com>$/);
    assert.equal(enviados[0].replyTo, '"Lucía Pérez" <lucia@ejemplo.es>');
    assert.match(enviados[0].subject, /Cocina · Lucía Pérez/);
  } finally { w.s.close(); }
});

test('si el SMTP falla la solicitud queda guardada y marcada con error', async () => {
  const almacen = almacenMemoria();
  const smtp = { sendMail: async () => { const e = new Error('Invalid login'); e.code = 'EAUTH'; throw e; } };
  const w = await web({ SMTP_USER: 'a@b.es', SMTP_PASS: 'x' }, { almacen, smtp });
  const errores = console.error; console.error = () => {};
  try {
    assert.equal((await w.enviar(valida)).status, 200);
    assert.equal((await almacen.leer()).datos.solicitudes[0].correo, 'error');
  } finally { console.error = errores; w.s.close(); }
});

test('sin clave de correo la solicitud se guarda igual; el campo trampa y el abuso se frenan', async () => {
  const almacen = almacenMemoria();
  const w = await web({}, { almacen });
  try {
    assert.equal((await w.enviar(valida)).status, 200);
    assert.equal((await almacen.leer()).datos.solicitudes[0].correo, 'sin-configurar');
    assert.equal((await w.enviar({ ...valida, empresa: 'spam' })).status, 200);
    assert.equal((await almacen.leer()).datos.solicitudes.length, 1);
    assert.equal((await w.enviar({ ...valida, telefono: 'abc' })).status, 400);
    assert.equal((await w.enviar({ ...valida, acepto: false })).status, 400);
    for (let i = 0; i < 3; i++) await w.enviar(valida);
    assert.equal((await w.enviar(valida)).status, 429);
  } finally { w.s.close(); }
});

test('el correo escapa lo que escribe el cliente', () => {
  const { html, subject } = correoSolicitud({ ...valida, nombre: '<script>x</script>', mensaje: '<b>hola</b>' });
  assert.doesNotMatch(html, /<script>|<b>hola/);
  assert.match(subject, /Cocina/);
});

test('las tarjetas de visita se sirven sin sesión, con su vCard y su manifiesto', async () => {
  const w = await web({}, { almacen: almacenMemoria() });
  try {
    for (const k of ['enrique', 'manuel']) {
      const pagina = await fetch(`${w.url}/tarjeta/${k}`);
      assert.equal(pagina.status, 200);
      assert.match(await pagina.text(), new RegExp(`data-persona="${k}"`));
      const vcf = await fetch(`${w.url}/tarjeta/${k}.vcf`);
      assert.match(vcf.headers.get('content-type'), /^text\/vcard/);
      assert.match(await vcf.text(), /BEGIN:VCARD[\s\S]*TEL[\s\S]*END:VCARD/);
      const man = await fetch(`${w.url}/tarjeta/${k}.webmanifest`);
      assert.equal(JSON.parse(await man.text()).start_url, `/tarjeta/${k}`);
      assert.equal((await fetch(`${w.url}/tarjeta/qr-${k}.png`)).status, 200);
    }
    assert.equal((await fetch(`${w.url}/tarjeta/sw.js`)).status, 200);
    assert.equal((await fetch(`${w.url}/tarjeta/otro`)).status, 404);
  } finally { w.s.close(); }
});
