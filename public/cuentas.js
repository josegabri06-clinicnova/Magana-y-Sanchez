// Fechas, cobros y agenda. Sin pantalla, para poder probarlo. Las fechas son texto AAAA-MM-DD en hora local.
const dos = (n) => String(n).padStart(2, '0');
export const aIso = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoy = () => aIso(new Date());
export function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return aIso(d);
}

// Semanas completas, de lunes a domingo, que cubren un mes (0 = enero).
export function rejillaMes(anio, mes) {
  const primero = new Date(anio, mes, 1, 12);
  const antes = (primero.getDay() + 6) % 7;
  const celdas = Math.ceil((antes + new Date(anio, mes + 1, 0).getDate()) / 7) * 7;
  const desde = sumarDias(aIso(primero), -antes);
  return Array.from({ length: celdas }, (_, i) => sumarDias(desde, i));
}

// El dinero se suma en céntimos para que no aparezcan restos de decimales.
const centimos = (n) => Math.round(Number(n) * 100) || 0;

export function planEstandar(total, desde, entrega) {
  const t = centimos(total);
  const parte = Math.round(t * 0.4);
  const noAntes = (f) => (f && f > desde ? f : desde);
  return [['Señal al aceptar', parte, desde], ['Antes del montaje', parte, noAntes(entrega && sumarDias(entrega, -7))], ['Resto a la entrega', t - 2 * parte, noAntes(entrega)]]
    .map(([concepto, c, fecha]) => ({ concepto, importe: c / 100, fecha, cobrado: null }));
}

export function resumenCobros(p, ahora) {
  const lista = p.cobros ?? [];
  const suma = (filtro) => lista.filter(filtro).reduce((s, c) => s + centimos(c.importe), 0);
  const total = centimos(p.total);
  const cobrado = suma((c) => c.cobrado);
  return {
    total: total / 100, cobrado: cobrado / 100, pendiente: Math.max(0, total - cobrado) / 100,
    atrasado: suma((c) => !c.cobrado && c.fecha < ahora) / 100,
    descuadre: lista.length ? (total - suma(() => true)) / 100 : 0, // lo que falta (o sobra) en los plazos
  };
}

export const EVENTOS = { visita: 'Visita', cita: 'Cita', montaje: 'Montaje', entrega: 'Entrega', cobro: 'Cobro' };

// Todo lo que tiene fecha, ordenado por día y hora.
export function eventos({ proyectos, clientes = [], citas = [] }, ahora) {
  const lista = [];
  for (const p of proyectos) {
    const base = { proyecto: p.id, titulo: p.nombre, detalle: clientes.find((c) => c.id === p.cliente)?.nombre ?? '' };
    const entregado = p.estado === 'entregado';
    if (p.visita?.fecha) lista.push({ ...base, tipo: 'visita', fecha: p.visita.fecha, ruta: 'visita', hecho: entregado || Boolean(p.tareas?.medidas) });
    if (p.montaje) lista.push({ ...base, tipo: 'montaje', fecha: p.montaje, ruta: 'proyecto', hecho: entregado });
    if (p.entrega) lista.push({ ...base, tipo: 'entrega', fecha: p.entrega, ruta: 'proyecto', hecho: entregado });
    for (const c of p.cobros ?? []) if (!c.cobrado) lista.push({ ...base, tipo: 'cobro', fecha: c.fecha, ruta: 'cobros', detalle: `${base.detalle} · ${c.concepto}`, importe: c.importe, hecho: false });
  }
  for (const c of citas) {
    const p = proyectos.find((x) => x.id === c.proyecto);
    lista.push({ tipo: 'cita', fecha: c.fecha, hora: c.hora, titulo: c.texto, detalle: p?.nombre ?? '', proyecto: p?.id, ruta: p ? 'proyecto' : null, cita: c.id, hecho: c.fecha < ahora });
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '99').localeCompare(b.hora || '99'));
}

export const atrasados = (lista, ahora) => lista.filter((e) => !e.hecho && e.fecha < ahora);
export const proximos = (lista, ahora, dias) => lista.filter((e) => !e.hecho && e.fecha >= ahora && e.fecha <= sumarDias(ahora, dias));
