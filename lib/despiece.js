// Motor de despiece: reglas exactas, sin IA. Todas las medidas en milímetros.
export const TIPOS_MODULO = ['baldas', 'cajones', 'puertas', 'colgar', 'abierto'];
export const TIPOS_MUEBLE = ['armario', 'estanteria', 'mueble_bajo'];

export class ErrorDatos extends Error {}

function numero(v, nombre, min, max, def) {
  if ((v === undefined || v === '' || v === null) && def !== undefined) return def;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new ErrorDatos(`${nombre}: debe estar entre ${min} y ${max}`);
  }
  return n;
}

const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export function validarMueble(m = {}) {
  if (!TIPOS_MUEBLE.includes(m.tipo)) throw new ErrorDatos('Tipo de mueble no válido');
  const r = {
    tipo: m.tipo,
    ancho: Math.round(numero(m.ancho, 'Ancho (mm)', 300, 5000)),
    alto: Math.round(numero(m.alto, 'Alto (mm)', 300, 3000)),
    fondo: Math.round(numero(m.fondo, 'Fondo (mm)', 200, 900)),
    grosor: numero(m.grosor, 'Grosor del tablero (mm)', 12, 40, 19),
    trasera: numero(m.trasera, 'Grosor de la trasera (mm)', 3, 19, 8),
    zocalo: Math.round(numero(m.zocalo, 'Zócalo (mm)', 0, 200, 80)),
    material: texto(m.material, 60) || 'Melamina',
    estilo: texto(m.estilo, 60),
    notas: texto(m.notas, 600),
  };
  if (r.alto - r.zocalo - 2 * r.grosor < 150) throw new ErrorDatos('El alto interior queda demasiado pequeño');
  return r;
}

// Limpia un diseño (venga de una IA o del usuario): solo pasan campos conocidos y acotados.
export function normalizarDiseno(d, mueble) {
  if (!d || !Array.isArray(d.modulos) || d.modulos.length === 0) {
    throw new ErrorDatos('El diseño no tiene módulos');
  }
  const acotar = (v, min, max, def) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : def);
  const maxModulos = Math.max(1, Math.min(8, Math.floor(mueble.ancho / 250)));
  const modulos = d.modulos.slice(0, maxModulos).map((m) => {
    const tipo = TIPOS_MODULO.includes(m?.tipo) ? m.tipo : 'baldas';
    const cantidad = Math.round(acotar(m?.cantidad, tipo === 'cajones' ? 1 : 0, 10, tipo === 'cajones' ? 3 : 2));
    return { tipo, cantidad, peso: acotar(m?.peso, 0.5, 3, 1) };
  });
  return {
    nombre: texto(d.nombre, 80) || 'Propuesta',
    descripcion: texto(d.descripcion, 600),
    acabado: texto(d.acabado, 200),
    consejos: (Array.isArray(d.consejos) ? d.consejos : []).slice(0, 5).map((c) => texto(c, 240)).filter(Boolean),
    modulos,
  };
}

export function repartirAnchos(total, pesos) {
  const suma = pesos.reduce((a, b) => a + b, 0);
  let acumulado = 0;
  let anterior = 0;
  return pesos.map((p) => {
    acumulado += p;
    const hasta = Math.round((total * acumulado) / suma);
    const ancho = hasta - anterior;
    anterior = hasta;
    return ancho;
  });
}

export function calcularDespiece(mueble, diseno) {
  const { ancho, alto, fondo, grosor: t, trasera, zocalo } = mueble;
  const n = diseno.modulos.length;
  const hayFrentes = diseno.modulos.some((m) => m.tipo === 'puertas' || m.tipo === 'cajones');
  const fondoCasco = fondo - trasera - (hayFrentes ? t : 0);
  const altoCuerpo = alto - zocalo;
  const altoInt = altoCuerpo - 2 * t;
  const anchoInt = ancho - 2 * t;
  const util = anchoInt - (n - 1) * t;
  const anchos = repartirAnchos(util, diseno.modulos.map((m) => m.peso));
  if (Math.min(...anchos) < 150) throw new ErrorDatos('Hay módulos de menos de 150 mm: quita módulos o ensancha el mueble');

  const piezas = [];
  const avisos = [];
  const herrajes = { bisagras: 0, guias: 0, tiradores: 0, soportes: 0, barras: 0 };
  let cantoMm = 0;

  // canto: [lados largos canteados, lados cortos canteados]
  function pieza(nombre, largo, anchoP, cantidad = 1, { tablero = 'principal', canto = [0, 0] } = {}) {
    if (cantidad <= 0) return;
    largo = Math.floor(largo);
    anchoP = Math.floor(anchoP);
    if (largo < 20 || anchoP < 20) throw new ErrorDatos(`La pieza "${nombre}" sale demasiado pequeña con estas medidas`);
    cantoMm += (canto[0] * largo + canto[1] * anchoP) * cantidad;
    const grosorP = tablero === 'trasera' ? trasera : t;
    const igual = piezas.find((p) => p.nombre === nombre && p.largo === largo && p.ancho === anchoP && p.tablero === tablero);
    if (igual) igual.cantidad += cantidad;
    else piezas.push({ nombre, largo, ancho: anchoP, grosor: grosorP, cantidad, tablero });
  }

  pieza('Lateral', alto, fondoCasco, 2, { canto: [1, 0] });
  pieza('Techo', anchoInt, fondoCasco, 1, { canto: [1, 0] });
  pieza('Suelo', anchoInt, fondoCasco, 1, { canto: [1, 0] });
  if (zocalo >= 20) pieza('Zócalo', anchoInt, zocalo, 1, { canto: [1, 0] });
  pieza('División vertical', altoInt, fondoCasco, n - 1, { canto: [1, 0] });

  const fondoBalda = fondoCasco - 20;
  const balda = (anchoM, cantidad) => {
    pieza('Balda', anchoM - 2, fondoBalda, cantidad, { canto: [1, 0] });
    herrajes.soportes += 4 * cantidad;
    if (cantidad > 0 && anchoM > (t >= 25 ? 1100 : 850)) {
      avisos.push(`Baldas de ${anchoM} mm con tablero de ${t} mm: pueden flechar. Añade una división o un refuerzo.`);
    }
  };

  const geometria = diseno.modulos.map((m, i) => {
    const w = anchos[i];
    // Frente que cubre cada módulo (frentes superpuestos, 3 mm de holgura).
    const tramo = w + (i === 0 ? t : t / 2) + (i === n - 1 ? t : t / 2);
    const g = { tipo: m.tipo, ancho: w, tramo, cantidad: m.cantidad };

    // La trasera se parte por módulos para que quepa en el tablero y las juntas caigan en las divisiones.
    const paños = Math.ceil(tramo / 1200);
    pieza('Trasera', altoCuerpo, tramo / paños, paños, { tablero: 'trasera' });

    if (m.tipo === 'baldas' || m.tipo === 'abierto') {
      g.cantidad = m.tipo === 'abierto' ? 0 : m.cantidad;
      balda(w, g.cantidad);
    } else if (m.tipo === 'puertas') {
      balda(w, m.cantidad);
      const hojas = tramo > 600 ? 2 : 1;
      const altoP = altoCuerpo - 3;
      const anchoP = tramo / hojas - 3;
      pieza('Puerta', altoP, anchoP, hojas, { canto: [2, 2] });
      const porHoja = altoP <= 1000 ? 2 : altoP <= 1600 ? 3 : altoP <= 2100 ? 4 : 5;
      herrajes.bisagras += porHoja * hojas;
      herrajes.tiradores += hojas;
      g.hojas = hojas;
      if (anchoP > 600) avisos.push(`Puerta de ${Math.floor(anchoP)} mm de ancho: revisa bisagras y peso.`);
    } else if (m.tipo === 'cajones') {
      const altoFrente = Math.min(250, Math.floor(altoCuerpo / m.cantidad));
      if (altoFrente < 100) throw new ErrorDatos('Demasiados cajones para esa altura');
      const largoCaja = Math.min(500, Math.floor((fondoCasco - 10) / 50) * 50);
      const exterior = w - 26; // 13 mm por guía
      pieza('Frente de cajón', tramo - 3, altoFrente - 3, m.cantidad, { canto: [2, 2] });
      pieza('Lateral de cajón', largoCaja, altoFrente - 50, 2 * m.cantidad, { canto: [1, 0] });
      pieza('Testero de cajón', exterior - 2 * t, altoFrente - 50, 2 * m.cantidad, { canto: [1, 0] });
      pieza('Fondo de cajón', exterior, largoCaja, m.cantidad, { tablero: 'trasera' });
      herrajes.guias += m.cantidad;
      herrajes.tiradores += m.cantidad;
      g.altoFrente = altoFrente;
      if (altoCuerpo - altoFrente * m.cantidad > 150) {
        pieza('Tapa sobre cajones', w, fondoCasco, 1, { canto: [1, 0] });
      }
      if (w > 900) avisos.push(`Cajones de ${w} mm de ancho: usa guías reforzadas o divide el módulo.`);
    } else if (m.tipo === 'colgar') {
      herrajes.barras += 1;
      g.cantidad = altoInt > 1300 ? 1 : 0;
      if (g.cantidad) pieza('Balda maletero', w, fondoCasco - 20, 1, { canto: [1, 0] });
      if (fondoCasco < 530) avisos.push('Fondo interior menor de 530 mm: las perchas pueden no caber de frente.');
      if (altoInt < 1000) avisos.push('Altura escasa para colgar ropa.');
    }
    return g;
  });

  if (alto >= 1500) avisos.push('Mueble alto: fíjalo a la pared para evitar vuelcos.');
  avisos.push('Comprueba en obra desplomes y escuadra, y revisa el despiece antes de cortar.');

  return {
    piezas,
    herrajes,
    cantoMetros: Math.ceil(cantoMm / 100) / 10,
    avisos: [...new Set(avisos)],
    geometria: { ancho, alto, grosor: t, zocalo, modulos: geometria },
  };
}
