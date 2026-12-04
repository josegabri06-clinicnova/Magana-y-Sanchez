// Datos de EJEMPLO (inventados) guardados solo en este navegador.
import { api } from './ui.js';
import { borrarDe, vaciar } from './fotos.js';
import { hoy, sumarDias, planEstandar } from './cuentas.js';

const CLAVE = 'taller-demo-v2';
export const ESTADOS = [
  ['contacto', 'Nuevo contacto'], ['diseno', 'En diseño'], ['presupuestado', 'Presupuestado'],
  ['taller', 'En taller'], ['montaje', 'Montaje'], ['entregado', 'Entregado'],
];
export const FACTURACION = [['Jul', 8200], ['Ago', 4900], ['Sep', 9600], ['Oct', 11800], ['Nov', 13450]];

const enDias = (n) => sumarDias(hoy(), n);

const CLIENTES = [
  ['c1', 'Familia Robledo', 'Particular', 'Getafe'], ['c2', 'Estudio Nómada', 'Interiorismo', 'Madrid'],
  ['c3', 'Hostal La Encina', 'Hostelería', 'Toledo'], ['c4', 'Clínica Alameda', 'Empresa', 'Alcorcón'],
  ['c5', 'Familia Ibarra', 'Particular', 'Leganés'], ['c6', 'Café Molienda', 'Hostelería', 'Madrid'],
].map(([id, nombre, tipo, ciudad]) => ({ id, nombre, tipo, ciudad }));

const m = (tipo, cantidad, peso = 1) => ({ tipo, cantidad, peso });
const PROYECTOS = [
  ['Armario empotrado dormitorio', 'c1', 'taller', 9, 'armario', 2400, 2400, 600, [m('colgar', 1), m('puertas', 4), m('cajones', 4)]],
  ['Librería del despacho', 'c2', 'presupuestado', 24, 'estanteria', 2000, 2200, 350, [m('baldas', 5), m('baldas', 5), m('puertas', 3)]],
  ['Armarios habitación 3', 'c3', 'montaje', 2, 'armario', 1600, 2200, 600, [m('colgar', 1), m('puertas', 4)]],
  ['Mueble de recepción', 'c4', 'diseno', 31, 'mueble_bajo', 2200, 900, 450, [m('puertas', 1), m('cajones', 3), m('baldas', 2)]],
  ['Mueble TV salón', 'c5', 'contacto', 40, 'mueble_bajo', 1800, 550, 420, [m('puertas', 1), m('baldas', 1), m('cajones', 2)]],
  ['Estantería de sala', 'c6', 'taller', 14, 'estanteria', 1500, 2300, 320, [m('baldas', 6), m('baldas', 6)]],
  ['Vestidor principal', 'c5', 'presupuestado', 35, 'armario', 2300, 2400, 600, [m('colgar', 1), m('cajones', 4), m('baldas', 6), m('colgar', 1)]],
  ['Aparador comedor', 'c1', 'entregado', -12, 'mueble_bajo', 1600, 850, 450, [m('puertas', 1), m('cajones', 3)]],
];

let estado;
export const datos = () => estado;
export function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* navegación privada */ }
}

export const TAREAS = [
  ['medidas', 'Confirmar medidas en obra'], ['aceptado', 'Presupuesto aceptado'], ['material', 'Pedir material'],
  ['cortar', 'Cortar y cantear'], ['montar', 'Montar en taller'], ['instalar', 'Instalar y entregar'],
];
// Cuántas tareas se dan por hechas en los proyectos de ejemplo según su estado.
const AVANCE = { contacto: 0, diseno: 0, presupuestado: 1, taller: 3, montaje: 5, entregado: 6 };
const tareasEjemplo = (fase) => Object.fromEntries(TAREAS.slice(0, AVANCE[fase]).map(([id]) => [id, true]));

export const nuevoId = (letra = 'p') => `${letra}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function anotar(p, texto) {
  const resto = p.historial?.[0]?.texto === texto ? p.historial.slice(1) : p.historial ?? [];
  p.historial = [{ cuando: new Date().toISOString(), texto }, ...resto].slice(0, 30);
}

// Lo que sale de un cálculo. Precios y tablero se guardan para poder repetirlo igual.
function delCalculo(c) {
  const o = c.corte.opciones;
  return {
    mueble: c.mueble, diseno: c.diseno, total: c.presupuesto?.total ?? 0, geometria: c.despiece.geometria,
    tableros: c.corte.principal.tableros.length + c.corte.trasera.tableros.length,
    precios: c.precios, tablero: { largo: o.largoTablero, ancho: o.anchoTablero, sierra: o.sierra, veta: o.veta },
  };
}

// Un proyecto reúne uno o varios muebles; el total y los tableros son la suma.
function recontar(p) {
  p.total = Math.round(p.muebles.reduce((s, m) => s + m.total, 0) * 100) / 100;
  p.tableros = p.muebles.reduce((s, m) => s + m.tableros, 0);
  p.geometria = p.muebles[0].geometria;
}

export function montarProyecto(c, { nombre, cliente, estado: fase, entrega }) {
  const p = { id: nuevoId(), nombre, cliente, estado: fase, entrega, muebles: [{ id: nuevoId('m'), nombre, ...delCalculo(c) }] };
  recontar(p);
  anotar(p, 'Proyecto creado');
  return p;
}

// Actualiza el mueble indicado o añade uno nuevo.
export function ponerMueble(p, c, { id, nombre }) {
  let m = p.muebles.find((x) => x.id === id);
  if (m) {
    Object.assign(m, delCalculo(c), { nombre });
    anotar(p, `Mueble actualizado: ${nombre}`);
  } else {
    m = { id: nuevoId('m'), nombre, ...delCalculo(c) };
    p.muebles.push(m);
    anotar(p, `Mueble añadido: ${nombre}`);
  }
  recontar(p);
  return m;
}

export function quitarMueble(p, id) {
  const m = p.muebles.find((x) => x.id === id);
  if (!m || p.muebles.length < 2) return;
  p.muebles = p.muebles.filter((x) => x !== m);
  recontar(p);
  anotar(p, `Mueble quitado: ${m.nombre}`);
  guardar();
}

// Los datos guardados antes tenían un solo mueble por proyecto.
export function migrar(p) {
  if (p.muebles) return false;
  const { mueble, diseno, precios, tablero, total, geometria, tableros } = p;
  p.muebles = [{ id: 'm1', nombre: p.nombre, mueble, diseno, total, geometria, tableros, precios, tablero }];
  for (const k of ['mueble', 'diseno', 'precios', 'tablero']) delete p[k];
  return true;
}

export const buscar = (id) => estado.proyectos.find((p) => p.id === id);

export function cambiarEstado(p, fase) {
  if (p.estado === fase) return;
  p.estado = fase;
  anotar(p, `Pasa a «${nombreEstado(fase)}»`);
  guardar();
}

export function duplicar(p) {
  const copia = { ...structuredClone(p), id: nuevoId(), nombre: `${p.nombre.slice(0, 52)} (copia)`, estado: 'diseno', tareas: {}, historial: [] };
  for (const k of ['numero', 'cobros', 'montaje', 'pedido']) delete copia[k];
  delete copia.visita; // la copia es para otro sitio: ni medidas de obra ni fotos
  copia.muebles.forEach((m) => delete m.hueco);
  anotar(copia, `Copia de «${p.nombre}»`);
  estado.proyectos.unshift(copia);
  guardar();
  return copia;
}

export function borrar(id) {
  estado.proyectos = estado.proyectos.filter((p) => p.id !== id);
  estado.citas = (estado.citas ?? []).filter((c) => c.proyecto !== id);
  guardar();
  borrarDe(id).catch(() => {});
}

export const pedidoDe = (m) => ({ mueble: m.mueble, diseno: m.diseno, precios: m.precios, tablero: m.tablero });

// El cálculo no cambia si no cambia el mueble: se pide una vez y se reutiliza.
const calculos = new Map();
export function calculosDe(p, usar, fallo) {
  const claves = p.muebles.map((m) => JSON.stringify(pedidoDe(m)));
  const listo = () => usar(claves.map((k) => calculos.get(k)));
  if (claves.every((k) => calculos.has(k))) return listo();
  return Promise.all(p.muebles.map(async (m, i) => {
    if (!calculos.has(claves[i])) calculos.set(claves[i], await api('/api/calcular', pedidoDe(m)));
  })).then(listo).catch(fallo);
}

// Numeración correlativa; cada proyecto conserva su número.
export function numeroOferta(p) {
  if (!p.numero) {
    estado.ultimaOferta = (estado.ultimaOferta ?? 0) + 1;
    p.numero = `${new Date().getFullYear()}-${String(estado.ultimaOferta).padStart(3, '0')}`;
    anotar(p, `Presupuesto para el cliente nº ${p.numero}`);
    guardar();
  }
  return p.numero;
}

// Texto provisional: el taller debe poner sus condiciones reales.
const CONDICIONES = 'Presupuesto válido durante 30 días.\nLas medidas se confirman en obra antes de fabricar.';
export const condiciones = () => estado.condiciones || CONDICIONES;
export function guardarCondiciones(texto) {
  estado.condiciones = texto.trim();
  guardar();
}

// Agenda y cobros inventados para que el ejemplo no salga vacío.
function ambientar({ proyectos }) {
  const plan = (i, desde, pagados) => {
    const p = proyectos[i];
    p.cobros = planEstandar(p.total, enDias(desde), p.entrega).map((c, n) => ({ id: `c${i}-${n}`, ...c, ...(n < pagados && { cobrado: c.fecha < hoy() ? c.fecha : hoy(), forma: 'Transferencia' }) }));
  };
  plan(0, -20, 1); plan(2, -30, 2); plan(5, -6, 1); plan(7, -40, 2);
  proyectos[0].montaje = enDias(7);
  proyectos[2].montaje = enDias(1);
  proyectos[4].visita = { fecha: enDias(2) };
  delete proyectos[5].tareas.material; // queda un pedido por hacer
  estado.citas = [
    { id: 'k1', fecha: enDias(1), hora: '17:30', texto: 'Enseñar muestras de acabado', proyecto: 'demo1' },
    { id: 'k2', fecha: enDias(4), hora: '09:00', texto: 'Recoger herrajes en el almacén', proyecto: '' },
  ];
}

async function crearProyecto({ mueble, diseno, ...ficha }) {
  return montarProyecto(await api('/api/calcular', { mueble, diseno }), ficha);
}

export async function cargar() {
  try { estado = JSON.parse(localStorage.getItem(CLAVE)); } catch { estado = null; }
  if (estado?.proyectos && estado?.clientes) {
    const original = JSON.stringify(estado);
    if (estado.proyectos.map(migrar).includes(true)) {
      try { localStorage.setItem(`${CLAVE}-copia`, original); } catch { /* sin sitio para la copia */ }
      guardar();
    }
    for (const p of estado.proyectos) if (p.id.startsWith('demo')) p.tareas ??= tareasEjemplo(p.estado);
    return;
  }
  const proyectos = await Promise.all(PROYECTOS.map(async ([nombre, cliente, fase, dias, tipo, ancho, alto, fondo, modulos], i) => ({
    ...await crearProyecto({ nombre, cliente, estado: fase, entrega: enDias(dias), mueble: { tipo, ancho, alto, fondo, material: 'Melamina roble' }, diseno: { nombre, modulos } }),
    id: `demo${i}`, tareas: tareasEjemplo(fase), historial: [],
  })));
  estado = { clientes: structuredClone(CLIENTES), proyectos };
  const despacho = proyectos[1];
  ponerMueble(despacho, await api('/api/calcular', { mueble: { tipo: 'mueble_bajo', ancho: 2000, alto: 750, fondo: 450, material: 'Melamina roble' }, diseno: { modulos: [m('puertas', 1), m('cajones', 3), m('puertas', 1)] } }), { nombre: 'Mueble bajo archivador' });
  despacho.historial = [];
  ambientar(estado);
  guardar();
}

export async function reiniciar() {
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  await vaciar().catch(() => {});
  location.hash = '#inicio';
  location.reload();
}

export const cliente = (id) => estado.clientes.find((c) => c.id === id)?.nombre ?? 'Sin cliente';
export const nombreEstado = (id) => ESTADOS.find(([e]) => e === id)?.[1] ?? id;
