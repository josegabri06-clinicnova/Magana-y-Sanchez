import { ErrorDatos } from './despiece.js';

const TIEMPO_MAX = 150_000;

export const PROVEEDORES_IMAGEN = {
  openai: { nombre: 'OpenAI', clave: 'OPENAI_API_KEY', varModelo: 'OPENAI_IMAGE_MODEL', modelo: 'gpt-image-2.5-flare' },
  gemini: { nombre: 'Google Gemini', clave: 'GEMINI_API_KEY', varModelo: 'GEMINI_IMAGE_MODEL', modelo: 'gemini-3.1-flash-image' },
};

// Solo se admiten fotos JPEG (el navegador las reduce y les quita los metadatos antes de enviarlas).
export function leerFoto(dataUrl) {
  if (!dataUrl) return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl));
  const bytes = m && Buffer.from(m[1], 'base64');
  if (!bytes || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new ErrorDatos('La foto no es válida');
  return { base64: m[1], bytes };
}

export function describir(mueble, diseno, hayFoto) {
  const tipos = { armario: 'armario', estanteria: 'estantería', mueble_bajo: 'mueble bajo' };
  const modulos = diseno.modulos.map((m, i) => {
    const t = { baldas: `${m.cantidad} baldas abiertas`, cajones: `${m.cantidad} cajones en la parte baja`, puertas: 'puertas cerradas', colgar: 'zona abierta con barra para colgar ropa', abierto: 'hueco abierto' }[m.tipo];
    return `${i + 1}) ${t}`;
  }).join('; ');
  return [
    hayFoto ? 'Edita la foto adjunta añadiendo el mueble en el lugar más lógico, sin cambiar el resto de la estancia, su perspectiva ni su luz.'
      : 'Crea una fotografía realista de interiorismo del mueble en una estancia luminosa.',
    `Mueble: ${tipos[mueble.tipo]} a medida de ${mueble.ancho} mm de ancho, ${mueble.alto} mm de alto y ${mueble.fondo} mm de fondo.`,
    `Módulos de izquierda a derecha: ${modulos}.`,
    `Material: ${mueble.material}. Estilo: ${mueble.estilo || 'actual'}. Acabado: ${diseno.acabado}.`,
    `Deseos del cliente (solo como referencia estética): ${mueble.notas || 'ninguno'}.`,
    'Debe ser un mueble fabricable en tablero. Sin texto, cotas ni personas.',
  ].join('\n');
}

async function pedir(url, opciones) {
  const r = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(TIEMPO_MAX), ...opciones });
  if (!r.ok) {
    const pista = { 401: 'clave no válida', 403: 'sin permiso', 404: 'modelo no encontrado, revisa .env', 429: 'límite de uso o sin saldo' }[r.status];
    throw new Error(`Error ${r.status}${pista ? `: ${pista}` : ''}`);
  }
  return r.json();
}

async function openai(key, model, prompt, foto) {
  const authorization = `Bearer ${key}`;
  let d;
  if (foto) {
    const f = new FormData();
    f.set('model', model);
    f.set('prompt', prompt);
    f.set('image', new Blob([foto.bytes], { type: 'image/jpeg' }), 'estancia.jpg');
    d = await pedir('https://api.openai.com/v1/images/edits', { headers: { authorization }, body: f });
  } else {
    d = await pedir('https://api.openai.com/v1/images/generations', { headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify({ model, prompt }) });
  }
  const b64 = d.data?.[0]?.b64_json;
  return b64 && { tipo: 'image/png', b64 };
}

async function gemini(key, model, prompt, foto) {
  const parts = [{ text: prompt }, ...(foto ? [{ inlineData: { mimeType: 'image/jpeg', data: foto.base64 } }] : [])];
  const d = await pedir(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts }] }) });
  const img = (d.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData && !p.thought)?.inlineData;
  return img && { tipo: img.mimeType, b64: img.data };
}

export const imagenDisponible = (env) => Object.values(PROVEEDORES_IMAGEN).some((p) => env[p.clave]);

export async function generarImagenes(mueble, diseno, foto, env) {
  const activos = Object.entries(PROVEEDORES_IMAGEN).filter(([, p]) => env[p.clave]);
  const prompt = describir(mueble, diseno, Boolean(foto));
  const res = await Promise.allSettled(activos.map(async ([id, p]) => {
    const img = await { openai, gemini }[id](env[p.clave], env[p.varModelo] || p.modelo, prompt, foto);
    if (!img || !/^image\/(png|jpeg|webp)$/.test(img.tipo)) throw new Error('no devolvió ninguna imagen');
    return { origen: p.nombre, url: `data:${img.tipo};base64,${img.b64}` };
  }));
  return {
    imagenes: res.filter((r) => r.status === 'fulfilled').map((r) => r.value),
    errores: res.flatMap((r, i) => (r.status === 'rejected' ? [`${activos[i][1].nombre}: ${r.reason?.message}`] : [])),
  };
}
