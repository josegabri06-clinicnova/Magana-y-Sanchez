// Visita a obra: medidas del hueco, comprobaciones y fotos. Pensada para usarse de pie, con el móvil.
import { el, avisar } from './ui.js';
import { buscar, guardar, anotar } from './datos.js';
import { cabeceraProyecto, noExiste, medidas } from './ficha.js';
import { analizarHueco } from './hueco.js';
import { listar, meter, sacar, reducir } from './fotos.js';

const COMPROBACIONES = [
  ['plomo', 'Paredes a plomo y en escuadra'], ['suelo', 'Suelo nivelado'], ['enchufes', 'Enchufes e interruptores localizados'],
  ['rodapie', 'Rodapié y molduras medidos'], ['instalaciones', 'Tuberías, radiadores y cajas de luz'], ['acceso', 'Acceso para subir el material'],
];
const MOMENTOS = [['antes', 'Antes'], ['durante', 'Durante'], ['despues', 'Después']];
const MAXIMO = 20;
const vista = { proyecto: null, mueble: null, momento: 'antes' };
let urls = [];

const registrar = (p, texto) => { anotar(p, texto); guardar(); };

function toma(p, m) {
  const h = () => m.hueco ?? {};
  const salida = el('div', { class: 'resultado-hueco', 'aria-live': 'polite' });
  const casilla = el('input', { type: 'checkbox' });

  function pintar() {
    const r = analizarHueco(h(), m.mueble);
    casilla.checked = h().empotrado ?? m.mueble.tipo === 'armario';
    if (!r) { salida.replaceChildren(el('p', { class: 'nota' }, 'Apunta al menos un ancho y un alto para ver si el mueble entra.')); return; }
    const veredicto = {
      si: `Entra. Sobran ${r.sobra.ancho} mm de ancho y ${r.sobra.alto} mm de alto.`,
      justo: `Muy justo: ${r.problemas.join(' y ')}.`,
      no: `No entra: ${r.problemas.join(' y ')}.`,
    }[r.encaje];
    const cambia = Object.keys(r.cambios).length > 0;
    const nuevas = { ...m.mueble, ...r.cambios };
    const aplicar = el('button', { type: 'button', onclick: () => dispatchEvent(new CustomEvent('abrir-diseno', { detail: { proyecto: p.id, mueble: m.id, medidas: r.cambios } })) },
      cambia ? `Probar con ${nuevas.ancho} × ${nuevas.alto} × ${nuevas.fondo} mm` : 'El diseño ya está ajustado');
    aplicar.disabled = !cambia;
    salida.replaceChildren(...[
      el('p', { class: 'cifra-hueco' }, el('span', {}, 'Hueco útil'), el('b', {}, `${r.ancho} × ${r.alto}${r.fondo ? ` × ${r.fondo}` : ''} mm`)),
      el('p', { class: 'cifra-hueco' }, el('span', {}, 'Diseño actual'), el('b', {}, medidas(m))),
      el('p', { class: `encaje encaje-${r.encaje}` }, veredicto),
      r.avisos.length > 0 && el('ul', { class: 'avisos' }, ...r.avisos.map((a) => el('li', {}, a))),
      aplicar].filter(Boolean));
  }

  function numero(texto, valor, poner, ejemplo = '') {
    const i = el('input', { type: 'number', inputmode: 'numeric', min: 0, max: 6000, value: valor ?? '', placeholder: ejemplo });
    i.addEventListener('input', () => { m.hueco ??= {}; poner(i.value); guardar(); pintar(); });
    i.addEventListener('change', () => registrar(p, `Medidas de obra: ${m.nombre}`));
    return el('label', {}, texto, i);
  }
  const tres = (clave, nombres) => el('div', { class: 'tres' }, ...nombres.map((n, i) => numero(n, h()[clave]?.[i], (v) => {
    m.hueco[clave] ??= ['', '', ''];
    m.hueco[clave][i] = v;
  })));
  casilla.addEventListener('change', () => { (m.hueco ??= {}).empotrado = casilla.checked; guardar(); pintar(); });

  const caja = el('div', { class: 'toma' },
    el('p', { class: 'nota' }, 'Mide en tres puntos y apunta en milímetros. Para las cuentas manda la menor.'),
    el('p', { class: 'rotulo' }, 'Ancho'), tres('anchos', ['Arriba', 'Centro', 'Abajo']),
    el('p', { class: 'rotulo' }, 'Alto'), tres('altos', ['Izquierda', 'Centro', 'Derecha']),
    el('div', { class: 'tres' }, numero('Fondo', h().fondo, (v) => { m.hueco.fondo = v; }), numero('Holgura', h().holgura, (v) => { m.hueco.holgura = v; }, '10')),
    el('label', { class: 'casilla' }, casilla, 'Va empotrado (ocupa todo el hueco)'),
    salida);
  pintar();
  return caja;
}

function medidasDelHueco(p, repintar) {
  const m = p.muebles.find((x) => x.id === vista.mueble);
  return el('div', { class: 'caja' }, el('h2', {}, 'Medidas del hueco'),
    p.muebles.length > 1 ? el('div', { class: 'chips' }, ...p.muebles.map((x) => el('button', { type: 'button', class: x === m ? 'pastilla activa' : 'pastilla', 'aria-pressed': String(x === m), onclick: () => { vista.mueble = x.id; repintar(); } }, x.nombre))) : null,
    toma(p, m));
}

function comprobaciones(p) {
  const v = () => (p.visita ??= {});
  const cuenta = el('span', { class: 'cuenta' });
  const contar = () => { cuenta.textContent = `${COMPROBACIONES.filter(([id]) => p.visita?.comprobado?.[id]).length} de ${COMPROBACIONES.length}`; };
  contar();
  const fecha = el('input', { type: 'date', value: p.visita?.fecha ?? '' });
  fecha.addEventListener('change', () => { v().fecha = fecha.value; registrar(p, 'Visita: fecha actualizada'); });
  const notas = el('textarea', { rows: 4, maxlength: 1500, placeholder: 'Lo que has visto: pared de pladur, enchufe detrás, puerta que abre hacia el hueco…' }, p.visita?.observaciones ?? '');
  notas.addEventListener('change', () => { v().observaciones = notas.value.trim(); registrar(p, 'Visita: observaciones actualizadas'); avisar('Observaciones guardadas'); });
  return el('div', { class: 'caja' }, el('div', { class: 'titulo-caja' }, el('h2', {}, 'Comprobaciones'), cuenta),
    ...COMPROBACIONES.map(([id, texto]) => {
      const c = el('input', { type: 'checkbox' });
      c.checked = Boolean(p.visita?.comprobado?.[id]);
      c.addEventListener('change', () => { (v().comprobado ??= {})[id] = c.checked; registrar(p, 'Visita: comprobaciones actualizadas'); contar(); });
      return el('label', { class: 'tarea' }, c, el('span', { class: 'sin-tachar' }, texto));
    }),
    el('label', {}, 'Fecha de la visita', fecha), el('label', {}, 'Observaciones', notas));
}

function fotos(p) {
  const galeria = el('div', { class: 'galeria' });
  const cuenta = el('span', { class: 'cuenta' });
  const grande = el('img', { alt: 'Foto ampliada' });
  const visor = el('dialog', { class: 'visor' }, grande, el('button', { type: 'button', onclick: () => visor.close() }, 'Cerrar'));
  const momentos = el('div', { class: 'segmentos tres-opciones' });

  async function pintar() {
    momentos.replaceChildren(...MOMENTOS.map(([id, nombre]) => el('button', { type: 'button', class: vista.momento === id ? 'activo' : '', 'aria-pressed': String(vista.momento === id), onclick: () => { vista.momento = id; pintar(); } }, nombre)));
    let todas;
    try { todas = await listar(p.id); } catch { galeria.replaceChildren(el('p', { class: 'nota' }, 'Este navegador no permite guardar fotos (¿ventana privada?).')); return; }
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    cuenta.textContent = `${todas.length} de ${MAXIMO}`;
    const estas = todas.filter((f) => f.momento === vista.momento).sort((a, b) => a.cuando.localeCompare(b.cuando));
    galeria.replaceChildren(...estas.map((f, i) => {
      const url = URL.createObjectURL(f.blob);
      urls.push(url);
      let seguro = false;
      const quitar = el('button', { type: 'button', class: 'quitar-foto', 'aria-label': `Borrar foto ${i + 1}` }, '×');
      quitar.addEventListener('click', async () => {
        if (!seguro) { seguro = true; quitar.textContent = '¿Borrar?'; setTimeout(() => { seguro = false; quitar.textContent = '×'; }, 4000); return; }
        try { await sacar(f.id); pintar(); } catch (e) { avisar(e.message, true); }
      });
      return el('figure', {}, el('button', { type: 'button', class: 'ver-foto', onclick: () => { grande.src = url; visor.showModal(); } }, el('img', { src: url, alt: `Foto ${i + 1}` })), quitar);
    }));
    if (!estas.length) galeria.replaceChildren(el('p', { class: 'nota' }, 'Todavía no hay fotos aquí.'));
  }

  const entrada = el('input', { type: 'file', accept: 'image/*', multiple: '' });
  entrada.addEventListener('change', async () => {
    const archivos = [...entrada.files];
    const momento = vista.momento;
    entrada.disabled = true;
    try {
      let hay = (await listar(p.id)).length;
      for (const a of archivos) {
        if (hay >= MAXIMO) { avisar(`Máximo ${MAXIMO} fotos por proyecto`, true); break; }
        const cuando = new Date().toISOString();
        await meter({ id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, proyecto: p.id, momento, cuando, blob: await reducir(a) });
        hay++;
      }
      registrar(p, 'Visita: fotos añadidas');
    } catch (e) { avisar(e.message, true); }
    entrada.value = '';
    entrada.disabled = false;
    pintar();
  });
  pintar();
  return el('div', { class: 'caja' }, el('div', { class: 'titulo-caja' }, el('h2', {}, 'Fotos'), cuenta), momentos,
    el('label', { class: 'subir' }, entrada, el('span', {}, el('b', {}, 'Hacer o añadir fotos'), el('small', {}, 'Se guardan solo en este dispositivo'))),
    galeria, visor);
}

export function visita(id, repintar) {
  const p = buscar(id);
  if (!p) return noExiste();
  if (vista.proyecto !== id) Object.assign(vista, { proyecto: id, mueble: null, momento: 'antes' });
  if (!p.muebles.some((m) => m.id === vista.mueble)) vista.mueble = p.muebles[0].id;
  return [
    ...cabeceraProyecto(p, 'visita'),
    el('div', { class: 'visita' }, medidasDelHueco(p, repintar), el('div', { class: 'visita-lado' }, fotos(p), comprobaciones(p))),
  ].filter(Boolean);
}
