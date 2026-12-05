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
    assert.match(await (await fetch(url + '/admin', { headers: { cookie } })).text(), /v-panel/);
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
    for (const [ruta, tipo] of [['/web/monograma.glb', 'model/gltf-binary'], ['/web/armario.glb', 'model/gltf-binary'], ['/web/listones.glb', 'model/gltf-binary'], ['/web/muestras.glb', 'model/gltf-binary'], ['/web/cerezo.jpg', 'image/jpeg'], ['/web/vendor/three.min.js', 'text/javascript'], ['/web/web.js', 'text/javascript']]) {
      const r = await fetch(url + ruta);
      assert.equal(r.status, 200, ruta);
      assert.ok(r.headers.get('content-type').startsWith(tipo), ruta);
    }
  } finally { s.close(); }
});
