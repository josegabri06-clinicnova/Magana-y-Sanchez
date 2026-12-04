// Ficha de un proyecto: todo lo de un encargo en una sola pantalla.
import { el, eur, fecha, dibujar, avisar } from './ui.js';
import { informe, cifras, descargarCsv } from './informe.js';
import { datos, guardar, buscar, anotar, cambiarEstado, duplicar, borrar, quitarMueble, calculosDe, cliente, ESTADOS, TAREAS } from './datos.js';

export const TIPOS = { armario: 'Armario', estanteria: 'Estantería', mueble_bajo: 'Mueble bajo' };
const MODULOS = { baldas: 'Baldas', cajones: 'Cajones', puertas: 'Puertas', colgar: 'Colgar', abierto: 'Hueco' };
const vista = { proyecto: null, mueble: null, pestanas: {} };
export function elegirMueble(proyecto, mueble) { Object.assign(vista, { proyecto, mueble }); }

export const medidas = (m) => `${m.mueble.ancho} × ${m.mueble.alto} × ${m.mueble.fondo} mm`;
const momento = (iso) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const precio = (n) => (n ? eur(n) : 'Revisar medidas');
const disenar = (proyecto, mueble) => dispatchEvent(new CustomEvent('abrir-diseno', { detail: { proyecto, mueble } }));

export const noExiste = () => [el('div', { class: 'caja' }, el('h2', {}, 'Este proyecto ya no existe'), el('a', { class: 'boton', href: '#proyectos' }, 'Volver a proyectos'))];

// Cabecera común a la ficha y a la visita a obra.
export function cabeceraProyecto(p, seccion, ...acciones) {
  const [primero] = p.muebles;
  const detalle = p.muebles.length > 1 ? `${p.muebles.length} muebles` : `${TIPOS[primero.mueble.tipo]} · ${medidas(primero)} · ${primero.mueble.material}`;
  const apartado = (id, ruta, texto) => el('a', { href: `#${ruta}/${p.id}`, class: id === seccion ? 'activo' : '', ...(id === seccion && { 'aria-current': 'page' }) }, texto);
  return [
    el('a', { class: 'volver no-imprimir', href: '#proyectos' }, '← Proyectos'),
    el('div', { class: 'membrete' }, el('img', { src: '/monograma-limpio.png', alt: '' }), el('div', {}, el('b', {}, 'Magaña y Sánchez'), el('small', {}, 'Documento interno de taller · incluye margen'))),
    el('div', { class: 'cabecera' }, el('div', {}, el('h1', {}, p.nombre), el('p', {}, `${cliente(p.cliente)} · ${detalle}`)),
      acciones.length > 0 && el('div', { class: 'acciones no-imprimir' }, ...acciones)),
    el('div', { class: 'secciones no-imprimir' }, apartado('muebles', 'proyecto', `Muebles (${p.muebles.length})`), apartado('visita', 'visita', 'Visita a obra'), apartado('cobros', 'cobros', 'Cobros')),
  ];
}

function fases(p, repintar) {
  const actual = ESTADOS.findIndex(([e]) => e === p.estado);
  return el('ol', { class: 'fases no-imprimir', 'aria-label': 'Estado del encargo' }, ...ESTADOS.map(([e, nombre], i) =>
    el('li', { class: i < actual ? 'hecha' : i === actual ? 'actual' : '' },
      el('button', { type: 'button', ...(i === actual && { 'aria-current': 'step' }), onclick: () => { if (i === actual) return; cambiarEstado(p, e); repintar(); avisar(`Ahora está en «${nombre}»`); } },
        el('i', {}, i < actual ? '✓' : String(i + 1)), el('span', {}, nombre)))));
}

function actividad(p) {
  const lista = (p.historial ?? []).slice(0, 8);
  return lista.length
    ? el('ul', { class: 'actividad' }, ...lista.map((h) => el('li', {}, el('span', {}, h.texto), el('small', {}, momento(h.cuando)))))
    : el('p', { class: 'nota' }, 'Los cambios que hagas aparecerán aquí.');
}

function tareas(p, alAnotar) {
  const hechas = () => TAREAS.filter(([id]) => p.tareas?.[id]).length;
  const cuenta = el('span', { class: 'cuenta' });
  const barra = el('i', {});
  const pintar = () => {
    cuenta.textContent = `${hechas()} de ${TAREAS.length}`;
    barra.style.width = `${(hechas() / TAREAS.length) * 100}%`;
  };
  pintar();
  return el('div', { class: 'caja' }, el('div', { class: 'titulo-caja' }, el('h2', {}, 'Tareas'), cuenta), el('div', { class: 'progreso' }, barra),
    ...TAREAS.map(([id, nombre]) => {
      const casilla = el('input', { type: 'checkbox' });
      casilla.checked = Boolean(p.tareas?.[id]);
      casilla.addEventListener('change', () => {
        (p.tareas ??= {})[id] = casilla.checked;
        anotar(p, `${casilla.checked ? 'Hecho' : 'Pendiente'}: ${nombre}`);
        guardar(); pintar(); alAnotar();
      });
      return el('label', { class: 'tarea' }, casilla, el('span', {}, nombre));
    }));
}

function datosEncargo(p, repintar) {
  const nombre = el('input', { maxlength: 60, value: p.nombre });
  nombre.addEventListener('change', () => {
    if (!nombre.value.trim()) { nombre.value = p.nombre; return; }
    p.nombre = nombre.value.trim();
    anotar(p, `Nombre: ${p.nombre}`);
    guardar(); repintar();
  });
  const sel = el('select', {}, ...datos().clientes.map((c) => el('option', { value: c.id }, c.nombre)));
  sel.value = p.cliente;
  sel.addEventListener('change', () => { p.cliente = sel.value; anotar(p, `Cliente: ${cliente(p.cliente)}`); guardar(); repintar(); });
  const entrega = el('input', { type: 'date', value: p.entrega });
  entrega.addEventListener('change', () => {
    if (!entrega.value) { entrega.value = p.entrega; return; }
    p.entrega = entrega.value;
    anotar(p, `Entrega prevista: ${fecha(p.entrega)}`);
    guardar(); repintar();
  });
  const montaje = el('input', { type: 'date', value: p.montaje ?? '' });
  montaje.addEventListener('change', () => {
    if (montaje.value) p.montaje = montaje.value; else delete p.montaje;
    anotar(p, montaje.value ? `Montaje: ${fecha(montaje.value)}` : 'Montaje sin fecha');
    guardar(); repintar();
  });
  const notas = el('textarea', { rows: 4, maxlength: 1000, placeholder: 'Acceso a la obra, horario, detalles acordados…' }, p.notas ?? '');
  notas.addEventListener('change', () => { p.notas = notas.value.trim(); anotar(p, 'Notas actualizadas'); guardar(); avisar('Notas guardadas'); });
  return el('div', { class: 'caja' }, el('h2', {}, 'Datos del encargo'),
    el('label', {}, 'Nombre del proyecto', nombre), el('label', {}, 'Cliente', sel), el('label', {}, 'Montaje', montaje), el('label', {}, 'Entrega prevista', entrega), el('label', {}, 'Notas internas', notas));
}

function peligro(p) {
  const zona = el('div', { class: 'zona-final no-imprimir' });
  const normal = () => zona.replaceChildren(
    el('button', { type: 'button', class: 'secundario', onclick: () => { const copia = duplicar(p); location.hash = `#proyecto/${copia.id}`; avisar('Proyecto duplicado'); } }, 'Duplicar proyecto'),
    el('button', { type: 'button', class: 'enlace', onclick: confirmar }, 'Eliminar'));
  function confirmar() {
    zona.replaceChildren(el('p', {}, `¿Eliminar «${p.nombre}»? No se puede deshacer.`),
      el('button', { type: 'button', class: 'secundario', onclick: normal }, 'Cancelar'),
      el('button', { type: 'button', class: 'borrar', onclick: () => { borrar(p.id); location.hash = '#proyectos'; avisar('Proyecto eliminado'); } }, 'Sí, eliminar'));
    zona.querySelector('button').focus();
  }
  normal();
  return zona;
}

// Un mueble del proyecto: dibujo, cifras y los apartados del cálculo.
function bloque(p, m, repintar) {
  const clave = `${p.id}/${m.id}`;
  const numeros = el('div', {}, el('p', { class: 'nota' }, 'Calculando…'));
  const resumen = el('dl', { class: 'cifras-mueble' });
  const desfase = el('p', { class: 'desfase', hidden: '' });
  const acciones = el('div', { class: 'mueble-acciones no-imprimir' });
  const normal = () => acciones.replaceChildren(...[
    el('button', { type: 'button', class: 'secundario', onclick: () => disenar(p.id, m.id) }, 'Editar diseño'),
    p.muebles.length > 1 && el('button', { type: 'button', class: 'enlace', onclick: confirmar }, 'Quitar mueble')].filter(Boolean));
  function confirmar() {
    acciones.replaceChildren(el('p', {}, `¿Quitar «${m.nombre}» del proyecto? No se puede deshacer.`),
      el('button', { type: 'button', class: 'secundario', onclick: normal }, 'Cancelar'),
      el('button', { type: 'button', class: 'borrar', onclick: () => { quitarMueble(p, m.id); repintar(); avisar('Mueble quitado'); } }, 'Sí, quitar'));
    acciones.querySelector('button').focus();
  }
  normal();
  const seccion = el('section', { class: 'mueble-bloque' },
    el('div', { class: 'caja detalle-diseno' },
      el('div', { class: 'titulo-caja' }, el('h2', {}, m.nombre), el('strong', {}, precio(m.total))),
      el('p', { class: 'nota' }, `${TIPOS[m.mueble.tipo]} · ${medidas(m)} · ${m.mueble.material}`),
      el('div', { class: 'dibujo' }, dibujar(m.geometria)),
      el('div', { class: 'etiquetas' }, ...m.diseno.modulos.map((x, i) => el('span', {}, `${i + 1} · ${MODULOS[x.tipo]}`))),
      m.mueble.notas ? el('p', { class: 'pedido' }, el('b', {}, 'Lo que pidió el cliente: '), m.mueble.notas) : null,
      acciones),
    el('div', { class: 'caja informe' }, resumen, desfase, numeros));
  const rellenar = (c) => {
    numeros.replaceChildren(...informe(c, vista.pestanas[clave] ?? 'presupuesto', (x) => { vista.pestanas[clave] = x; }));
    resumen.replaceChildren(...cifras(c));
    const total = c.presupuesto?.total ?? 0;
    desfase.hidden = Math.abs(total - m.total) < 0.01;
    desfase.textContent = `Con los precios y el tablero por defecto sale ${eur(total)}. Abre «Editar diseño» y guarda para actualizarlo.`;
  };
  const fallar = (e) => numeros.replaceChildren(el('p', { class: 'nota' }, `No se pudo calcular: ${e.message}`));
  return { seccion, rellenar, fallar };
}

export function ficha(id, repintar) {
  const p = buscar(id);
  if (!p) return noExiste();
  if (vista.proyecto !== id || !p.muebles.some((m) => m.id === vista.mueble)) elegirMueble(id, p.muebles[0].id);

  let calculos;
  const pdf = el('button', { type: 'button', class: 'secundario', onclick: () => window.print() }, 'PDF taller');
  const csv = el('button', { type: 'button', class: 'secundario', onclick: () => descargarCsv(p.muebles.map((m, i) => ({ nombre: m.nombre, calculo: calculos[i] })), p.nombre) }, 'CSV');
  pdf.disabled = csv.disabled = true;

  const bloques = p.muebles.map((m) => bloque(p, m, repintar));
  const selectores = p.muebles.map((m) => el('button', { type: 'button', class: 'mueble-ficha', onclick: () => ver(m.id) },
    el('div', { class: 'mini' }, dibujar(m.geometria)), el('b', {}, m.nombre), el('small', {}, precio(m.total))));
  function ver(mueble) {
    vista.mueble = mueble;
    p.muebles.forEach((m, i) => {
      bloques[i].seccion.classList.toggle('activo', m.id === mueble);
      selectores[i].classList.toggle('activo', m.id === mueble);
      selectores[i].setAttribute('aria-pressed', String(m.id === mueble));
    });
  }
  ver(vista.mueble);
  calculosDe(p, (cs) => { calculos = cs; cs.forEach((c, i) => bloques[i].rellenar(c)); pdf.disabled = csv.disabled = false; },
    (e) => bloques.forEach((b) => b.fallar(e)));

  const registro = el('div', {}, actividad(p));
  return [
    ...cabeceraProyecto(p, 'muebles', pdf, csv, el('a', { class: 'boton', href: `#oferta/${p.id}` }, 'Presupuesto cliente')),
    fases(p, repintar),
    el('div', { class: 'detalle' },
      el('div', { class: 'detalle-principal' },
        el('div', { class: 'muebles-lista no-imprimir' }, ...selectores,
          el('button', { type: 'button', class: 'mueble-ficha nuevo', onclick: () => disenar(p.id, null) }, '+ Añadir mueble')),
        ...bloques.map((b) => b.seccion),
        p.muebles.length > 1 && el('div', { class: 'solo-imprimir' }, el('h3', {}, 'Resumen del proyecto'),
          el('table', {}, ...p.muebles.map((m) => el('tr', {}, el('td', {}, m.nombre), el('td', {}, precio(m.total)))),
            el('tr', { class: 'total-fila' }, el('td', {}, 'Total'), el('td', {}, eur(p.total)))))),
      el('aside', { class: 'detalle-lado no-imprimir' },
        el('div', { class: 'caja total' }, el('span', {}, 'Total del proyecto con IVA'), el('strong', {}, precio(p.total)),
          p.muebles.length > 1 && el('ul', {}, ...p.muebles.map((m) => el('li', {}, el('span', {}, m.nombre), el('b', {}, precio(m.total)))))),
        datosEncargo(p, repintar),
        tareas(p, () => registro.replaceChildren(actividad(p))),
        el('div', { class: 'caja' }, el('h2', {}, 'Actividad'), registro),
        peligro(p))),
  ].filter(Boolean);
}
