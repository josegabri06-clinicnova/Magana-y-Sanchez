const form = document.querySelector('#form-acceso');
const mensaje = document.querySelector('#mensaje');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const boton = form.querySelector('button');
  boton.disabled = true;
  mensaje.textContent = '';
  try {
    const r = await fetch('/api/acceso', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clave: form.clave.value }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { location.reload(); return; }
    mensaje.textContent = d.error || 'No se ha podido entrar';
    form.clave.select();
  } catch {
    mensaje.textContent = 'No hay conexión con el servidor';
  } finally {
    boton.disabled = false;
  }
});
