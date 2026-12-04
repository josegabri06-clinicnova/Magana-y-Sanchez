// Optimización de corte tipo guillotina (cada corte atraviesa el retal de lado a lado).
export function optimizarCorte(piezas, opciones) {
  const { largoTablero, anchoTablero, sierra = 4, saneado = 10, veta = false } = opciones;
  const L = largoTablero - 2 * saneado;
  const A = anchoTablero - 2 * saneado;
  const unidades = piezas.flatMap((p) => Array.from({ length: p.cantidad }, () => ({ nombre: p.nombre, l: p.largo, a: p.ancho })));
  const cabe = (u, l, a) => (u.l <= l && u.a <= a) || (!veta && u.a <= l && u.l <= a);
  const grandes = unidades.filter((u) => !cabe(u, L, A));
  const validas = unidades.filter((u) => cabe(u, L, A));

  const ordenes = [
    (x, y) => y.l * y.a - x.l * x.a,
    (x, y) => Math.max(y.l, y.a) - Math.max(x.l, x.a),
    (x, y) => y.a - x.a || y.l - x.l,
    (x, y) => y.l - x.l || y.a - x.a,
  ];
  let mejor = null;
  for (const orden of ordenes) {
    for (const partirLargo of [true, false]) {
      const r = colocar([...validas].sort(orden), L, A, sierra, saneado, veta, partirLargo);
      if (!mejor || r.length < mejor.length) mejor = r;
    }
  }
  const areaPiezas = validas.reduce((s, u) => s + u.l * u.a, 0);
  const areaTableros = mejor.length * largoTablero * anchoTablero;
  return {
    tableros: mejor.map((t) => t.puestas),
    aprovechamiento: areaTableros ? Math.round((areaPiezas / areaTableros) * 100) : 0,
    noCaben: grandes.map((u) => `${u.nombre} (${u.l} × ${u.a})`),
  };
}

function colocar(unidades, L, A, sierra, saneado, veta, partirLargo) {
  const tableros = [];
  for (const u of unidades) {
    let sitio = null;
    for (const t of tableros) {
      sitio = buscar(t, u, veta);
      if (sitio) break;
    }
    if (!sitio) {
      const t = { libres: [{ x: 0, y: 0, l: L, a: A }], puestas: [] };
      tableros.push(t);
      sitio = buscar(t, u, veta);
    }
    const { t, i, l, a, girada } = sitio;
    const r = t.libres.splice(i, 1)[0];
    t.puestas.push({ nombre: u.nombre, x: r.x + saneado, y: r.y + saneado, l, a, girada });
    const restoL = r.l - l - sierra;
    const restoA = r.a - a - sierra;
    const derecha = { x: r.x + l + sierra, y: r.y, l: restoL, a: partirLargo ? r.a : a };
    const abajo = { x: r.x, y: r.y + a + sierra, l: partirLargo ? l : r.l, a: restoA };
    for (const n of [derecha, abajo]) if (n.l > 0 && n.a > 0) t.libres.push(n);
  }
  return tableros;
}

function buscar(t, u, veta) {
  let mejor = null;
  t.libres.forEach((r, i) => {
    const giros = veta ? [false] : [false, true];
    for (const girada of giros) {
      const l = girada ? u.a : u.l;
      const a = girada ? u.l : u.a;
      if (l <= r.l && a <= r.a) {
        const sobra = r.l * r.a - l * a;
        if (!mejor || sobra < mejor.sobra) mejor = { t, i, l, a, girada, sobra };
      }
    }
  });
  return mejor;
}
