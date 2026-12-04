// Calendario: visitas, montajes, entregas, vencimientos de cobro y citas apuntadas a mano.
import { el, eur, fecha, avisar } from './ui.js';
import { datos, guardar, buscar, nuevoId } from './datos.js';
import { hoy, rejillaMes, eventos, atrasados, proximos, EVENTOS } from './cuentas.js';

const vista = { dia: null };
const largo = (iso, opciones) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', opciones);

export const subProyectos = (actual) => el('div', { class: 'secciones' }, ...[['proyectos', 'Tablero'], ['calendario', 'Calendario'], ['pedido', 'Material']]
  .map(([id, texto]) => el('a', { href: `#${id}`, class: id === actual ? 'activo' : '', ...(id === actual && { 'aria-current': 'page' }) }, texto)));

// Un apunte de la agenda. Si es una cita escrita a mano se puede borrar.
export function apunte(e, { conFecha = true, alBorrar } = {}) {
  const cuando = [conFecha && fecha(e.fecha), e.hora].filter(Boolean).join(' · ');
  const cuerpo = [el('i', { class: `punto t-${e.tipo}`, 'aria-hidden': 'true' }),
    el('div', {}, el('b', {}, e.titulo), el('small', {}, [EVENTOS[e.tipo], e.detalle].filter(Boolean).join(' · '))),
    el('div', { class: 'derecha' }, e.importe && el('b', {}, eur(e.importe)), cuando && el('small', {}, cuando))];
  const clase = e.hecho ? 'apunte con-punto hecho' : 'apunte con-punto';
  const base = e.ruta ? el('a', { class: clase, href: `#${e.ruta}/${e.proyecto}` }, ...cuerpo) : el('div', { class: clase }, ...cuerpo);
  if (!e.cita || !alBorrar) return base;
  let seguro = false;
  const quitar = el('button', { type: 'button', class: 'enlace', 'aria-label': `Borrar la cita ${e.titulo}` }, 'Borrar');
  quitar.addEventListener('click', () => {
    if (!seguro) { seguro = true; quitar.textContent = '¿Seguro?'; setTimeout(() => { seguro = false; quitar.textContent = 'Borrar'; }, 4000); return; }
    alBorrar(e.cita);
  });
  return el('div', { class: 'apunte-cita' }, base, quitar);
}

export function calendario() {
  const ahora = hoy();
  vista.dia ??= ahora;
  const raiz = el('div', {});

  function ir(dia) { vista.dia = dia; pintar(); }
  function moverMes(n) {
    const [a, m] = vista.dia.split('-').map(Number);
    const d = new Date(a, m - 1 + n, 1, 12);
    const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    ir(ahora.startsWith(mes) ? ahora : `${mes}-01`);
  }
  const borrar = (id) => { datos().citas = datos().citas.filter((c) => c.id !== id); guardar(); pintar(); avisar('Cita borrada'); };

  function mes(lista) {
    const [a, m] = vista.dia.split('-').map(Number);
    const delMes = vista.dia.slice(0, 7);
    return el('div', { class: 'caja mes' },
      el('div', { class: 'mes-barra' },
        el('button', { type: 'button', class: 'secundario', 'aria-label': 'Mes anterior', onclick: () => moverMes(-1) }, '‹'),
        el('h2', {}, largo(`${delMes}-01`, { month: 'long', year: 'numeric' })),
        el('button', { type: 'button', class: 'secundario', 'aria-label': 'Mes siguiente', onclick: () => moverMes(1) }, '›'),
        el('button', { type: 'button', class: 'secundario hoy', onclick: () => ir(ahora) }, 'Hoy')),
      el('div', { class: 'semana', 'aria-hidden': 'true' }, ...['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => el('span', {}, d))),
      el('div', { class: 'dias' }, ...rejillaMes(a, m - 1).map((d) => {
        const suyos = lista.filter((e) => e.fecha === d);
        const clases = ['dia', !d.startsWith(delMes) && 'fuera', d === ahora && 'es-hoy', d === vista.dia && 'elegido'].filter(Boolean).join(' ');
        return el('button', { type: 'button', class: clases, 'aria-pressed': String(d === vista.dia), 'aria-label': `${largo(d, { day: 'numeric', month: 'long' })}: ${suyos.length} apuntes`, onclick: () => ir(d) },
          el('span', {}, String(Number(d.slice(8)))),
          el('div', { class: 'marcas' }, ...suyos.slice(0, 3).map((e) => el('i', { class: `marca t-${e.tipo}` }, e.titulo)), suyos.length > 3 && el('small', {}, `+${suyos.length - 3}`)));
      })),
      el('div', { class: 'leyenda' }, ...Object.entries(EVENTOS).map(([t, n]) => el('span', {}, el('i', { class: `punto t-${t}` }), n))));
  }

  function alta() {
    const dia = el('input', { type: 'date', value: vista.dia, required: '' });
    const hora = el('input', { type: 'time' });
    const texto = el('input', { maxlength: 80, placeholder: 'Medir en casa del cliente…', required: '' });
    const proyecto = el('select', {}, el('option', { value: '' }, 'Sin proyecto'), ...datos().proyectos.filter((p) => p.estado !== 'entregado').map((p) => el('option', { value: p.id }, p.nombre)));
    return el('details', { class: 'nueva-cita' }, el('summary', {}, '+ Apuntar una cita'),
      el('form', { onsubmit: (e) => {
        e.preventDefault();
        if (!texto.value.trim() || !dia.value) { avisar('Falta el texto o la fecha', true); return; }
        (datos().citas ??= []).push({ id: nuevoId('k'), fecha: dia.value, hora: hora.value, texto: texto.value.trim(), proyecto: buscar(proyecto.value) ? proyecto.value : '' });
        guardar(); ir(dia.value); avisar('Cita apuntada');
      } }, el('label', {}, 'Qué', texto), el('div', { class: 'dos' }, el('label', {}, 'Día', dia), el('label', {}, 'Hora', hora)), el('label', {}, 'Proyecto', proyecto), el('button', {}, 'Apuntar')));
  }

  function pintar() {
    const lista = eventos(datos(), ahora);
    const delDia = lista.filter((e) => e.fecha === vista.dia);
    const montajes = delDia.filter((e) => e.tipo === 'montaje' && !e.hecho).length;
    const tarde = atrasados(lista, ahora);
    const vienen = proximos(lista, ahora, 14);
    raiz.replaceChildren(el('div', { class: 'agenda' }, mes(lista),
      el('div', { class: 'columna-lado' },
        el('div', { class: 'caja' }, el('h2', { class: 'titulo-dia' }, largo(vista.dia, { weekday: 'long', day: 'numeric', month: 'long' })),
          montajes > 1 && el('p', { class: 'encaje encaje-justo' }, `Hay ${montajes} montajes ese día.`),
          ...delDia.map((e) => apunte(e, { conFecha: false, alBorrar: borrar })),
          !delDia.length && el('p', { class: 'nota' }, 'Nada apuntado.'),
          alta()),
        tarde.length > 0 && el('div', { class: 'caja' }, el('h2', {}, 'Atrasado'), ...tarde.map((e) => apunte(e))),
        el('div', { class: 'caja' }, el('h2', {}, 'Próximos 14 días'), ...vienen.map((e) => apunte(e, { alBorrar: borrar })), !vienen.length && el('p', { class: 'nota' }, 'No hay nada en las próximas dos semanas.')))));
  }
  pintar();
  return [
    el('div', { class: 'cabecera' }, el('div', {}, el('h1', {}, 'Calendario'), el('p', {}, 'Visitas, montajes, entregas, cobros y citas'))),
    subProyectos('calendario'),
    raiz,
  ];
}

export function agendaInicio() {
  const ahora = hoy();
  const lista = eventos(datos(), ahora);
  const tarde = atrasados(lista, ahora);
  const vienen = proximos(lista, ahora, 14);
  const filas = [...tarde.slice(-2), ...vienen].slice(0, 6);
  return el('div', { class: 'caja' }, el('div', { class: 'titulo-caja' }, el('h2', {}, 'Agenda'), el('a', { class: 'ver-todo', href: '#calendario' }, 'Ver calendario')),
    tarde.length > 0 && el('p', { class: 'encaje encaje-no' }, `${tarde.length} ${tarde.length === 1 ? 'apunte atrasado' : 'apuntes atrasados'}.`),
    ...filas.map((e) => apunte(e)), !filas.length && el('p', { class: 'nota' }, 'Nada en las próximas dos semanas.'));
}
