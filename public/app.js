// Asistente de diseño en cuatro pasos.
import { $, el, api, eur, dibujar, silueta, avisar } from './ui.js';
import { datos, guardar, cargar, montarProyecto, ponerMueble, buscar, pedidoDe } from './datos.js';
import { elegirMueble } from './ficha.js';
import { informe, cifras, descargarCsv } from './informe.js';
import { iniciarPanel } from './panel.js';

const form = $('#form');
const todos = (s) => [...document.querySelectorAll(s)];
let mueble, diseno, ultimo, foto = null, propuestas = [], elegida = 0;
let paso = 1, moduloActivo = 0, version = 0, hayImagenIA = false;
let editando = null, pestana = 'presupuesto'; // editando: { proyecto, mueble } · mueble null = uno nuevo
let cola = Promise.resolve();

const PASOS = ['Encargo', 'Propuestas', 'Ajustar', 'Presupuesto'];
const TEXTOS = ['Cuenta qué mueble hay que hacer', 'Elige la distribución que más encaje', 'Afina los módulos hasta dejarlo perfecto', 'Revisa los números y guarda el proyecto'];
const MATERIALES = [['Melamina roble', '#c99c6b'], ['Melamina blanca', '#f4f1ec'], ['Nogal', '#6d4a31'], ['Gris antracita', '#4a4a4c'], ['Pino macizo', '#e0bd85']];
const ESTILOS = [['', 'Libre'], ['Moderno', 'Moderno'], ['Nórdico', 'Nórdico'], ['Rústico', 'Rústico'], ['Industrial', 'Industrial']];
const MEDIDAS = { armario: [1800, 2400, 600], estanteria: [1200, 2200, 350], mueble_bajo: [1800, 800, 450] };
const TIPOS_MODULO = { baldas: 'Baldas', cajones: 'Cajones', puertas: 'Puertas', colgar: 'Colgar', abierto: 'Hueco' };
const NOMBRES = { tablero: 'Tablero', tableroTrasera: 'Trasera', canto: 'Canto /m', bisagra: 'Bisagra', guia: 'Guías', tirador: 'Tirador', soporte: 'Soporte', barra: 'Barra', horas: 'Horas', precioHora: '€ / hora', margen: 'Margen %', iva: 'IVA %' };

const leerMueble = () => Object.fromEntries(new FormData(form));
const leerPrecios = () => Object.fromEntries(todos('[data-precio]').map((i) => [i.dataset.precio, i.value]));
const leerTablero = () => Object.fromEntries(todos('[data-tablero]').map((i) => [i.dataset.tablero, i.type === 'checkbox' ? i.checked : i.value]));
const pedirCalculo = (m, d) => api('/api/calcular', { mueble: m, diseno: d, precios: leerPrecios(), tablero: leerTablero() });

async function intentar(f) {
  try { await f(); } catch (e) { avisar(e.message, true); }
}

/* ---------- Pasos ---------- */
function irA(n) {
  if (n > 1 && !diseno) return;
  paso = n;
  const proyecto = editando && buscar(editando.proyecto);
  const accion = !proyecto ? 'Guardar proyecto' : editando.mueble ? 'Guardar cambios' : 'Añadir al proyecto';
  $('#titulo-asistente').textContent = !proyecto ? 'Nuevo diseño' : editando.mueble ? 'Editar mueble' : 'Añadir mueble';
  $('#guardar h2').textContent = accion;
  $('#guardar > button').textContent = accion;
  $('#g-nombre-texto').textContent = proyecto ? 'Nombre del mueble' : 'Nombre';
  $('#g-cliente').closest('label').hidden = Boolean(proyecto); // el cliente es el del proyecto
  todos('.paso').forEach((s) => s.classList.toggle('activo', Number(s.dataset.paso) === n));
  $('#paso-texto').textContent = proyecto ? `${proyecto.nombre} · ${TEXTOS[n - 1].toLowerCase()}` : TEXTOS[n - 1];
  $('#pasos').replaceChildren(...PASOS.map((nombre, i) => {
    const b = el('button', { type: 'button', onclick: () => irA(i + 1) }, el('i', {}, i + 1 < n ? '✓' : String(i + 1)), el('span', {}, nombre));
    b.disabled = i > 0 && !diseno;
    return el('li', { class: i + 1 === n ? 'actual' : i + 1 < n ? 'hecho' : '', ...(i + 1 === n && { 'aria-current': 'step' }) }, b);
  }));
  if (n === 4) rellenarClientes();
  scrollTo(0, 0);
}

// Si cambia el encargo, las propuestas anteriores dejan de valer.
function invalidar() {
  version++;
  diseno = ultimo = undefined;
  propuestas = [];
  irA(1);
}

/* ---------- Paso 1 ---------- */
function chips(contenedor, nombre, opciones, inicial) {
  $(contenedor).replaceChildren(...opciones.map(([valor, texto, color]) => {
    const radio = el('input', { type: 'radio', name: nombre, value: valor });
    if (valor === inicial) radio.setAttribute('checked', ''); // como atributo, para que «Empezar otro» lo recupere
    let punto = null;
    if (nombre === 'material') { punto = el('i', { class: 'muestra' }); punto.style.background = color; }
    return el('label', { class: 'opcion chip' }, radio, el('span', {}, punto, texto));
  }));
}

async function iniciar() {
  chips('#materiales', 'material', MATERIALES.map(([t, c]) => [t, t, c]), MATERIALES[0][0]);
  chips('#estilos', 'estilo', ESTILOS, '');
  todos('[data-tipo]').forEach((i) => i.replaceChildren(silueta(i.dataset.tipo)));
  const { proveedores, precios } = await api('/api/estado');
  const activos = proveedores.filter((p) => p.activo);
  hayImagenIA = activos.some((p) => p.id !== 'anthropic');
  $('#bloque-ia').hidden = !activos.length;
  $('#proveedores').replaceChildren(...activos.map((p) => {
    const c = el('input', { type: 'checkbox', value: p.id, 'data-ia': '' });
    c.checked = true;
    return el('label', { class: 'casilla', title: p.modelo }, c, p.nombre);
  }));
  $('#precios').replaceChildren(...Object.entries(precios).map(([k, v]) => el('label', {}, NOMBRES[k], el('input', { type: 'number', min: '0', step: 'any', value: v, 'data-precio': k }))));
  $('#visualizar').disabled = !hayImagenIA;
  $('.lienzo-pie').classList.toggle('sin-ia', !hayImagenIA);
  $('#estado-imagen').textContent = hayImagenIA ? '' : 'Disponible al conectar la IA';
  irA(1);
}

form.addEventListener('change', (e) => {
  if (e.target.name === 'tipo') {
    const [ancho, alto, fondo] = MEDIDAS[e.target.value];
    Object.assign(form.elements.ancho, { value: ancho });
    Object.assign(form.elements.alto, { value: alto });
    Object.assign(form.elements.fondo, { value: fondo });
  }
  if (e.target.name) invalidar();
  else if (diseno && (e.target.dataset.precio || e.target.dataset.tablero !== undefined)) cambiar(() => {});
});
form.addEventListener('invalid', (e) => e.target.closest('details')?.setAttribute('open', ''), true);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  intentar(async () => {
    const boton = $('#generar');
    boton.disabled = true;
    boton.textContent = 'Preparando propuestas…';
    const v = ++version;
    try {
      const pedido = leerMueble();
      const r = await api('/api/disenar', { mueble: pedido, proveedores: todos('[data-ia]:checked').map((c) => c.value) });
      const listas = [];
      for (const p of r.propuestas) {
        try { listas.push({ ...p, calculo: await pedirCalculo(pedido, p.diseno) }); } catch (err) { r.errores.push(`${p.origen}: ${err.message}`); }
      }
      if (v !== version) return; // el encargo cambió mientras tanto
      if (!listas.length) throw new Error(r.errores.join(' · ') || 'No hubo propuestas');
      mueble = pedido;
      propuestas = listas;
      $('#origen').textContent = r.demo ? 'Propuestas de ejemplo, sin IA' : 'Propuestas generadas con IA';
      elegir(0);
      irA(2);
      if (r.errores.length) avisar(r.errores.join(' · '), true);
    } finally {
      boton.disabled = false;
      boton.textContent = 'Ver propuestas →';
    }
  });
});

/* ---------- Paso 2 ---------- */
function elegir(i) {
  elegida = i;
  diseno = structuredClone(propuestas[i].calculo.diseno);
  ultimo = propuestas[i].calculo;
  moduloActivo = 0;
  pintarPropuestas();
  pintar();
}

function pintarPropuestas() {
  $('#propuestas').replaceChildren(...propuestas.map((p, i) => {
    const c = p.calculo;
    return el('button', { type: 'button', class: i === elegida ? 'propuesta activa' : 'propuesta', 'aria-pressed': String(i === elegida), onclick: () => elegir(i) },
      el('div', { class: 'vista' }, dibujar(c.despiece.geometria)),
      el('div', { class: 'datos' }, el('div', {}, el('strong', {}, p.diseno.nombre), el('small', {}, p.origen === 'Ejemplo sin IA' ? 'Plantilla de ejemplo' : p.origen)),
        el('b', {}, c.presupuesto ? eur(c.presupuesto.total, 0) : 'Revisar')),
      el('small', { class: 'resumen-modulos' }, c.diseno.modulos.map((m) => TIPOS_MODULO[m.tipo]).join(' · ')),
      el('span', { class: 'marca-elegida' }, i === elegida ? '✓ Elegida' : 'Elegir'));
  }));
}

/* ---------- Paso 3 ---------- */
// Los cambios se aplican en fila; si uno no es posible, se deshace.
function cambiar(modificar) {
  cola = cola.then(() => intentar(async () => {
    if (!diseno) return;
    const v = version;
    const copia = structuredClone(diseno);
    modificar(copia);
    const r = await pedirCalculo(mueble, copia);
    if (v !== version) return;
    if (r.diseno.modulos.length < copia.modulos.length) throw new Error('No caben más módulos en este ancho');
    ultimo = r;
    diseno = structuredClone(r.diseno);
    pintar();
  }));
}

function contador(titulo, valor, detalle, menos, mas, puedeMenos, puedeMas) {
  const boton = (texto, accion, activo, nombre) => {
    const b = el('button', { type: 'button', class: 'secundario', onclick: accion, 'aria-label': `${nombre} ${titulo.toLowerCase()}` }, texto);
    b.disabled = !activo;
    return b;
  };
  return el('div', { class: 'contador' }, el('div', {}, el('b', {}, titulo), el('small', {}, detalle)),
    el('div', {}, boton('−', menos, puedeMenos, 'Menos'), el('output', {}, valor), boton('+', mas, puedeMas, 'Más')));
}

function pintarEditor() {
  moduloActivo = Math.min(moduloActivo, diseno.modulos.length - 1);
  const m = diseno.modulos[moduloActivo];
  const geo = ultimo.despiece.geometria.modulos[moduloActivo];
  const i = moduloActivo;
  const seleccionar = (n) => { moduloActivo = n; pintarAlzado(); pintarEditor(); };
  $('#modulos').replaceChildren(...diseno.modulos.map((x, n) => el('button', { type: 'button', class: n === i ? 'pastilla activa' : 'pastilla', onclick: () => seleccionar(n) }, `${n + 1} · ${TIPOS_MODULO[x.tipo]}`)),
    el('button', { type: 'button', class: 'pastilla nueva', onclick: () => { moduloActivo = diseno.modulos.length; cambiar((d) => d.modulos.push({ tipo: 'baldas', cantidad: 3, peso: 1 })); } }, '+ Módulo'));
  const conCantidad = ['baldas', 'cajones', 'puertas'].includes(m.tipo);
  const minimo = m.tipo === 'cajones' ? 1 : 0;
  const quitar = el('button', { type: 'button', class: 'enlace', onclick: () => cambiar((d) => d.modulos.splice(i, 1)) }, 'Quitar este módulo');
  quitar.disabled = diseno.modulos.length === 1;
  $('#editor').replaceChildren(...[
    el('p', { class: 'rotulo' }, `Módulo ${i + 1}`),
    el('div', { class: 'segmentos' }, ...Object.entries(TIPOS_MODULO).map(([tipo, nombre]) => el('button', { type: 'button', class: m.tipo === tipo ? 'activo' : '', 'aria-pressed': String(m.tipo === tipo), onclick: () => cambiar((d) => { d.modulos[i].tipo = tipo; if (tipo === 'cajones') d.modulos[i].cantidad = Math.min(4, Math.max(2, d.modulos[i].cantidad)); }) }, nombre))),
    conCantidad && contador(m.tipo === 'cajones' ? 'Cajones' : 'Baldas', String(m.cantidad), m.tipo === 'puertas' ? 'Interiores, tras las puertas' : 'En este módulo',
      () => cambiar((d) => { d.modulos[i].cantidad -= 1; }), () => cambiar((d) => { d.modulos[i].cantidad += 1; }), m.cantidad > minimo, m.cantidad < 10),
    contador('Anchura', `${geo.ancho}`, 'mm interiores',
      () => cambiar((d) => { d.modulos[i].peso -= 0.25; }), () => cambiar((d) => { d.modulos[i].peso += 0.25; }), m.peso > 0.5 && diseno.modulos.length > 1, m.peso < 3 && diseno.modulos.length > 1),
    quitar].filter(Boolean));
}

function pintarAlzado() {
  $('#alzado').replaceChildren(dibujar(ultimo.despiece.geometria, { activo: moduloActivo, alElegir: (n) => { moduloActivo = n; pintarAlzado(); pintarEditor(); } }));
}

/* ---------- Paso 4 ---------- */
function pintarResultado() {
  const { presupuesto, mueble: m } = ultimo;
  $('#titulo').textContent = `${diseno.nombre} · ${m.ancho} × ${m.alto} × ${m.fondo} mm · ${m.material}`;
  $('#informe').replaceChildren(...informe(ultimo, pestana, (x) => { pestana = x; }));
  $('#total').textContent = presupuesto ? eur(presupuesto.total) : 'Revisar medidas';
  $('#cifras').replaceChildren(...cifras(ultimo));
}

function pintar() {
  const { mueble: m, presupuesto, despiece } = ultimo;
  $('#imagenes').replaceChildren(); // una imagen anterior ya no corresponde
  $('#titulo-ajuste').textContent = diseno.nombre;
  $('#medidas-ajuste').textContent = `${m.ancho} × ${m.alto} × ${m.fondo} mm · ${m.material} · ${despiece.avisos.length} avisos`;
  $('#precio-vivo').textContent = presupuesto ? eur(presupuesto.total, 0) : 'Revisar';
  pintarAlzado();
  pintarEditor();
  pintarResultado();
}

function rellenarClientes() {
  const sel = $('#g-cliente');
  const antes = sel.value;
  sel.replaceChildren(...datos().clientes.map((c) => el('option', { value: c.id }, c.nombre)));
  if (datos().clientes.some((c) => c.id === antes)) sel.value = antes;
}

todos('[data-ir]').forEach((b) => b.addEventListener('click', () => irA(Number(b.dataset.ir))));

// Deja el asistente en blanco, sin ningún proyecto abierto.
function empezarDeCero() {
  editando = null;
  form.reset();
  $('#g-nombre').value = '';
  $('#foto').dispatchEvent(new Event('change'));
  invalidar();
}

const rellenarForm = (valores) => {
  for (const [k, v] of Object.entries(valores)) if (v && form.elements[k]) form.elements[k].value = v;
};

// Abre un mueble de un proyecto (o uno nuevo dentro de él), opcionalmente con las medidas de la visita.
function abrir({ proyecto, mueble: id, medidas }) {
  return intentar(async () => {
    const p = buscar(proyecto);
    if (!p) return;
    const m = p.muebles.find((x) => x.id === id);
    const pedido = m && pedidoDe(m);
    const calculo = m && await api('/api/calcular', { ...pedido, mueble: { ...pedido.mueble, ...medidas } });
    empezarDeCero();
    editando = { proyecto, mueble: m?.id ?? null };
    location.hash = '#disenar';
    if (!m) { rellenarForm({ ...medidas }); irA(1); return; }
    rellenarForm(calculo.mueble);
    const o = calculo.corte.opciones;
    const tablero = { largo: o.largoTablero, ancho: o.anchoTablero, sierra: o.sierra, veta: o.veta };
    todos('[data-tablero]').forEach((i) => { if (i.type === 'checkbox') i.checked = tablero[i.dataset.tablero]; else i.value = tablero[i.dataset.tablero]; });
    todos('[data-precio]').forEach((i) => { i.value = calculo.precios[i.dataset.precio]; });
    mueble = calculo.mueble;
    propuestas = [{ origen: medidas ? 'Con las medidas de la visita' : 'Mueble guardado', calculo, diseno: calculo.diseno }];
    $('#origen').textContent = medidas ? 'Mismo diseño con las medidas tomadas en obra: revísalo y guarda' : 'Diseño guardado en el proyecto';
    elegir(0);
    $('#g-nombre').value = m.nombre;
    irA(3);
  });
}

const sigueExistiendo = () => {
  const p = buscar(editando.proyecto);
  return p && (!editando.mueble || p.muebles.some((m) => m.id === editando.mueble));
};

$('#otro').addEventListener('click', empezarDeCero);
addEventListener('nuevo-diseno', () => { if (editando) empezarDeCero(); else if (paso === 4) invalidar(); });
addEventListener('abrir-diseno', (e) => abrir(e.detail));
addEventListener('hashchange', () => {
  if (location.hash !== '#disenar') return;
  if (editando && !sigueExistiendo()) empezarDeCero();
  else if (paso === 4 && diseno) rellenarClientes();
});

// La foto se reduce y se vuelve a codificar: así no viajan la ubicación ni otros metadatos.
$('#foto').addEventListener('change', (e) => intentar(async () => {
  foto = null;
  $('#bloque-foto').hidden = true;
  $('#permiso').checked = false;
  const archivo = e.target.files?.[0];
  if (!archivo) return;
  const img = await createImageBitmap(archivo).catch(() => { throw new Error('No se puede leer esa foto: usa JPG o PNG'); });
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  foto = lienzo.toDataURL('image/jpeg', 0.85);
  $('#vista-foto').src = foto;
  $('#bloque-foto').hidden = false;
}));

$('#visualizar').addEventListener('click', async () => {
  const boton = $('#visualizar');
  const estado = $('#estado-imagen');
  if (foto && !$('#permiso').checked) { avisar('Marca la casilla de permiso de la foto (paso 1)', true); return; }
  boton.disabled = true;
  estado.textContent = 'Generando imagen… puede tardar un par de minutos';
  const pedido = diseno;
  try {
    const r = await api('/api/imagen', { mueble, diseno, foto });
    if (pedido !== diseno) { estado.textContent = ''; return; }
    $('#imagenes').replaceChildren(...r.imagenes.map((i) => el('figure', {}, el('img', { src: i.url, alt: `Propuesta de ${i.origen}` }),
      el('figcaption', {}, `${i.origen} · Imagen generada con IA, orientativa: no es un plano de fabricación.`))));
    estado.textContent = r.errores.join(' · ');
  } catch (e) { estado.textContent = ''; avisar(e.message, true); } finally { boton.disabled = false; }
});

$('#guardar').addEventListener('submit', (e) => {
  e.preventDefault();
  const nombre = $('#g-nombre').value.trim() || diseno.nombre;
  let proyecto = editando && sigueExistiendo() && buscar(editando.proyecto);
  const dentro = Boolean(proyecto);
  let guardado;
  if (dentro) {
    guardado = ponerMueble(proyecto, ultimo, { id: editando.mueble, nombre });
  } else {
    const entrega = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    proyecto = montarProyecto(ultimo, { nombre, cliente: $('#g-cliente').value, estado: 'diseno', entrega });
    datos().proyectos.unshift(proyecto);
    [guardado] = proyecto.muebles;
  }
  guardar();
  if (dentro) empezarDeCero();
  else { $('#g-nombre').value = ''; invalidar(); }
  elegirMueble(proyecto.id, guardado.id);
  location.hash = `#proyecto/${proyecto.id}`;
  avisar(dentro ? 'Guardado en el proyecto' : 'Proyecto guardado');
});
$('#imprimir').addEventListener('click', () => window.print());
$('#csv').addEventListener('click', () => {
  const nombre = $('#g-nombre').value.trim() || diseno.nombre;
  descargarCsv([{ nombre, calculo: ultimo }], nombre);
});

intentar(async () => {
  await cargar();
  iniciarPanel();
  await iniciar();
});
