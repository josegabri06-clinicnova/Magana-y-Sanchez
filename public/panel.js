import { $, el, eur, fecha, dibujar, icono } from './ui.js';
import { datos, guardar, reiniciar, cliente, nombreEstado, cambiarEstado, ESTADOS, FACTURACION } from './datos.js';
import { ficha, medidas } from './ficha.js';
import { visita } from './visita.js';
import { oferta } from './oferta.js';
import { asistente } from './asistente.js';
import { calendario, agendaInicio, subProyectos } from './calendario.js';
import { pedido } from './pedido.js';
import { cobrosProyecto, cobrosGeneral, subPresupuestos } from './cobros.js';
import { hoy, resumenCobros } from './cuentas.js';

const VISTAS = [['inicio', 'Inicio'], ['asistente', 'Asistente'], ['proyectos', 'Proyectos'], ['disenar', 'Diseñar'], ['clientes', 'Clientes'], ['presupuestos', 'Presupuestos']];
const enlace = (p) => `#proyecto/${p.id}`;
const suma = (lista) => lista.reduce((s, p) => s + p.total, 0);
const etiqueta = (e) => el('span', { class: `estado e-${e}` }, nombreEstado(e));
const miniatura = (p) => el('div', { class: 'mini' }, dibujar(p.geometria));

function cabecera(titulo, subtitulo, ...acciones) {
  return el('div', { class: 'cabecera' }, el('div', {}, el('h1', {}, titulo), el('p', {}, subtitulo)), el('div', { class: 'acciones' }, ...acciones));
}
const nuevo = () => el('a', { class: 'boton', href: '#disenar', onclick: () => dispatchEvent(new Event('nuevo-diseno')) }, '+ Nuevo diseño');

function kpi(titulo, valor, detalle, destacado, ruta) {
  return el(ruta ? 'a' : 'div', { class: destacado ? 'caja kpi destacado' : 'caja kpi', ...(ruta && { href: ruta }) }, el('span', {}, titulo), el('strong', {}, valor), el('small', {}, detalle));
}

// Una sola serie: un color, sin leyenda; valor al pasar el ratón o tocar y tabla alternativa.
function grafico() {
  const W = 560, H = 220, base = 190, max = 15000;
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'grafico', role: 'img', 'aria-label': 'Facturación de julio a noviembre' });
  const lectura = el('p', { class: 'lectura', 'aria-live': 'polite' }, `${FACTURACION.at(-1)[0]}: ${eur(FACTURACION.at(-1)[1], 0)}`);
  for (const v of [0, 5000, 10000, 15000]) {
    const y = base - (v / max) * 170;
    s.append(el('line', { x1: 40, x2: W, y1: y, y2: y, stroke: '#ece4da' }), el('text', { x: 32, y: y + 4, 'text-anchor': 'end' }, v ? `${v / 1000}k` : '0'));
  }
  FACTURACION.forEach(([mes, v], i) => {
    const x = 70 + i * 100, h = (v / max) * 170, y = base - h;
    const ver = () => { lectura.textContent = `${mes}: ${eur(v, 0)}`; };
    s.append(el('path', { class: 'barra', d: `M${x} ${base}V${y + 4}q0-4 4-4h36q4 0 4 4V${base}z` }),
      el('text', { x: x + 22, y: base + 20, 'text-anchor': 'middle' }, mes),
      el('rect', { x: x - 25, y: 10, width: 94, height: 200, fill: 'transparent', tabindex: 0, onmouseenter: ver, onfocus: ver, onclick: ver }, el('title', {}, `${mes}: ${eur(v, 0)}`)));
  });
  const tabla = el('details', {}, el('summary', {}, 'Ver como tabla'), el('table', {}, ...FACTURACION.map(([mes, v]) => el('tr', {}, el('td', {}, mes), el('td', {}, eur(v, 0))))));
  return el('div', { class: 'caja' }, el('h2', {}, 'Facturación mensual'), lectura, s, tabla);
}

function inicio() {
  const { proyectos } = datos();
  const en = (...e) => proyectos.filter((p) => e.includes(p.estado));
  const activos = proyectos.filter((p) => p.estado !== 'entregado');
  const cobros = proyectos.filter((p) => p.cobros?.length).map((p) => resumenCobros(p, hoy()));
  const atrasado = cobros.reduce((s, c) => s + c.atrasado, 0);
  const porCobrar = proyectos.flatMap((p) => p.cobros ?? []).filter((c) => !c.cobrado).reduce((s, c) => s + c.importe, 0);
  const sinPedir = en('taller').filter((p) => !p.tareas?.material).length;
  const proximas = [...activos].sort((a, b) => a.entrega.localeCompare(b.entrega)).slice(0, 5);
  const maximo = Math.max(1, ...ESTADOS.map(([e]) => en(e).length));
  return [
    cabecera('Buenos días', new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
      el('a', { class: 'boton secundario', href: '#asistente' }, 'Explicar un encargo'), nuevo()),
    el('div', { class: 'kpis' },
      kpi('Pendiente de respuesta', eur(suma(en('presupuestado')), 0), `${en('presupuestado').length} presupuestos enviados`, true),
      kpi('En producción', eur(suma(en('taller', 'montaje')), 0), `${en('taller', 'montaje').length} encargos en taller o montaje`),
      kpi('Pendiente de cobro', eur(porCobrar, 0), atrasado ? `Atrasado: ${eur(atrasado, 0)}` : 'Nada atrasado', false, '#cobros'),
      kpi('Tableros por cortar', String(en('taller').reduce((s, p) => s + p.tableros, 0)), sinPedir ? `Encargos sin material pedido: ${sinPedir}` : 'Para los encargos en taller', false, '#pedido')),
    el('div', { class: 'rejilla' }, grafico(),
      el('div', { class: 'caja' }, el('h2', {}, 'Estado de los encargos'), ...ESTADOS.map(([e, n]) => {
        const barra = el('i', {});
        barra.style.width = `${(en(e).length / maximo) * 100}%`;
        return el('a', { class: 'embudo', href: '#proyectos' }, el('span', {}, n), el('div', {}, barra), el('b', {}, String(en(e).length)));
      }))),
    el('div', { class: 'rejilla' },
      el('div', { class: 'caja' }, el('h2', {}, 'Próximas entregas'), ...proximas.map((p) => el('a', { class: 'linea-proyecto', href: enlace(p) },
        miniatura(p), el('div', {}, el('b', {}, p.nombre), el('small', {}, cliente(p.cliente))), el('div', { class: 'derecha' }, el('b', {}, fecha(p.entrega)), etiqueta(p.estado))))),
      agendaInicio()),
  ];
}

function proyectos() {
  const mover = (p, e) => { cambiarEstado(p, e); pintar(); };
  return [
    cabecera('Proyectos', 'Cada encargo, desde la primera llamada hasta la entrega', nuevo()),
    subProyectos('proyectos'),
    el('div', { class: 'tablon' }, ...ESTADOS.map(([e, n]) => {
      const lista = datos().proyectos.filter((p) => p.estado === e);
      return el('section', { class: 'columna' }, el('h2', {}, n, el('span', {}, String(lista.length))), ...lista.map((p) => {
        const sel = el('select', { 'aria-label': `Estado de ${p.nombre}`, onchange: (ev) => mover(p, ev.target.value) }, ...ESTADOS.map(([v, t]) => el('option', { value: v }, t)));
        sel.value = p.estado;
        return el('article', { class: 'ficha' },
          el('a', { href: enlace(p) }, miniatura(p), el('b', {}, p.nombre), el('small', {}, cliente(p.cliente)),
            el('div', { class: 'pie' }, el('span', {}, eur(p.total, 0)), el('span', {}, `Entrega ${fecha(p.entrega)}`))), sel);
      }), !lista.length && el('p', { class: 'vacio' }, 'Sin encargos'));
    })),
  ];
}

function clientes() {
  const nombre = el('input', { placeholder: 'Nombre del cliente', maxlength: 60, required: '' });
  const ciudad = el('input', { placeholder: 'Localidad', maxlength: 40 });
  const alta = el('form', { class: 'caja alta', onsubmit: (e) => {
    e.preventDefault();
    if (!nombre.value.trim()) return;
    datos().clientes.unshift({ id: `c${Date.now().toString(36)}`, nombre: nombre.value.trim(), ciudad: ciudad.value.trim(), tipo: 'Particular' });
    guardar(); pintar();
  } }, nombre, ciudad, el('button', {}, 'Añadir cliente'));
  return [
    cabecera('Clientes', 'Quién es, qué ha encargado y cuánto'), alta,
    el('div', { class: 'tarjetas' }, ...datos().clientes.map((c) => {
      const suyos = datos().proyectos.filter((p) => p.cliente === c.id);
      return el('article', { class: 'caja cliente' }, el('div', { class: 'avatar' }, c.nombre.split(' ').slice(-2).map((x) => x[0]).join('').toUpperCase()),
        el('h2', {}, c.nombre), el('small', {}, [c.tipo, c.ciudad].filter(Boolean).join(' · ')),
        el('div', { class: 'pie' }, el('span', {}, `${suyos.length} proyectos`), el('b', {}, eur(suma(suyos), 0))),
        ...suyos.slice(0, 3).map((p) => el('a', { class: 'pie', href: enlace(p) }, el('small', {}, p.nombre), etiqueta(p.estado))));
    })),
  ];
}

function presupuestos() {
  const lista = [...datos().proyectos].sort((a, b) => b.total - a.total);
  return [
    cabecera('Presupuestos', `${lista.length} presupuestos · ${eur(suma(lista), 0)} en total · importes con precios de ejemplo`, nuevo()),
    subPresupuestos('presupuestos'),
    el('div', { class: 'caja lista' }, ...lista.map((p) => el('a', { class: 'linea-proyecto', href: enlace(p) }, miniatura(p),
      el('div', {}, el('b', {}, p.nombre), el('small', {}, `${cliente(p.cliente)} · ${p.muebles.length > 1 ? `${p.muebles.length} muebles` : medidas(p.muebles[0])}`)),
      el('div', { class: 'derecha' }, el('b', {}, eur(p.total)), etiqueta(p.estado))))),
  ];
}

const CONTENIDO = { inicio, asistente, proyectos, calendario, pedido, clientes, presupuestos, cobros: cobrosGeneral };
// Pantallas que cuelgan de un apartado del menú.
const DENTRO = { calendario: 'proyectos', pedido: 'proyectos', cobros: 'presupuestos' };
const DETALLE = { proyecto: ficha, visita, oferta, cobros: cobrosProyecto };

export function pintar() {
  const [, pagina, detalle] = location.hash.match(/^#(proyecto|visita|oferta|cobros)\/([\w-]+)$/) ?? [];
  const nombre = location.hash.slice(1);
  const vista = Object.hasOwn(CONTENIDO, nombre) || nombre === 'disenar' ? nombre : 'inicio';
  const actual = detalle ? 'proyectos' : DENTRO[vista] ?? vista;
  $('#menu').replaceChildren(...VISTAS.map(([v, n]) => el('a', { href: `#${v}`, class: v === actual ? 'activo' : '', ...(v === actual && { 'aria-current': 'page' }) }, icono(v), el('span', {}, n))));
  const disenando = !detalle && vista === 'disenar';
  $('#v-disenar').hidden = !disenando;
  $('#v-panel').hidden = disenando;
  if (!disenando) $('#v-panel').replaceChildren(...(detalle ? DETALLE[pagina](detalle, pintar) : CONTENIDO[vista]()).filter(Boolean));
}

export function iniciarPanel() {
  $('#reiniciar').addEventListener('click', reiniciar);
  $('#salir')?.addEventListener('click', async () => {
    try { await fetch('/api/salir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); } finally { location.href = '/'; }
  });
  addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });
  pintar();
}
