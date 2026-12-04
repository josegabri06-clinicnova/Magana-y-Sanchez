// Fotos de obra: se guardan solo en este dispositivo (IndexedDB) y no se envían a nadie.
const NOMBRE = 'taller-fotos';

function abrir() {
  return new Promise((bien, mal) => {
    const r = indexedDB.open(NOMBRE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' }).createIndex('proyecto', 'proyecto');
    r.onsuccess = () => bien(r.result);
    r.onerror = () => mal(r.error);
  });
}

async function operar(modo, accion) {
  const db = await abrir();
  try {
    return await new Promise((bien, mal) => {
      const t = db.transaction('fotos', modo);
      const peticion = accion(t.objectStore('fotos'));
      t.oncomplete = () => bien(peticion.result);
      t.onerror = t.onabort = () => mal(t.error ?? new Error('No se ha podido guardar la foto'));
    });
  } finally { db.close(); }
}

export const listar = (proyecto) => operar('readonly', (s) => s.index('proyecto').getAll(proyecto));
export const meter = (foto) => operar('readwrite', (s) => s.put(foto));
export const sacar = (id) => operar('readwrite', (s) => s.delete(id));
export async function borrarDe(proyecto) {
  for (const f of await listar(proyecto)) await sacar(f.id);
}
export const vaciar = () => new Promise((listo) => {
  const r = indexedDB.deleteDatabase(NOMBRE);
  r.onsuccess = r.onerror = r.onblocked = () => listo();
});

// Reducir y volver a codificar quita la ubicación y otros metadatos de la foto.
export async function reducir(archivo, lado = 1280) {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error('No se puede leer esa foto: usa JPG o PNG'); });
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.8));
  if (!blob) throw new Error('No se puede procesar esa foto');
  return blob;
}
