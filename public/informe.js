// Números de un cálculo (presupuesto, despiece, corte y avisos). Lo usan el diseñador y la ficha.
import { el, eur } from './ui.js';

const fila = (celdas, etiqueta = 'td', atributos = {}) => el('tr', atributos, ...celdas.map((c) => el(etiqueta, {}, String(c))));

function tablaPresupuesto({ presupuesto: p, corte }) {
  if (!p) return el('table', {}, fila([`Sin presupuesto: no caben en el tablero ${corte.noCaben.join(', ')}. Cambia el tablero, la veta o divide el mueble.`]));
  return el('table', {}, fila(['Concepto', 'Cantidad', 'Precio', 'Importe'], 'th'),
    ...p.lineas.map((l) => fila([l.concepto, l.cantidad.toLocaleString('es-ES'), eur(l.precio), eur(l.importe)])),
    fila(['Margen', '', '', eur(p.margen)]), fila(['Base imponible', '', '', eur(p.base)]),
    fila(['IVA', '', '', eur(p.iva)]), fila(['Total', '', '', eur(p.total)], 'td', { class: 'total-fila' }));
}

function tablaPiezas({ despiece }) {
  return el('table', {}, fila(['Pieza', 'Cant.', 'Largo', 'Ancho', 'Grosor'], 'th'),
    ...despiece.piezas.map((p) => fila([p.nombre, p.cantidad, p.largo, p.ancho, p.grosor])));
}

// Un tablero con sus piezas colocadas. `marca` antepone una referencia a cada pieza.
export function tablero(puestas, { largoTablero: L, anchoTablero: A }, titulo, marca) {
  const s = el('svg', { viewBox: `0 0 ${L} ${A}`, role: 'img', 'aria-label': titulo }, el('rect', { width: L, height: A, fill: '#f3ece4' }));
  for (const p of puestas) {
    s.append(el('rect', { x: p.x, y: p.y, width: p.l, height: p.a, fill: '#dcb68c', stroke: '#664320', 'stroke-width': 4 }, el('title', {}, p.nombre)));
    const medida = [marca?.(p), `${p.girada ? p.a : p.l}×${p.girada ? p.l : p.a}`].filter(Boolean).join(' ');
    if (p.l > 260 && p.a > 80) s.append(el('text', { x: p.x + p.l / 2, y: p.y + p.a / 2 + 20, 'text-anchor': 'middle', 'font-size': Math.min(60, p.l / (marca ? 11 : 9)), fill: '#1d130b' }, medida));
    else if (p.l > 400 && p.a >= 55) s.append(el('text', { x: p.x + p.l / 2, y: p.y + p.a / 2 + 14, 'text-anchor': 'middle', 'font-size': 40, fill: '#1d130b' }, medida));
    else if (marca) s.append(el('text', { x: p.x + p.l / 2, y: p.y + p.a / 2 + 14, 'text-anchor': 'middle', 'font-size': 40, fill: '#1d130b' }, marca(p)));
  }
  return el('figure', {}, s, el('figcaption', {}, `${titulo} · ${L} × ${A}`));
}

function planCorte({ corte }) {
  return el('div', { class: 'corte' }, ...[['Tablero', corte.principal], ['Trasera', corte.trasera]]
    .flatMap(([nombre, c]) => c.tableros.map((puestas, i) => tablero(puestas, corte.opciones, `${nombre} ${i + 1} de ${c.tableros.length}`))));
}

const herrajes = ({ despiece: { herrajes: h } }) => `Bisagras: ${h.bisagras} · Guías: ${h.guias} · Tiradores: ${h.tiradores} · Soportes: ${h.soportes} · Barras: ${h.barras}`;

export function cifras({ despiece, corte }) {
  return [['Tableros', corte.principal.tableros.length + corte.trasera.tableros.length], ['Canto', `${despiece.cantoMetros.toLocaleString('es-ES')} m`],
    ['Aprovechamiento', `${corte.principal.aprovechamiento} %`], ['Piezas', despiece.piezas.reduce((s, p) => s + p.cantidad, 0)]]
    .map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v))));
}

export function informe(calculo, activa, alCambiar) {
  const apartados = [
    ['presupuesto', 'Presupuesto', () => [el('div', { class: 'scroll' }, tablaPresupuesto(calculo))]],
    ['despiece', 'Despiece', () => [el('div', { class: 'scroll' }, tablaPiezas(calculo)), el('p', { class: 'nota' }, herrajes(calculo))]],
    ['corte', 'Plan de corte', () => [planCorte(calculo)]],
    ['avisos', `Avisos (${calculo.despiece.avisos.length})`, () => [el('ul', { class: 'avisos' }, ...calculo.despiece.avisos.map((a) => el('li', {}, a)))]],
  ];
  const paneles = apartados.map(([id, nombre, contenido]) => el('div', { class: 'panel-pestana', 'data-panel': id, role: 'tabpanel' },
    el('h3', { class: 'solo-imprimir' }, id === 'avisos' ? 'Avisos' : nombre), ...contenido()));
  const botones = apartados.map(([id, nombre]) => el('button', { type: 'button', role: 'tab', 'data-id': id, onclick: () => { ver(id); alCambiar(id); } }, nombre));
  function ver(id) {
    paneles.forEach((p) => p.classList.toggle('activo', p.dataset.panel === id));
    botones.forEach((b) => { b.classList.toggle('activo', b.dataset.id === id); b.setAttribute('aria-selected', String(b.dataset.id === id)); });
  }
  ver(activa);
  return [el('div', { class: 'pestanas no-imprimir', role: 'tablist' }, ...botones), ...paneles];
}

// Entrecomilla y desactiva lo que una hoja de cálculo pudiera tomar por fórmula.
const celda = (v) => (typeof v === 'string' ? `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` : v);

export function descargarFilas(filas, nombre) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + filas.map((f) => f.map(celda).join(';')).join('\n')], { type: 'text/csv' }));
  const limpio = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  el('a', { href: url, download: `${limpio}.csv` }).click();
  URL.revokeObjectURL(url);
}

export function descargarCsv(muebles, nombre) {
  descargarFilas([['Mueble', 'Pieza', 'Cantidad', 'Largo', 'Ancho', 'Grosor'], ...muebles.flatMap(({ nombre: mueble, calculo }) =>
    calculo.despiece.piezas.map((p) => [mueble, p.nombre, p.cantidad, p.largo, p.ancho, String(p.grosor).replace('.', ',')]))], `despiece-${nombre || 'mueble'}`);
}
