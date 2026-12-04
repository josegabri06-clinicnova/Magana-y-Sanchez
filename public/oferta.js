// Presupuesto para entregar al cliente. Aquí NO van costes, margen, despiece ni notas internas.
import { el, eur, dibujar, avisar } from './ui.js';
import { datos, buscar, calculosDe, numeroOferta, condiciones, guardarCondiciones } from './datos.js';

import { TIPOS, noExiste } from './ficha.js';
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function describir(m) {
  if (m.tipo === 'baldas') return m.cantidad ? cuantos(m.cantidad, 'balda', 'baldas') : 'Hueco libre';
  if (m.tipo === 'cajones') return cuantos(m.cantidad, 'cajón', 'cajones');
  if (m.tipo === 'puertas') return cuantos(m.hojas, 'puerta', 'puertas') + (m.cantidad ? ` con ${cuantos(m.cantidad, 'balda interior', 'baldas interiores')}` : '');
  if (m.tipo === 'colgar') return m.cantidad ? 'Barra de colgar y maletero' : 'Barra de colgar';
  return 'Hueco abierto';
}

const suma = (lista) => Math.round(lista.reduce((s, n) => s + n, 0) * 100) / 100;

// Lo que ve el cliente de cada mueble.
function mueble(m, { despiece, mueble: x, presupuesto }, varios, proyecto) {
  const h = despiece.herrajes;
  const herrajes = [h.bisagras && cuantos(h.bisagras, 'bisagra', 'bisagras'), h.guias && cuantos(h.guias, 'juego de guías', 'juegos de guías'),
    h.tiradores && cuantos(h.tiradores, 'tirador', 'tiradores'), h.barras && cuantos(h.barras, 'barra de colgar', 'barras de colgar')].filter(Boolean);
  return el('section', { class: 'hoja-mueble' },
    varios && el('h2', { class: 'hoja-nombre' }, m.nombre === proyecto ? TIPOS[x.tipo] : m.nombre), // sin repetir el título
    el('p', { class: 'hoja-medidas' }, `${TIPOS[x.tipo]} a medida · ${x.material} · ${x.ancho} × ${x.alto} × ${x.fondo} mm (ancho × alto × fondo)`),
    el('div', { class: 'hoja-cuerpo' },
      el('figure', {}, el('div', { class: 'hoja-dibujo' }, dibujar(despiece.geometria)), el('figcaption', {}, 'Dibujo frontal orientativo')),
      el('div', {}, el('h2', {}, 'Qué incluye'),
        el('ol', {}, ...despiece.geometria.modulos.map((y) => el('li', {}, describir(y)))),
        herrajes.length > 0 && el('p', {}, `Herrajes: ${herrajes.join(', ')}.`),
        el('p', {}, 'El precio incluye materiales, herrajes y mano de obra.'),
        varios && el('p', { class: 'hoja-importe' }, 'Importe sin IVA: ', el('b', {}, eur(presupuesto.base))))));
}

function hoja(p, calculos) {
  const destinatario = datos().clientes.find((x) => x.id === p.cliente);
  const varios = calculos.length > 1;
  const ivas = [...new Set(calculos.map((c) => c.precios.iva))];
  const de = (k) => suma(calculos.map((c) => c.presupuesto[k]));
  const texto = el('p', { class: 'hoja-condiciones' }, condiciones());
  const articulo = el('article', { class: varios ? 'hoja varios' : 'hoja' },
    el('header', { class: 'hoja-cabecera' },
      el('div', { class: 'hoja-marca' }, el('img', { src: '/monograma-limpio.png', alt: '' }), el('b', {}, 'Magaña y Sánchez')),
      el('div', { class: 'derecha' }, el('strong', {}, 'Presupuesto'), el('span', {}, `Nº ${numeroOferta(p)}`),
        el('span', {}, new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })))),
    el('p', { class: 'rotulo' }, 'Preparado para'),
    el('p', { class: 'hoja-cliente' }, el('b', {}, destinatario?.nombre ?? 'Cliente'), destinatario?.ciudad ? ` · ${destinatario.ciudad}` : ''),
    el('h1', {}, p.nombre),
    ...calculos.map((c, i) => mueble(p.muebles[i], c, varios, p.nombre)),
    el('table', { class: 'hoja-precio' },
      el('tr', {}, el('td', {}, 'Importe sin IVA'), el('td', {}, eur(de('base')))),
      el('tr', {}, el('td', {}, ivas.length === 1 ? `IVA ${ivas[0].toLocaleString('es-ES')} %` : 'IVA'), el('td', {}, eur(de('iva')))),
      el('tr', { class: 'hoja-total' }, el('td', {}, 'Total'), el('td', {}, eur(de('total'))))),
    el('h2', {}, 'Condiciones'), texto,
    el('div', { class: 'hoja-firmas' }, el('div', {}, 'Magaña y Sánchez'), el('div', {}, 'Conforme el cliente · firma y fecha')),
    el('footer', {}, 'Documento de demostración con precios de ejemplo.'));

  const campo = el('textarea', { rows: 4, maxlength: 800 }, condiciones());
  campo.addEventListener('input', () => { texto.textContent = campo.value; });
  campo.addEventListener('change', () => { guardarCondiciones(campo.value); campo.value = texto.textContent = condiciones(); avisar('Condiciones guardadas'); });
  const editor = el('details', { class: 'caja hoja-editor no-imprimir' }, el('summary', {}, 'Editar condiciones'),
    el('label', {}, 'Se usan en todos los presupuestos', campo));

  const imprimir = el('button', { type: 'button', onclick: () => {
    const antes = document.title; // el título es el nombre que propone el navegador para el PDF
    document.title = `Presupuesto ${p.numero} - Magaña y Sánchez`;
    addEventListener('afterprint', () => { document.title = antes; }, { once: true });
    window.print();
  } }, 'Imprimir / Guardar PDF');
  return { articulo, editor, imprimir };
}

export function oferta(id) {
  const p = buscar(id);
  if (!p) return noExiste();
  const acciones = el('div', { class: 'acciones' });
  const zona = el('div', {}, el('p', { class: 'nota' }, 'Preparando el presupuesto…'));
  const parar = (motivo) => zona.replaceChildren(el('div', { class: 'caja' }, el('h2', {}, 'Todavía no se puede entregar'), el('p', {}, motivo), el('a', { class: 'boton', href: `#proyecto/${id}` }, 'Volver a la ficha')));
  calculosDe(p, (calculos) => {
    for (const [i, c] of calculos.entries()) {
      const { nombre, total } = p.muebles[i];
      if (!c.presupuesto) return parar(`«${nombre}» tiene piezas que no caben en el tablero. Revisa el diseño.`);
      if (Math.abs(c.presupuesto.total - total) >= 0.01) return parar(`El total guardado de «${nombre}» ya no coincide con el cálculo. Abre «Editar diseño», revísalo y guarda.`);
    }
    const { articulo, editor, imprimir } = hoja(p, calculos);
    acciones.replaceChildren(imprimir);
    zona.replaceChildren(editor, articulo);
  }, (e) => parar(`No se pudo calcular: ${e.message}`));
  return [el('div', { class: 'hoja-barra no-imprimir' }, el('a', { class: 'volver', href: `#proyecto/${id}` }, '← Volver a la ficha'), acciones), zona];
}
