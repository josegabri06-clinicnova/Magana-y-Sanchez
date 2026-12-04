// Sección «Asistente»: se explica el encargo hablando y sale un proyecto. El carpintero confirma siempre.
import { el, api, eur, dibujar, avisar } from './ui.js';
import { datos, guardar, montarProyecto, ponerMueble, buscar, anotar } from './datos.js';
import { elegirMueble } from './ficha.js';

const TIPOS = [['armario', 'Armario'], ['estanteria', 'Estantería'], ['mueble_bajo', 'Mueble bajo']];
const MATERIALES = ['Melamina roble', 'Melamina blanca', 'Nogal', 'Gris antracita', 'Pino macizo'];
const MODULOS = { baldas: 'Baldas', cajones: 'Cajones', puertas: 'Puertas', colgar: 'Colgar', abierto: 'Hueco' };
const MEDIDAS = [['ancho', 'Ancho', 300, 5000], ['alto', 'Alto', 300, 3000], ['fondo', 'Fondo', 200, 900]];
const TABLERO = { largo: 2440, ancho: 1220, sierra: 4, veta: true };
const BIENVENIDA = 'Cuéntame el encargo como se lo contarías a un compañero. Puedes escribirlo o dictarlo con el micrófono del teclado.';
const EJEMPLOS = [
  'Armario de 2,40 por 2,40 en roble, con sitio para abrigos y tres cajones',
  'Estantería blanca de 1,80 de ancho y 2,20 de alto, solo baldas',
  'Mueble bajo para la tele de 180 x 55 x 42 cm con puertas y cajones',
];
const NUEVO = 'nuevo';

let raiz, mensajes, sugerencias, campo, boton, lado, privacidad;
let proveedor = null;
let estado;
const vacio = () => ({ borrador: {}, pregunta: null, resultado: null, calculo: null, frases: [], cliente: '', clienteNuevo: '', destino: '', nombre: null });

const norma = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const COMUNES = ['familia', 'estudio', 'hostal', 'clinica', 'cafe', 'roble', 'blanco', 'blanca', 'nogal', 'pino', 'gris', 'bajo'];

// Los clientes se reconocen aquí, en el navegador: su nombre no se envía a ninguna IA.
function quitarClientes(texto) {
  let id = null;
  const limpio = texto.normalize('NFC').replace(/\p{L}+/gu, (palabra) => {
    const c = datos().clientes.find((x) => norma(x.nombre).split(/\s+/).some((n) => n.length > 3 && !COMUNES.includes(n) && n === norma(palabra)));
    if (!c) return palabra;
    id ??= c.id;
    return 'cliente';
  });
  return { limpio, id };
}

function decir(texto, de = 'asistente') {
  mensajes.append(el('li', { class: `de-${de}` }, texto));
  mensajes.scrollTop = mensajes.scrollHeight;
}

function proponer(opciones, verResumen = false) {
  sugerencias.replaceChildren(...opciones.map((o) => el('button', { type: 'button', onclick: () => enviar(o.texto, false) }, o.texto)),
    ...(verResumen ? [el('button', { type: 'button', class: 'solo-estrecho', onclick: () => lado.scrollIntoView({ behavior: 'smooth' }) }, 'Ver resumen ↓')] : []));
  mensajes.scrollTop = mensajes.scrollHeight; // las sugerencias restan alto a la conversación
}

function ocupar(si) {
  boton.disabled = si;
  boton.textContent = si ? '…' : 'Enviar';
  sugerencias.querySelectorAll('button').forEach((b) => { b.disabled = si; });
}

let turno = 0;
async function consultar(texto, borrador) {
  const mio = ++turno;
  ocupar(true);
  try {
    const r = await api('/api/asistente', { texto, borrador, pregunta: estado.pregunta?.campo, ia: Boolean(proveedor) });
    if (mio !== turno) return;
    let calculo = null, fallo = null;
    if (r.mueble) {
      const notas = estado.frases.join(' · ').slice(0, 600);
      try { calculo = await api('/api/calcular', { mueble: { ...r.mueble, notas }, diseno: r.diseno, tablero: TABLERO }); } catch (e) { fallo = e.message; }
      if (mio !== turno) return;
    }
    const anterior = { campo: estado.pregunta?.campo, completo: Boolean(estado.calculo) };
    Object.assign(estado, { borrador: r.borrador, pregunta: r.pregunta, resultado: r.mueble ? r : null, calculo });
    r.avisos.forEach((a) => decir(a, 'aviso'));
    if (texto) decir(r.entendido.length ? `Apuntado: ${r.entendido.join(' · ')}.` : 'De esa frase no he sacado ningún dato nuevo.');
    // Al corregir un campo a mano no se repite lo que ya se dijo.
    if (r.pregunta) { if (texto || r.pregunta.campo !== anterior.campo) decir(r.pregunta.texto); }
    else if (fallo) decir(`Con estos datos no me salen las cuentas: ${fallo}. Corrígelo en el resumen o dímelo.`, 'aviso');
    else if (texto || !anterior.completo) decir(calculo.presupuesto ? 'Ya lo tengo. Revisa el resumen y, si está bien, crea el proyecto. Si algo no cuadra, dímelo.' : 'Hay piezas que no caben en el tablero. Revisa las medidas antes de seguir.');
    proponer(r.pregunta?.opciones ?? [], Boolean(calculo));
    pintarResumen();
  } catch (e) {
    if (mio === turno) decir(`No he podido procesarlo: ${e.message}`, 'aviso');
  } finally {
    if (mio === turno) ocupar(false);
  }
}

function enviar(texto, escrito = true) {
  if (boton.disabled) return false;
  const { limpio, id } = quitarClientes(texto);
  decir(texto, 'usuario');
  if (id) { estado.cliente = id; decir(`Cliente reconocido: ${datos().clientes.find((c) => c.id === id).nombre}.`); }
  if (escrito && texto.split(/\s+/).length > 3) estado.frases.push(texto); // las respuestas cortas no son «lo que pidió»
  sugerencias.replaceChildren();
  consultar(limpio, estado.borrador);
  pintarResumen();
  return true;
}

function empezar() {
  turno++;
  estado = vacio();
  mensajes.replaceChildren();
  decir(BIENVENIDA);
  proponer(EJEMPLOS.map((texto) => ({ texto })));
  campo.value = '';
  ocupar(false);
  pintarResumen();
}

function corregir(clave, valor) {
  consultar('', { ...estado.borrador, [clave]: valor });
}

function dato(nombre, control, falta) {
  return el('label', { class: falta ? 'dato falta' : 'dato' }, el('span', {}, nombre), control);
}

function selector(opciones, valor, alCambiar) {
  const s = el('select', {}, ...opciones.map(([v, t]) => el('option', { value: v }, t)));
  s.value = valor;
  s.addEventListener('change', () => alCambiar(s.value));
  return s;
}

function crear() {
  let id = estado.cliente;
  const nuevo = estado.clienteNuevo.trim();
  if (!id || (id === NUEVO && !nuevo)) { avisar('Indica para qué cliente es', true); lado.querySelector('.dato-cliente').focus(); return; }
  if (id === NUEVO) {
    id = `c${Date.now().toString(36)}`;
    datos().clientes.unshift({ id, nombre: nuevo, ciudad: '', tipo: 'Particular' });
  }
  const nombre = nombreProyecto().slice(0, 60);
  let proyecto = buscar(estado.destino);
  const dentro = proyecto?.cliente === id;
  let mueble;
  if (dentro) {
    mueble = ponerMueble(proyecto, estado.calculo, { nombre });
    anotar(proyecto, `Añadido con el asistente: ${nombre}`);
  } else {
    const entrega = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    proyecto = montarProyecto(estado.calculo, { nombre, cliente: id, estado: 'diseno', entrega });
    anotar(proyecto, 'Creado con el asistente');
    datos().proyectos.unshift(proyecto);
    [mueble] = proyecto.muebles;
  }
  guardar();
  empezar();
  elegirMueble(proyecto.id, mueble.id);
  location.hash = `#proyecto/${proyecto.id}`;
  avisar(dentro ? 'Mueble añadido al proyecto' : 'Proyecto creado');
}

const nombreProyecto = () => estado.nombre?.trim() || estado.resultado.diseno.nombre;

function pintarResumen() {
  const b = estado.borrador;
  const medida = ([clave, nombre, min, max]) => {
    const i = el('input', { type: 'number', inputmode: 'numeric', min, max, placeholder: 'Pendiente', value: b[clave] ?? '' });
    i.addEventListener('change', () => {
      if (!i.value || !i.checkValidity()) { avisar(`${nombre}: entre ${min} y ${max} mm`, true); i.value = b[clave] ?? ''; return; }
      corregir(clave, Number(i.value));
    });
    return el('label', { class: b[clave] ? 'dato' : 'dato falta' }, el('span', {}, `${nombre} mm`), i);
  };
  const cliente = selector([['', 'Elige un cliente…'], ...datos().clientes.map((c) => [c.id, c.nombre]), [NUEVO, '+ Cliente nuevo']], estado.cliente, (v) => { estado.cliente = v; estado.destino = ''; pintarResumen(); });
  cliente.classList.add('dato-cliente');
  const clienteNuevo = el('input', { maxlength: 60, placeholder: 'Nombre del cliente', value: estado.clienteNuevo });
  clienteNuevo.addEventListener('input', () => { estado.clienteNuevo = clienteNuevo.value; });

  const partes = [
    el('div', { class: 'titulo-caja' }, el('h2', {}, 'El encargo'), el('button', { type: 'button', class: 'enlace', onclick: empezar }, 'Empezar de nuevo')),
    dato('Mueble', selector([['', 'Pendiente'], ...TIPOS], b.tipo ?? '', (v) => v && corregir('tipo', v)), !b.tipo),
    el('div', { class: 'tres medidas-asistente' }, ...MEDIDAS.map(medida)),
    dato('Acabado', selector([['', 'Sin decidir'], ...MATERIALES.map((m) => [m, m])], b.material ?? '', (v) => corregir('material', v || null)), false),
    dato('Cliente', cliente, !estado.cliente),
    estado.cliente === NUEVO && dato('Nombre', clienteNuevo, false),
    el('p', { class: 'rotulo' }, 'Distribución'),
    b.modulos ? el('div', { class: 'etiquetas' }, ...(estado.resultado?.diseno.modulos ?? b.modulos).map((m, i) => el('span', {}, `${i + 1} · ${MODULOS[m.tipo]}${m.cantidad && (m.tipo === 'cajones' || m.tipo === 'baldas') ? ` (${m.cantidad})` : ''}`)))
      : el('p', { class: 'nota' }, 'Pendiente'),
  ];
  const { resultado: r, calculo: c } = estado;
  if (r && c) {
    const nombre = el('input', { maxlength: 60, value: nombreProyecto() });
    nombre.addEventListener('input', () => { estado.nombre = nombre.value; });
    const suyos = datos().proyectos.filter((p) => p.cliente === estado.cliente && p.estado !== 'entregado');
    const destino = suyos.length > 0 && dato('Dónde', selector([['', 'Proyecto nuevo'], ...suyos.map((p) => [p.id, `Añadir a «${p.nombre}»`])], estado.destino, (v) => { estado.destino = v; pintarResumen(); }), false);
    const crearBoton = el('button', { type: 'button', class: 'crear', onclick: crear }, estado.destino ? 'Añadir al proyecto' : 'Crear proyecto');
    partes.push(
      el('div', { class: 'dibujo' }, dibujar(c.despiece.geometria)),
      el('div', { class: 'precio-asistente' }, el('span', {}, 'Total con IVA · precios de ejemplo'), el('strong', {}, c.presupuesto ? eur(c.presupuesto.total, 0) : 'Revisar')),
      r.supuestos.length > 0 && el('div', {}, el('p', { class: 'rotulo' }, 'Lo he supuesto yo · revísalo'), el('ul', { class: 'avisos' }, ...r.supuestos.map((s) => el('li', {}, s)))),
      destino, dato('Nombre', nombre, false), crearBoton);
  } else {
    partes.push(el('p', { class: 'nota' }, 'Cuando estén todos los datos verás aquí el dibujo y el precio.'));
  }
  lado.replaceChildren(...partes.filter(Boolean));
}

function construir() {
  mensajes = el('ol', { class: 'mensajes', 'aria-live': 'polite' });
  sugerencias = el('div', { class: 'sugerencias' });
  campo = el('textarea', { rows: 2, maxlength: 600, 'aria-label': 'Explica el encargo', placeholder: 'Explica el encargo…' });
  boton = el('button', {}, 'Enviar');
  const form = el('form', { class: 'escribir', onsubmit: (e) => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (texto && enviar(texto)) campo.value = '';
  } }, campo, boton);
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  privacidad = el('p', { class: 'nota privacidad' });
  lado = el('aside', { class: 'caja resumen-encargo' });
  raiz = el('div', { class: 'asistente' }, el('section', { class: 'caja chat' }, mensajes, sugerencias, form, privacidad), lado);
  empezar();
  const explicar = () => {
    privacidad.textContent = proveedor
      ? `Lo que escribas se envía a ${proveedor.nombre} para interpretarlo. Se quitan los nombres de los clientes ya dados de alta; no pongas teléfonos ni direcciones.`
      : 'Modo básico, sin IA: entiende frases sencillas y no envía nada fuera.';
  };
  explicar();
  api('/api/estado').then(({ proveedores }) => { proveedor = proveedores.find((p) => p.activo) ?? null; explicar(); }).catch(() => {});
}

export function asistente() {
  if (!raiz) construir(); // se crea una sola vez: la conversación sigue al cambiar de sección
  else pintarResumen();
  requestAnimationFrame(() => { mensajes.scrollTop = mensajes.scrollHeight; });
  return [el('div', { class: 'cabecera' }, el('div', {}, el('h1', {}, 'Asistente'), el('p', {}, 'Explica lo que quiere el cliente y te dejo el proyecto preparado'))), raiz];
}
