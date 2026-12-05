export const $ = (s) => document.querySelector(s);
const SVG = ['svg', 'rect', 'line', 'text', 'title', 'path', 'circle'];

// Todo el texto se inserta con textContent: ningún dato se ejecuta como HTML.
export function el(etiqueta, atributos = {}, ...hijos) {
  const n = SVG.includes(etiqueta) ? document.createElementNS('http://www.w3.org/2000/svg', etiqueta) : document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  n.append(...hijos.filter((h) => h !== null && h !== undefined && h !== false));
  return n;
}

export async function api(ruta, cuerpo) {
  const r = await fetch(ruta, cuerpo ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) } : undefined);
  if (r.status === 401) { location.href = '/admin'; throw new Error('Sesión caducada'); }
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Error');
  return d;
}

export const eur = (n, decimales = 2) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: true });

export const fecha = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

let temporizador;
export function avisar(texto, error = false) {
  const a = $('#aviso');
  a.textContent = texto;
  a.className = error ? 'visible error' : 'visible';
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { a.className = ''; }, error ? 6000 : 3000);
}

const ICONOS = {
  inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  asistente: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5',
  disenar: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  proyectos: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v13h-4z',
  clientes: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 010 7M18 14c2.5 1 4 3.5 4 7',
  presupuestos: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
};
export const icono = (nombre) => el('svg', { viewBox: '0 0 24 24', class: 'icono', 'aria-hidden': 'true' },
  el('path', { d: ICONOS[nombre], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

// Alzado frontal a escala a partir de la geometría calculada.
export function dibujar(g, { activo, alElegir } = {}) {
  const { ancho, alto, grosor: t, zocalo, modulos } = g;
  const s = el('svg', { viewBox: `-10 -10 ${ancho + 20} ${alto + 20}`, class: 'alzado', role: 'img', 'aria-label': 'Alzado frontal' });
  const rect = (x, y, w, h, fill) => s.append(el('rect', { x, y, width: Math.max(w, 1), height: Math.max(h, 1), fill, stroke: '#6b4424', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }));
  rect(0, 0, ancho, alto, '#d9b48a');
  const base = alto - zocalo - t;
  let x = t;
  for (const m of modulos) {
    const h = base - t;
    rect(x, t, m.ancho, h, '#f3e6d4');
    const baldas = (n) => { for (let i = 1; i <= n; i++) rect(x, t + (h * i) / (n + 1), m.ancho, t, '#c79a6b'); };
    if (m.tipo === 'baldas') baldas(m.cantidad);
    if (m.tipo === 'puertas') {
      const w = m.ancho / m.hojas;
      for (let i = 0; i < m.hojas; i++) {
        rect(x + i * w + 4, t + 4, w - 8, h - 8, '#c99763');
        const tx = m.hojas === 2 && i === 1 ? x + w + 30 : x + (i + 1) * w - 45;
        rect(tx, t + h / 2 - 70, 15, 140, '#3a2a1c');
      }
    }
    if (m.tipo === 'cajones') {
      const tapa = alto - zocalo - m.altoFrente * m.cantidad;
      if (tapa > 150) rect(x, tapa, m.ancho, t, '#c79a6b');
      for (let i = 0; i < m.cantidad; i++) {
        const y = alto - zocalo - m.altoFrente * (i + 1);
        rect(x + 4, y + 4, m.ancho - 8, m.altoFrente - 8, '#b9824f');
        rect(x + m.ancho / 2 - 60, y + m.altoFrente / 2 - 7, 120, 14, '#3a2a1c');
      }
    }
    if (m.tipo === 'colgar') {
      const y = m.cantidad ? t + 350 : t + 40;
      if (m.cantidad) rect(x, y, m.ancho, t, '#c79a6b');
      rect(x + 10, y + 80, m.ancho - 20, 18, '#8a8a8a');
    }
    if (alElegir) {
      const i = modulos.indexOf(m);
      const zona = el('rect', { x, y: t, width: m.ancho, height: h, class: i === activo ? 'zona activa' : 'zona', tabindex: 0, role: 'button', 'aria-label': `Módulo ${i + 1}`, 'vector-effect': 'non-scaling-stroke',
        onclick: () => alElegir(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alElegir(i); } } });
      s.append(zona);
    }
    x += m.ancho + t;
  }
  return s;
}

// Iconos de cada tipo de mueble.
const SILUETAS = {
  armario: 'M10 4h28v36H10zM24 4v36M20 20v6M28 20v6M12 40v4M36 40v4',
  estanteria: 'M12 4h24v40H12zM12 14h24M12 24h24M12 34h24',
  mueble_bajo: 'M4 16h40v20H4zM18 16v20M31 16v20M31 26h13M10 36v5M38 36v5',
};
export const silueta = (tipo) => el('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' },
  el('path', { d: SILUETAS[tipo], fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
