import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearServidor } from '../server.js';

async function servidor(env) {
  const s = crearServidor(env).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  return { s, url: `http://127.0.0.1:${s.address().port}` };
}
const json = (cuerpo, extra = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(cuerpo) });

test('la web pública está en / y el panel pide contraseña en /admin', async () => {
  const { s, url } = await servidor({ ADMIN_PASSWORD: 'secreta' });
  try {
    const web = await (await fetch(url + '/')).text();
    assert.match(web, /Carpintería a medida en Murcia/);
    assert.match(web, /Panel de administración/);
    assert.match(web, /href="\/admin"/);
    const admin = await (await fetch(url + '/admin')).text();
    assert.match(admin, /form-acceso/);
    assert.doesNotMatch(admin, /v-panel/);
    assert.equal((await fetch(url + '/api/estado')).status, 401);
    assert.equal((await fetch(url + '/api/calcular', json({}))).status, 401);
  } finally { s.close(); }
});

test('con la contraseña correcta se entra al panel y al salir se cierra la sesión', async () => {
  const { s, url } = await servidor({ ADMIN_PASSWORD: 'secreta' });
  try {
    assert.equal((await fetch(url + '/api/acceso', json({ clave: 'mala' }))).status, 401);
    const r = await fetch(url + '/api/acceso', json({ clave: 'secreta' }));
    assert.equal(r.status, 200);
    const galleta = r.headers.get('set-cookie');
    assert.match(galleta, /HttpOnly/); assert.match(galleta, /SameSite=Strict/);
    const cookie = galleta.split(';')[0];
    assert.match(await (await fetch(url + '/admin', { headers: { cookie } })).text(), /id="v-apuntar"/);
    assert.equal((await fetch(url + '/api/estado', { headers: { cookie } })).status, 200);
    await fetch(url + '/api/salir', json({}, { cookie }));
    assert.equal((await fetch(url + '/api/estado', { headers: { cookie } })).status, 401);
  } finally { s.close(); }
});

test('sin ADMIN_PASSWORD nadie puede entrar y se limitan los intentos', async () => {
  const sin = await servidor({});
  try { assert.equal((await fetch(sin.url + '/api/acceso', json({ clave: '' }))).status, 503); } finally { sin.s.close(); }
  const { s, url } = await servidor({ ADMIN_PASSWORD: 'secreta' });
  try {
    for (let i = 0; i < 5; i++) await fetch(url + '/api/acceso', json({ clave: 'x' + i }));
    assert.equal((await fetch(url + '/api/acceso', json({ clave: 'secreta' }))).status, 429);
  } finally { s.close(); }
});

test('los modelos 3D y las librerías de la web se sirven desde el propio servidor', async () => {
  const { s, url } = await servidor({});
  try {
    for (const [ruta, tipo] of [['/web/monograma.glb', 'model/gltf-binary'], ['/web/armario.glb', 'model/gltf-binary'], ['/web/listones.glb', 'model/gltf-binary'], ['/web/muestras.glb', 'model/gltf-binary'], ['/web/cerezo.jpg', 'image/jpeg'], ['/web/proyectos.js', 'text/javascript'], ['/web/fotos/g/f071.jpg', 'image/jpeg'], ['/web/fotos/p/f141.jpg', 'image/jpeg'], ['/web/vendor/three.min.js', 'text/javascript'], ['/web/web.js', 'text/javascript']]) {
      const r = await fetch(url + ruta);
      assert.equal(r.status, 200, ruta);
      assert.ok(r.headers.get('content-type').startsWith(tipo), ruta);
    }
  } finally { s.close(); }
});

test('en Vercel acepta su dominio, lee la ruta de ?__ruta= y marca la cookie como Secure', async () => {
  const { crearManejador } = await import('../server.js');
  const http = await import('node:http');
  const s = http.createServer(crearManejador({ ADMIN_PASSWORD: 'secreta', VERCEL: '1' })).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}`;
  const host = { host: 'magana-y-sanchez.vercel.app' };
  try {
    const r = await fetch(url + '/api/index?__ruta=/api/acceso', { method: 'POST', headers: { 'content-type': 'application/json', ...host }, body: JSON.stringify({ clave: 'secreta' }) });
    assert.equal(r.status, 200);
    const galleta = r.headers.get('set-cookie');
    assert.match(galleta, /Secure/);
    const cookie = galleta.split(';')[0];
    assert.match(await (await fetch(url + '/api/index?__ruta=/admin', { headers: { cookie, ...host } })).text(), /id="v-apuntar"/);
    assert.equal((await fetch(url + '/api/index?__ruta=/api/estado', { headers: host })).status, 401);
    // una cookie manipulada no sirve
    const falsa = cookie.replace(/\.(.)/, (m, c) => '.' + (c === 'a' ? 'b' : 'a'));
    assert.equal((await fetch(url + '/api/index?__ruta=/api/estado', { headers: { cookie: falsa, ...host } })).status, 401);
  } finally { s.close(); }
});

test('las fotos solo se sirven con nombres válidos', async () => {
  const { s, url } = await servidor({});
  try {
    assert.equal((await fetch(url + '/web/fotos/g/f999.jpg')).status, 404);
    assert.equal((await fetch(url + '/web/fotos/g/..%2F..%2Fserver.js')).status, 404);
  } finally { s.close(); }
});
