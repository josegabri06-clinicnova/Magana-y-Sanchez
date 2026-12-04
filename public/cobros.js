// Cobros: control interno de señales y plazos. No emite facturas ni mueve dinero.
import { el, eur, fecha, avisar } from './ui.js';
import { datos, guardar, buscar, anotar, cliente, nuevoId } from './datos.js';
import { hoy, planEstandar, resumenCobros } from './cuentas.js';
import { cabeceraProyecto, noExiste } from './ficha.js';

const FORMAS = ['Transferencia', 'Bizum', 'Efectivo', 'Tarjeta'];
const MAXIMO = 1_000_000;
const importeValido = (v) => { const n = Math.round(Number(v) * 100) / 100; return n > 0 && n <= MAXIMO ? n : null; };
const apuntar = (p, texto) => { anotar(p, texto); guardar(); };

function resumen(p) {
  const r = resumenCobros(p, hoy());
  const barra = el('i', {});
  barra.style.width = `${r.total ? Math.min(100, (r.cobrado / r.total) * 100) : 0}%`;
  return el('div', { class: 'caja total' }, el('span', {}, 'Pendiente de cobrar'), el('strong', {}, eur(r.pendiente)),
    el('div', { class: 'progreso' }, barra),
    el('ul', {}, ...[['Total del proyecto', r.total], ['Cobrado', r.cobrado], ...(r.atrasado ? [['Atrasado', r.atrasado]] : [])]
      .map(([k, v]) => el('li', {}, el('span', {}, k), el('b', {}, eur(v))))));
}

function plazo(p, c, repintar) {
  const atrasado = !c.cobrado && c.fecha < hoy();
  const chip = c.cobrado ? el('span', { class: 'estado e-entregado' }, `Cobrado ${fecha(c.cobrado)} · ${c.forma}`)
    : el('span', { class: atrasado ? 'estado e-taller' : 'estado e-presupuestado' }, atrasado ? 'Atrasado' : 'Pendiente');
  let seguro = false;
  const quitar = el('button', { type: 'button', class: 'enlace' }, 'Quitar');
  quitar.addEventListener('click', () => {
    if (!seguro) { seguro = true; quitar.textContent = '¿Seguro?'; setTimeout(() => { seguro = false; quitar.textContent = 'Quitar'; }, 4000); return; }
    p.cobros = p.cobros.filter((x) => x !== c);
    apuntar(p, `Cobro quitado: ${c.concepto}`); repintar();
  });
  const cabeza = el('div', { class: 'titulo-caja' }, el('b', {}, c.concepto), chip);
  if (c.cobrado) {
    return el('li', { class: 'plazo hecho' }, cabeza,
      el('div', { class: 'plazo-pie' }, el('strong', {}, eur(c.importe)),
        el('button', { type: 'button', class: 'enlace', onclick: () => { c.cobrado = null; delete c.forma; apuntar(p, `Cobro anulado: ${c.concepto}`); repintar(); } }, 'Deshacer')));
  }
  const importe = el('input', { type: 'number', inputmode: 'decimal', min: 0.01, max: MAXIMO, step: 0.01, value: c.importe });
  importe.addEventListener('change', () => {
    const n = importeValido(importe.value);
    if (n === null) { importe.value = c.importe; avisar('Importe no válido', true); return; }
    c.importe = n; apuntar(p, `Cobro modificado: ${c.concepto}`); repintar();
  });
  const dia = el('input', { type: 'date', value: c.fecha });
  dia.addEventListener('change', () => { if (!dia.value) { dia.value = c.fecha; return; } c.fecha = dia.value; apuntar(p, `Cobro modificado: ${c.concepto}`); repintar(); });
  const forma = el('select', { 'aria-label': 'Forma de pago' }, ...FORMAS.map((f) => el('option', {}, f)));
  return el('li', { class: atrasado ? 'plazo atrasado' : 'plazo' }, cabeza,
    el('div', { class: 'plazo-campos' }, el('label', {}, 'Importe €', importe), el('label', {}, 'Vence', dia)),
    el('div', { class: 'plazo-pie' }, forma,
      el('button', { type: 'button', onclick: () => { c.cobrado = hoy(); c.forma = forma.value; apuntar(p, `Cobrado: ${c.concepto} (${eur(c.importe)})`); repintar(); avisar('Cobro apuntado'); } }, 'Marcar cobrado'),
      quitar));
}

function alta(p, repintar) {
  const concepto = el('input', { maxlength: 60, placeholder: 'Ampliación, extra…', required: '' });
  const importe = el('input', { type: 'number', inputmode: 'decimal', min: 0.01, max: MAXIMO, step: 0.01, required: '' });
  const dia = el('input', { type: 'date', value: hoy(), required: '' });
  return el('form', { class: 'caja', onsubmit: (e) => {
    e.preventDefault();
    const n = importeValido(importe.value);
    if (!concepto.value.trim() || n === null || !dia.value) { avisar('Falta el concepto, el importe o la fecha', true); return; }
    (p.cobros ??= []).push({ id: nuevoId('c'), concepto: concepto.value.trim(), importe: n, fecha: dia.value, cobrado: null });
    apuntar(p, `Cobro previsto: ${concepto.value.trim()}`); repintar();
  } }, el('h2', {}, 'Añadir un cobro'), el('label', {}, 'Concepto', concepto), el('label', {}, 'Importe €', importe), el('label', {}, 'Vence', dia), el('button', {}, 'Añadir'));
}

function descuadre(p, repintar) {
  const { descuadre: d, total } = resumenCobros(p, hoy());
  if (!d) return null;
  const ultimo = [...p.cobros].reverse().find((c) => !c.cobrado);
  const nuevo = ultimo && importeValido(ultimo.importe + d);
  return el('div', { class: 'descuadre' }, el('p', {}, `Los plazos ${d > 0 ? 'se quedan cortos en' : 'se pasan'} ${eur(Math.abs(d))} respecto al total del proyecto (${eur(total)}).`),
    nuevo ? el('button', { type: 'button', class: 'secundario', onclick: () => { ultimo.importe = nuevo; apuntar(p, `Cobro ajustado: ${ultimo.concepto}`); repintar(); } }, `Dejar «${ultimo.concepto}» en ${eur(nuevo)}`) : null);
}

export function cobrosProyecto(id, repintar) {
  const p = buscar(id);
  if (!p) return noExiste();
  const lista = [...(p.cobros ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const crear = el('button', { type: 'button', onclick: () => {
    p.cobros = planEstandar(p.total, hoy(), p.entrega).map((c) => ({ id: nuevoId('c'), ...c }));
    apuntar(p, 'Plan de cobros 40 · 40 · 20 creado'); repintar();
  } }, 'Crear plan 40 · 40 · 20');
  crear.disabled = !p.total;
  return [
    ...cabeceraProyecto(p, 'cobros'),
    el('div', { class: 'dos-columnas resumen-primero' },
      el('div', { class: 'caja' }, el('h2', {}, 'Plazos'),
        descuadre(p, repintar),
        lista.length ? el('ul', { class: 'plazos' }, ...lista.map((c) => plazo(p, c, repintar)))
          : el('div', { class: 'vacio-grande' }, el('p', {}, 'Todavía no hay cobros previstos. Puedes partir de una señal del 40 %, otro 40 % antes del montaje y el resto a la entrega, y cambiar lo que quieras.'), crear),
        el('p', { class: 'nota' }, 'Control interno: no emite facturas ni recibos.')),
      el('div', { class: 'columna-lado' }, resumen(p), alta(p, repintar))),
  ].filter(Boolean);
}

export const subPresupuestos = (actual) => el('div', { class: 'secciones' }, ...[['presupuestos', 'Presupuestos'], ['cobros', 'Cobros']]
  .map(([id, texto]) => el('a', { href: `#${id}`, class: id === actual ? 'activo' : '', ...(id === actual && { 'aria-current': 'page' }) }, texto)));

const linea = (p, titulo, detalle, importe, extra) => el('a', { class: 'apunte', href: `#cobros/${p.id}` },
  el('div', {}, el('b', {}, titulo), el('small', {}, detalle)), el('div', { class: 'derecha' }, el('b', {}, importe), extra));

export function cobrosGeneral() {
  const ahora = hoy();
  const { proyectos } = datos();
  const todos = proyectos.flatMap((p) => (p.cobros ?? []).map((c) => ({ p, c })));
  const suma = (lista) => lista.reduce((s, { c }) => s + Math.round(c.importe * 100), 0) / 100;
  const pendientes = todos.filter(({ c }) => !c.cobrado).sort((a, b) => a.c.fecha.localeCompare(b.c.fecha));
  const atrasados = pendientes.filter(({ c }) => c.fecha < ahora);
  const mes = todos.filter(({ c }) => c.cobrado?.startsWith(ahora.slice(0, 7)));
  const sinPlan = proyectos.filter((p) => ['taller', 'montaje', 'entregado'].includes(p.estado) && !p.cobros?.length);
  const cifra = (titulo, lista, destacado) => el('div', { class: destacado ? 'caja kpi destacado' : 'caja kpi' }, el('span', {}, titulo), el('strong', {}, eur(suma(lista), 0)), el('small', {}, `${lista.length} ${lista.length === 1 ? 'plazo' : 'plazos'}`));
  return [
    el('div', { class: 'cabecera' }, el('div', {}, el('h1', {}, 'Cobros'), el('p', {}, 'Señales y plazos de cada encargo · control interno'))),
    subPresupuestos('cobros'),
    el('div', { class: 'kpis tres-cifras' }, cifra('Pendiente según plazos', pendientes, true), cifra('Atrasado', atrasados), cifra('Cobrado este mes', mes)),
    el('div', { class: 'dos-columnas' },
      el('div', { class: 'caja' }, el('h2', {}, 'Por cobrar'),
        ...pendientes.map(({ p, c }) => linea(p, p.nombre, `${cliente(p.cliente)} · ${c.concepto}`, eur(c.importe),
          el('small', { class: c.fecha < ahora ? 'rojo' : '' }, `${c.fecha < ahora ? 'Venció' : 'Vence'} ${fecha(c.fecha)}`))),
        !pendientes.length && el('p', { class: 'nota' }, 'No hay plazos pendientes.')),
      el('div', { class: 'caja' }, el('h2', {}, 'Encargos aceptados sin plazos'),
        ...sinPlan.map((p) => linea(p, p.nombre, cliente(p.cliente), eur(p.total), el('small', {}, 'Crear plan'))),
        !sinPlan.length && el('p', { class: 'nota' }, 'Todos tienen sus plazos apuntados.'))),
  ];
}
