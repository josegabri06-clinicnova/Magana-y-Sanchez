// Precios de EJEMPLO: cada taller debe poner los suyos.
export const PRECIOS_EJEMPLO = {
  tablero: 55, tableroTrasera: 22, canto: 1.2, bisagra: 2.5, guia: 14, tirador: 4,
  soporte: 0.15, barra: 12, horas: 12, precioHora: 30, margen: 20, iva: 21,
};

export function validarPrecios(p = {}) {
  const r = {};
  for (const [k, def] of Object.entries(PRECIOS_EJEMPLO)) {
    const n = p[k] === undefined || p[k] === '' ? def : Number(p[k]);
    r[k] = Number.isFinite(n) && n >= 0 && n <= 100000 ? n : def;
  }
  return r;
}

const euros = (n) => Math.round(n * 100) / 100;

export function calcularPresupuesto({ tablerosPrincipal, tablerosTrasera, cantoMetros, herrajes }, p) {
  const lineas = [
    ['Tableros', tablerosPrincipal, p.tablero],
    ['Tableros de trasera y fondos', tablerosTrasera, p.tableroTrasera],
    ['Canto (m)', cantoMetros, p.canto],
    ['Bisagras', herrajes.bisagras, p.bisagra],
    ['Juegos de guías', herrajes.guias, p.guia],
    ['Tiradores', herrajes.tiradores, p.tirador],
    ['Soportes de balda', herrajes.soportes, p.soporte],
    ['Barras de colgar', herrajes.barras, p.barra],
    ['Mano de obra (h)', p.horas, p.precioHora],
  ].filter(([, c]) => c > 0).map(([concepto, cantidad, precio]) => ({ concepto, cantidad, precio, importe: euros(cantidad * precio) }));
  const coste = euros(lineas.reduce((s, l) => s + l.importe, 0));
  const margen = euros(coste * p.margen / 100);
  const base = euros(coste + margen);
  const iva = euros(base * p.iva / 100);
  return { lineas, coste, margen, base, iva, total: euros(base + iva) };
}
