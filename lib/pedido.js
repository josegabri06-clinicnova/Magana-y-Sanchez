// Reúne el material de varios muebles para pedirlo junto. Parte de cálculos ya hechos.
import { optimizarCorte } from './corte.js';

const euros = (n) => Math.round(n * 100) / 100;
export const letra = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : '');

export function reunirPedido(calculos) {
  const grupos = new Map();
  const canto = new Map();
  const herrajes = { bisagras: 0, guias: 0, tiradores: 0, soportes: 0, barras: 0 };
  const noCaben = [];
  let material = 0;

  calculos.forEach(({ mueble, despiece, corte, presupuesto, precios }, i) => {
    const ref = letra(i);
    if (!presupuesto) { noCaben.push({ ref, piezas: corte.noCaben }); return; }
    material += presupuesto.lineas.filter((l) => l.concepto !== 'Mano de obra (h)').reduce((s, l) => s + l.importe, 0);
    canto.set(mueble.material, (canto.get(mueble.material) ?? 0) + despiece.cantoMetros);
    for (const k of Object.keys(herrajes)) herrajes[k] += despiece.herrajes[k];

    for (const clase of ['principal', 'trasera']) {
      const piezas = despiece.piezas.filter((p) => p.tablero === clase);
      if (!piezas.length) continue;
      const grosor = clase === 'principal' ? mueble.grosor : mueble.trasera;
      const o = corte.opciones;
      const clave = JSON.stringify([clase, mueble.material, grosor, o]);
      if (!grupos.has(clave)) {
        grupos.set(clave, { clase, material: mueble.material, grosor, opciones: o, precio: clase === 'principal' ? precios.tablero : precios.tableroTrasera, piezas: [], sueltos: [] });
      }
      const g = grupos.get(clave);
      g.piezas.push(...piezas.map((p) => ({ ...p, nombre: `${ref} · ${p.nombre}` })));
      g.sueltos.push(...corte[clase].tableros.map((t) => t.map((p) => ({ ...p, nombre: `${ref} · ${p.nombre}` }))));
    }
  });

  let ahorroEuros = 0;
  const lista = [...grupos.values()].map(({ piezas, sueltos, precio, ...g }) => {
    const unidos = optimizarCorte(piezas, g.opciones).tableros;
    // El optimizador no es perfecto: si junto sale peor, se queda el corte mueble a mueble.
    const plan = unidos.length <= sueltos.length ? unidos : sueltos;
    ahorroEuros += (sueltos.length - plan.length) * precio;
    return { ...g, separados: sueltos.length, juntos: plan.length, plan };
  });

  return {
    grupos: lista, herrajes, noCaben,
    canto: [...canto].map(([nombre, metros]) => ({ material: nombre, metros: Math.ceil(metros * 10 - 1e-6) / 10 })),
    coste: { separados: euros(material), juntos: euros(material - ahorroEuros) },
  };
}
