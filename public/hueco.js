// Cuentas de la toma de medidas. Sin pantalla, para poder probarlas. Todo en milímetros.
export const TOLERANCIA = 10;

export function analizarHueco(hueco = {}, mueble) {
  const validas = (lista) => (lista ?? []).map(Number).filter((n) => n > 0);
  const anchos = validas(hueco.anchos);
  const altos = validas(hueco.altos);
  if (!anchos.length || !altos.length) return null;
  const fondo = Number(hueco.fondo) > 0 ? Number(hueco.fondo) : null;
  const h = Number(hueco.holgura ?? 10);
  const holgura = hueco.holgura === '' || !Number.isFinite(h) ? 10 : Math.min(100, Math.max(0, h));
  const empotrado = hueco.empotrado ?? mueble.tipo === 'armario';
  const ancho = Math.min(...anchos); // en un hueco manda siempre la medida menor
  const alto = Math.min(...altos);
  const variacion = (lista) => Math.max(...lista) - Math.min(...lista);

  const avisos = [];
  if (anchos.length < 3 || altos.length < 3) avisos.push('Faltan tomas: mide el ancho y el alto en tres puntos.');
  if (variacion(anchos) > TOLERANCIA) avisos.push(`El ancho varía ${variacion(anchos)} mm: las paredes no están a plomo. Prevé un listón de ajuste.`);
  if (variacion(altos) > TOLERANCIA) avisos.push(`El alto varía ${variacion(altos)} mm: suelo o techo desnivelados. Prevé zócalo regulable.`);

  const sobra = { ancho: ancho - mueble.ancho, alto: alto - mueble.alto, ...(fondo && { fondo: fondo - mueble.fondo }) };
  const excesos = Object.entries(sobra).filter(([, v]) => v < 0).map(([k, v]) => `${-v} mm de ${k}`);
  const noEntra = excesos.length ? [`se pasa ${excesos.join(' y ')}`] : [];
  const justo = ['ancho', 'alto'].filter((k) => sobra[k] >= 0 && sobra[k] < holgura).map((k) => `solo quedan ${sobra[k]} mm de holgura de ${k}`);

  // Empotrado: ocupa el hueco menos la holgura. Exento: solo se reduce lo que no quepa.
  const ajustar = (k, libre) => (empotrado ? libre - holgura : Math.min(mueble[k], libre - holgura));
  const ideal = { ancho: ajustar('ancho', ancho), alto: ajustar('alto', alto), fondo: fondo && mueble.fondo > fondo ? fondo : mueble.fondo };
  const cambios = Object.fromEntries(Object.entries(ideal).filter(([k, v]) => v !== mueble[k]));

  return {
    ancho, alto, fondo, holgura, empotrado, avisos, sobra, cambios,
    encaje: noEntra.length ? 'no' : justo.length ? 'justo' : 'si',
    problemas: [...noEntra, ...justo],
  };
}
