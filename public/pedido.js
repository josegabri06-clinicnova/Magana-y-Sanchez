// Pedido de material de varios encargos. El documento para el proveedor no lleva clientes ni precios.
import { el, eur, api, fecha, avisar } from './ui.js';
import { datos, guardar, anotar, cliente, nombreEstado, pedidoDe } from './datos.js';
import { hoy } from './cuentas.js';
import { tablero, descargarFilas } from './informe.js';
import { subProyectos } from './calendario.js';

const HERRAJES = [['bisagras', 'Bisagras', 'ud'], ['guias', 'Guías de cajón', 'juegos'], ['tiradores', 'Tiradores', 'ud'], ['soportes', 'Soportes de balda', 'ud'], ['barras', 'Barras de colgar', 'ud']];
const MAXIMO = 60;
const vista = { elegidos: null, juntos: false };
const mm = (n) => n.toLocaleString('es-ES');

const porPedir = (p) => p.estado === 'taller' && !p.tareas?.material;

// Las líneas que se entregan al proveedor.
function lineas(r) {
  return [
    ...r.grupos.map((g) => ({
      concepto: g.clase === 'principal' ? `Tablero ${g.material}` : `Tablero trasera y fondos (${g.material})`,
      medida: `${mm(g.opciones.largoTablero)} × ${mm(g.opciones.anchoTablero)} × ${mm(g.grosor)} mm`,
      cantidad: vista.juntos ? g.juntos : g.separados, unidad: 'tableros',
    })),
    ...r.canto.filter((c) => c.metros > 0).map((c) => ({ concepto: `Canto ${c.material}`, medida: 'Sin contar mermas', cantidad: c.metros, unidad: 'm' })),
    ...HERRAJES.filter(([k]) => r.herrajes[k] > 0).map(([k, nombre, unidad]) => ({ concepto: nombre, medida: '', cantidad: r.herrajes[k], unidad })),
  ];
}

const comoTexto = (r) => [`Pedido de material · Magaña y Sánchez · ${new Date().toLocaleDateString('es-ES')}`, '',
  ...lineas(r).map((l) => `- ${l.cantidad.toLocaleString('es-ES')} ${l.unidad} · ${l.concepto}${l.medida ? ` · ${l.medida}` : ''}`)].join('\n');

function imprimir(que) {
  document.body.dataset.imprimir = que;
  addEventListener('afterprint', () => { delete document.body.dataset.imprimir; }, { once: true });
  window.print();
}

function resultado(r, muebles, proyectos, refrescar) {
  const ahorro = r.grupos.reduce((s, g) => s + g.separados - g.juntos, 0);
  const casilla = el('input', { type: 'checkbox' });
  casilla.checked = vista.juntos;
  casilla.addEventListener('change', () => { vista.juntos = casilla.checked; refrescar(); });

  const marcar = el('div', { class: 'marcar no-imprimir' });
  const normal = () => marcar.replaceChildren(el('button', { type: 'button', onclick: confirmar }, 'Marcar como pedido'));
  function confirmar() {
    marcar.replaceChildren(el('p', {}, `Se marcará «Pedir material» como hecho en ${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'}. Esto no envía nada al proveedor.`),
      el('button', { type: 'button', class: 'secundario', onclick: normal }, 'Cancelar'),
      el('button', { type: 'button', onclick: () => {
        for (const p of proyectos) { (p.tareas ??= {}).material = true; p.pedido = hoy(); anotar(p, 'Material pedido'); }
        guardar(); vista.elegidos = new Set(); refrescar(true); avisar('Marcado como pedido');
      } }, 'Sí, marcar'));
  }
  normal();

  const copiar = async () => {
    try { await navigator.clipboard.writeText(comoTexto(r)); avisar('Pedido copiado: pégalo en tu correo o mensaje'); }
    catch { avisar('El navegador no deja copiar. Usa PDF o CSV.', true); }
  };
  const csv = () => descargarFilas([['Concepto', 'Medida', 'Cantidad', 'Unidad'], ...lineas(r).map((l) => [l.concepto, l.medida, String(l.cantidad).replace('.', ','), l.unidad])], `pedido-material-${hoy()}`);

  const sinMaterial = r.noCaben.map((n) => `${muebles[n.ref]}: no caben en el tablero ${n.piezas.join(', ')}.`);
  return [
    el('div', { class: 'caja hoja-pedido' },
      el('div', { class: 'membrete' }, el('img', { src: '/monograma-limpio.png', alt: '' }), el('div', {}, el('b', {}, 'Magaña y Sánchez'), el('small', {}, `Pedido de material · ${new Date().toLocaleDateString('es-ES')}`))),
      el('h2', { class: 'no-imprimir' }, 'Lo que hay que pedir'),
      sinMaterial.length > 0 && el('ul', { class: 'avisos' }, ...sinMaterial.map((t) => el('li', {}, `${t} No está incluido en el pedido.`))),
      el('div', { class: 'scroll' }, el('table', { class: 'tabla-pedido' },
        el('tr', {}, el('th', {}, 'Concepto'), el('th', {}, 'Cantidad')),
        ...lineas(r).map((l) => el('tr', {}, el('td', {}, el('b', {}, l.concepto), l.medida && el('small', {}, l.medida)), el('td', {}, `${l.cantidad.toLocaleString('es-ES')} ${l.unidad}`))))),
      el('label', { class: 'casilla no-imprimir' }, casilla, ahorro > 0 ? `Cortar los muebles juntos (ahorra ${ahorro} ${ahorro === 1 ? 'tablero' : 'tableros'})` : 'Cortar los muebles juntos (con esta selección no ahorra tableros)'),
      vista.juntos && el('p', { class: 'nota no-imprimir' }, 'Corta con el plan conjunto de abajo, no con el de cada ficha.'),
      el('p', { class: 'nota no-imprimir' }, `Coste estimado de material: ${eur(vista.juntos ? r.coste.juntos : r.coste.separados)} con precios de ejemplo. No aparece en el pedido.`),
      el('div', { class: 'botones-pedido no-imprimir' },
        el('button', { type: 'button', onclick: copiar }, 'Copiar texto'),
        el('button', { type: 'button', class: 'secundario', onclick: () => imprimir('pedido') }, 'PDF pedido'),
        el('button', { type: 'button', class: 'secundario', onclick: csv }, 'CSV')),
      marcar),
    vista.juntos && el('div', { class: 'caja plan-conjunto' },
      el('div', { class: 'titulo-caja' }, el('h2', {}, 'Plan de corte conjunto'), el('button', { type: 'button', class: 'secundario no-imprimir', onclick: () => imprimir('plan') }, 'PDF plan')),
      el('ul', { class: 'referencias' }, ...Object.entries(muebles).map(([ref, nombre]) => el('li', {}, el('b', {}, ref), ` ${nombre}`))),
      ...r.grupos.map((g) => el('div', {}, el('h3', {}, `${g.clase === 'principal' ? g.material : `Trasera y fondos (${g.material})`} · ${mm(g.grosor)} mm`),
        el('div', { class: 'corte' }, ...g.plan.map((puestas, i) => tablero(puestas, g.opciones, `Tablero ${i + 1} de ${g.plan.length}`, (p) => p.nombre.split(' · ')[0])))))),
  ].filter(Boolean);
}

export function pedido() {
  const activos = datos().proyectos.filter((p) => p.estado !== 'entregado');
  vista.elegidos ??= new Set(activos.filter(porPedir).map((p) => p.id));
  const salida = el('div', { class: 'columna-lado' });
  const seleccion = el('div', { class: 'caja seleccion no-imprimir' });
  const abajo = el('div', {}); // el plan conjunto ocupa todo el ancho
  let turno = 0;

  async function calcular() {
    const este = ++turno;
    const proyectos = activos.filter((p) => vista.elegidos.has(p.id));
    const piezas = proyectos.flatMap((p) => p.muebles.map((m) => ({ p, m })));
    const aviso = (texto) => {
      salida.replaceChildren(el('div', { class: 'caja' }, el('p', { class: 'nota' }, texto)));
      abajo.replaceChildren();
    };
    if (!piezas.length) return aviso('Marca los encargos para ver el material que necesitan.');
    if (piezas.length > MAXIMO) return aviso(`Demasiados muebles a la vez (máximo ${MAXIMO}). Quita algún encargo.`);
    aviso('Calculando…');
    try {
      const r = await api('/api/pedido', { muebles: piezas.map(({ m }) => pedidoDe(m)) });
      if (este !== turno) return;
      const nombres = Object.fromEntries(piezas.map(({ p, m }, i) => [r.referencias[i], m.nombre !== p.nombre ? `${p.nombre}: ${m.nombre}` : p.nombre]));
      const dibujar = () => {
        const [hoja, ...plan] = resultado(r, nombres, proyectos, (todo) => (todo ? (listar(), calcular()) : dibujar()));
        salida.replaceChildren(hoja);
        abajo.replaceChildren(...plan);
      };
      dibujar();
    } catch (e) { if (este === turno) aviso(`No se pudo calcular: ${e.message}`); }
  }

  function listar() {
    seleccion.replaceChildren(...[el('h2', {}, 'Encargos'),
      !activos.some(porPedir) && el('p', { class: 'nota' }, 'No hay encargos en taller pendientes de pedir. Puedes marcar los que quieras.'),
      ...activos.map((p) => {
        const c = el('input', { type: 'checkbox' });
        c.checked = vista.elegidos.has(p.id);
        c.addEventListener('change', () => { if (c.checked) vista.elegidos.add(p.id); else vista.elegidos.delete(p.id); calcular(); });
        const nota = p.tareas?.material ? `Material ya pedido${p.pedido ? ` el ${fecha(p.pedido)}` : ''}` : p.tareas?.aceptado ? 'Pendiente de pedir' : 'Presupuesto sin aceptar';
        return el('label', { class: 'tarea' }, c, el('span', { class: 'sin-tachar' }, el('b', {}, p.nombre), el('small', {}, `${cliente(p.cliente)} · ${nombreEstado(p.estado)}`),
          el('small', { class: p.tareas?.material || p.tareas?.aceptado ? '' : 'rojo' }, nota)));
      }),
      el('button', { type: 'button', class: 'solo-estrecho ver-pedido', onclick: () => salida.scrollIntoView({ behavior: 'smooth' }) }, 'Ver el pedido ↓')].filter(Boolean));
  }
  listar();
  calcular();
  return [
    el('div', { class: 'cabecera no-imprimir' }, el('div', {}, el('h1', {}, 'Material'), el('p', {}, 'Tableros, canto y herrajes de los encargos que elijas'))),
    subProyectos('pedido'),
    el('div', { class: 'dos-columnas pedido' }, seleccion, salida),
    abajo,
  ];
}
