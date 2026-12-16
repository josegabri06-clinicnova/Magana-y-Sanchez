// Web pública de Magaña y Sánchez: animaciones de scroll y escenas 3D hechas en Blender
// (monograma, listones, armario y muestras de madera). Sin WebGL se ve el logo plano y el resto funciona igual.
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const raiz = document.documentElement;
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (v) => Math.max(0, Math.min(1, v));
  const L = (a, b, t) => a + (b - a) * t;
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const salida = (t) => 1 - Math.pow(1 - t, 3);
  const entrada = (t) => t * t * t;
  const tramo = (v, a, b) => cl((v - a) / (b - a));
  // Avance de una sección "pegajosa": 0 al llegar arriba, 1 al terminar de recorrerla.
  const avance = (el) => { const r = el.getBoundingClientRect(); return cl(-r.top / Math.max(1, r.height - innerHeight)); };
  // Paso de un elemento por la pantalla: 0 asoma por abajo, 0,5 centrado, 1 sale por arriba.
  const paso = (el) => { const r = el.getBoundingClientRect(); return cl((innerHeight - r.top) / (innerHeight + r.height)); };
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  // ---------- Animaciones sin 3D ----------
  const vista = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('dentro'); vista.unobserve(e.target); }
  }), { threshold: 0.15 });
  $$('.rv').forEach((el) => vista.observe(el));

  $('#formulario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget, r = $('#respuesta'), b = f.querySelector('button[type="submit"]');
    r.classList.remove('mal');
    if (!f.nombre.value.trim() || !f.telefono.value.trim()) { r.classList.add('mal'); r.textContent = 'Déjanos tu nombre y un teléfono para llamarte.'; return; }
    if (!f.acepto.checked) { r.classList.add('mal'); r.textContent = 'Marca la casilla para que podamos contactarte.'; return; }
    b.disabled = true; r.textContent = 'Enviando…';
    try {
      const resp = await fetch('/api/contacto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        nombre: f.nombre.value, telefono: f.telefono.value, email: f.email.value, tipo: f.tipo.value, mensaje: f.mensaje.value, empresa: f.empresa.value, acepto: f.acepto.checked }) });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(d.error || 'No se ha podido enviar');
      f.reset(); r.textContent = '¡Recibido! Te llamaremos lo antes posible para ver tu proyecto.';
    } catch (err) {
      r.classList.add('mal'); r.textContent = `${err.message}. También puedes llamarnos al 605 787 912 o al 663 081 922.`;
    } finally { b.disabled = false; }
  });

  // La frase del manifiesto se parte en palabras (las <em> se conservan como una sola pieza)
  const frase = $('#frase');
  const palabras = [];
  [...frase.childNodes].forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) {
      n.textContent.split(/(\s+)/).forEach((trozo) => {
        if (!trozo) return;
        if (/^\s+$/.test(trozo)) { frase.insertBefore(document.createTextNode(trozo), n); return; }
        const s = document.createElement('span'); s.textContent = trozo; frase.insertBefore(s, n); palabras.push(s);
      });
      n.remove();
    } else {
      const s = document.createElement('span'); n.replaceWith(s); s.append(n); palabras.push(s);
    }
  });

  const MATERIALES = [
    { n: 'Roble', d: 'Resistente y de veta marcada. Envejece bien y admite tintes y aceites.', u: 'cocinas, mesas y suelos', f: '#f3e1cc', t: '#1d130b' },
    { n: 'Nogal', d: 'Oscuro, elegante y de veta fina. Da calidez a cualquier estancia.', u: 'muebles de salón, puertas y detalles', f: '#2b1d13', t: '#f6ead9' },
    { n: 'Pino', d: 'Claro, ligero y económico, con nudos que le dan carácter.', u: 'estanterías, dormitorios e interiores de armario', f: '#f7eedd', t: '#1d130b' },
    { n: 'Cerezo', d: 'Tono rojizo y cálido que se oscurece con la luz con los años.', u: 'muebles clásicos y dormitorios', f: '#f0d6c8', t: '#1d130b' },
    { n: 'Lacado', d: 'Superficie lisa y uniforme, en blanco o en el color que elijas.', u: 'armarios empotrados y cocinas modernas', f: '#ecebe7', t: '#1d130b' },
  ];

  const cab = $('#cab'), lema = $('#lema'), pista = $('#pista'), intro = $('#arriba'), rotulo = $('#rotulo');
  const manifiesto = $('#manifiesto'), pila = $$('#pila .carta');
  const proceso = $('#proceso'), pasos = $$('#pasos li'), barra = $('#avance');
  const materiales = $('#materiales'), puntos = $$('#mat-puntos li');
  const trabajos = $('#trabajos'), carril = $('#carril'), taller = $('#taller'), veta = $('#veta-linea');
  const lineas = $$('.cinta .linea'), cinta = $('.cinta'), telones = $$('.telon');
  const final = $('#final'), finalTexto = $('#final-texto');
  pila.forEach((c, i) => c.style.setProperty('--i', i));

  // ---------- Proyectos reales: carril destacado, rejilla con filtros y visor ----------
  const PROY = window.PROYECTOS || { categorias: [], destacados: [], proyectos: [] };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const nombreCat = Object.fromEntries(PROY.categorias.map((c) => [c.id, c.nombre]));
  const porId = Object.fromEntries(PROY.proyectos.map((p) => [p.id, p]));
  const fotoG = (id) => `/web/fotos/g/${id}.jpg`, fotoP = (id) => `/web/fotos/p/${id}.jpg`;
  const nFotos = (p) => `${p.fotos.length} foto${p.fotos.length === 1 ? '' : 's'}`;

  // Fotos de fondo de las cartas de servicios, cargadas cuando se acercan
  const fondos = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.style.backgroundImage = `url(${fotoG(e.target.dataset.foto)})`; fondos.unobserve(e.target);
  }), { rootMargin: '600px 0px' });
  $$('.carta-madera.foto').forEach((el) => fondos.observe(el));

  carril.innerHTML = PROY.destacados.map((id) => porId[id]).filter(Boolean).map((p) => `
    <button type="button" class="obra" data-proy="${esc(p.id)}" aria-label="Ver fotos: ${esc(p.titulo)}">
      <img src="${fotoP(p.portada)}" alt="" loading="lazy" decoding="async">
      <span class="pie-obra"><small>${esc(nombreCat[p.cat])}</small><b>${esc(p.titulo)}</b><span>${nFotos(p)}</span></span>
    </button>`).join('');

  const ANCHAS = new Set(['estudio-roble', 'escalera-volada', 'cocina-crema-nogal', 'vestidor-isla', 'salon-belleza', 'porche', 'lavadero-plancha', 'gimnasio']);
  const rejilla = $('#rejilla-proy'), filtrosProy = $('#filtros-proy');
  const totalFotos = PROY.proyectos.reduce((s, p) => s + p.fotos.length, 0);
  $('#proy-resumen').textContent = `${PROY.proyectos.length} proyectos y ${totalFotos} fotos de trabajos terminados. Toca uno para verlo entero.`;
  rejilla.innerHTML = PROY.proyectos.map((p) => `
    <button type="button" class="proy${ANCHAS.has(p.id) ? ' ancha' : ''}" data-proy="${esc(p.id)}" data-cat="${esc(p.cat)}">
      <img src="${fotoP(p.portada)}" alt="" loading="lazy" decoding="async">
      <span class="info"><small>${esc(nombreCat[p.cat])}</small><b>${esc(p.titulo)}</b><span>${nFotos(p)}</span></span>
    </button>`).join('');
  const cuentas = PROY.proyectos.reduce((m, p) => ({ ...m, [p.cat]: (m[p.cat] || 0) + 1 }), {});
  filtrosProy.innerHTML = [`<button type="button" data-filtro="todos" aria-pressed="true">Todos<span>${PROY.proyectos.length}</span></button>`,
    ...PROY.categorias.filter((c) => cuentas[c.id]).map((c) => `<button type="button" data-filtro="${esc(c.id)}" aria-pressed="false">${esc(c.nombre)}<span>${cuentas[c.id]}</span></button>`)].join('');
  const vistaProy = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('dentro'); vistaProy.unobserve(e.target); }
  }), { threshold: 0.12 });
  const tarjetas = $$('.proy', rejilla);
  tarjetas.forEach((t, i) => { t.style.transitionDelay = `${(i % 4) * 70}ms`; vistaProy.observe(t); });
  // Se enseñan primero unos pocos (variados, una categoría tras otra) y el resto con «Ver más proyectos»
  const movilProy = matchMedia('(max-width:620px)');
  const FILAS = 4, masFilas = () => (movilProy.matches ? 6 : 4);   // filas que se ven al principio y que añade cada clic
  const masProy = $('#mas-proy'), masProyN = $('#mas-proy-n');
  let catActual = 'todos', filas = FILAS;
  {
    const porCat = {}; tarjetas.forEach((t) => (porCat[t.dataset.cat] ||= []).push(t));
    const colas = Object.values(porCat); let n = 0;
    for (let i = 0; colas.some((c) => c[i]); i++) colas.forEach((c) => { if (c[i]) { c[i].dataset.orden = n; c[i].style.setProperty('--orden', n++); } });
  }
  function recortar(animar) {
    const visibles = tarjetas.filter((t) => catActual === 'todos' || t.dataset.cat === catActual)
      .sort((a, b) => a.dataset.orden - b.dataset.orden);
    // Se cuentan casillas (una tarjeta ancha ocupa dos) para llenar las filas pedidas sin dejar huecos al final
    const cols = getComputedStyle(rejilla).gridTemplateColumns.split(' ').length || 1;
    const casillas = (t) => { const c = getComputedStyle(t); return /span 2/.test(c.gridColumnStart + c.gridColumnEnd) ? 2 : 1; };
    // Simula el reparto de la rejilla (grid-auto-flow:dense) y devuelve cuántas filas completas salen, o -1 si queda algún hueco
    const filasLlenas = (lista) => {
      const g = [];
      const cabe = (r, c, w) => { for (let k = 0; k < w; k++) if (c + k >= cols || (g[r] && g[r][c + k])) return false; return true; };
      for (const t of lista) {
        const w = Math.min(casillas(t), cols);
        colocar: for (let r = 0; ; r++) for (let c = 0; c <= cols - w; c++) if (cabe(r, c, w)) { g[r] ||= []; for (let k = 0; k < w; k++) g[r][c + k] = true; break colocar; }
      }
      return g.every((f) => f.filter(Boolean).length === cols) ? g.length : -1;
    };
    let max = visibles.length;
    for (let n = 1; n < visibles.length; n++) if (filasLlenas(visibles.slice(0, n)) >= filas) { max = n; break; }
    let k = 0;
    tarjetas.forEach((t) => {
      const fuera = visibles.indexOf(t) >= max;
      const estaba = t.classList.contains('recortado');
      t.classList.toggle('recortado', fuera);
      if (animar && estaba && !fuera && !reducir) { t.classList.remove('dentro'); t.style.transitionDelay = `${(k++ % 8) * 60}ms`; requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('dentro'))); }
    });
    const quedan = Math.max(0, visibles.length - max);
    masProy.hidden = quedan === 0;
    masProyN.textContent = `${quedan} más`;
  }
  masProy.addEventListener('click', () => { filas += masFilas(); recortar(true); });
  addEventListener('resize', () => recortar(false));
  recortar(false);
  function filtrar(cat) {
    filtrosProy.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtro === cat)));
    catActual = cat; filas = FILAS; recortar(false);
    let k = 0;
    tarjetas.forEach((t) => {
      const ver = cat === 'todos' || t.dataset.cat === cat;
      t.classList.toggle('oculto', !ver);
      if (ver && !reducir) { t.classList.remove('dentro'); t.style.transitionDelay = `${(k++ % 8) * 60}ms`; requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('dentro'))); }
    });
  }
  filtrosProy.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) filtrar(b.dataset.filtro); });
  $$('.ver-cat').forEach((a) => a.addEventListener('click', () => filtrar(a.dataset.cat)));

  // Visor a pantalla completa
  const visor = $('#visor'), vImg = $('#visor-img'), vTiras = $('#visor-tiras');
  let vProy = null, vI = 0;
  function verFoto(i) {
    const fs = vProy.fotos; vI = (i + fs.length) % fs.length;
    const f = fs[vI];
    vImg.classList.add('cambiando');
    const nueva = new Image(); nueva.decoding = 'async'; nueva.src = fotoG(f.id);
    const poner = () => { vImg.src = nueva.src; vImg.width = f.w; vImg.height = f.h; vImg.alt = `${vProy.titulo}, foto ${vI + 1} de ${fs.length}`; vImg.classList.remove('cambiando'); };
    if (nueva.complete) poner(); else { nueva.onload = poner; nueva.onerror = poner; }
    [1, -1].forEach((d) => { if (fs.length > 1) new Image().src = fotoG(fs[(vI + d + fs.length) % fs.length].id); });
    $('#visor-cuenta').textContent = `${vI + 1} / ${fs.length}`;
    $$('button', vTiras).forEach((b, k) => { b.setAttribute('aria-current', String(k === vI)); if (k === vI) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reducir ? 'auto' : 'smooth' }); });
    $('#visor-ant').disabled = $('#visor-sig').disabled = fs.length < 2;
  }
  function abrirProyecto(id, i = 0) {
    vProy = porId[id]; if (!vProy) return;
    $('#visor-cat').textContent = nombreCat[vProy.cat] || '';
    $('#visor-titulo').textContent = vProy.titulo;
    $('#visor-desc').textContent = vProy.desc;
    vTiras.innerHTML = vProy.fotos.map((f, k) => `<button type="button" data-i="${k}" aria-label="Foto ${k + 1}"><img src="${fotoP(f.id)}" alt="" loading="lazy"></button>`).join('');
    vTiras.hidden = vProy.fotos.length < 2;
    raiz.classList.add('visor-abierto');
    if (!visor.open) visor.showModal();
    verFoto(i);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-proy]'); if (b) abrirProyecto(b.dataset.proy); });
  vTiras.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) verFoto(Number(b.dataset.i)); });
  $('#visor-ant').addEventListener('click', () => verFoto(vI - 1));
  $('#visor-sig').addEventListener('click', () => verFoto(vI + 1));
  $('#visor-cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('close', () => raiz.classList.remove('visor-abierto'));
  visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') verFoto(vI + 1); if (e.key === 'ArrowLeft') verFoto(vI - 1); });
  let x0 = null;
  $('#visor-escena').addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  $('#visor-escena').addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 45) verFoto(vI + (e.clientX < x0 ? 1 : -1)); x0 = null; });

  let matActual = -1, cambio;
  function ponerMaterial(i) {
    if (i === matActual) return;
    const primera = matActual < 0; matActual = i;
    const m = MATERIALES[i];
    materiales.style.setProperty('--mat-fondo', m.f); materiales.style.setProperty('--mat-tinta', m.t);
    puntos.forEach((p, k) => p.classList.toggle('activo', k === i));
    const escribir = () => { $('#mat-nombre').textContent = m.n; $('#mat-desc').textContent = m.d; $('#mat-uso').textContent = m.u; materiales.classList.remove('cambiando'); };
    clearTimeout(cambio);
    if (primera || reducir) escribir(); else { materiales.classList.add('cambiando'); cambio = setTimeout(escribir, 220); }
  }

  function scrollGeneral() {
    // Línea de madera que se "corta" al bajar por el taller
    const r = taller.getBoundingClientRect();
    veta.style.setProperty('--avance', cl((innerHeight - r.top) / (r.height + innerHeight * 0.2)).toFixed(3));
    // Manifiesto palabra a palabra
    if (visible(manifiesto)) {
      const m = tramo(avance(manifiesto), 0.05, 0.85) * palabras.length;
      palabras.forEach((s, i) => { s.style.opacity = (0.14 + 0.86 * cl(m - i)).toFixed(2); });
    }
    // Cartas de servicios: la de debajo se encoge cuando la siguiente se le monta encima
    pila.forEach((c, i) => {
      const sig = pila[i + 1];
      if (!sig) return;
      const top = c.getBoundingClientRect().top, ts = sig.getBoundingClientRect().top;
      const k = cl(1 - (ts - top) / Math.max(1, c.offsetHeight));
      c.style.transform = `scale(${(1 - k * 0.06).toFixed(4)})`;
      c.style.filter = `brightness(${(1 - k * 0.18).toFixed(3)})`;
    });
    // Pasos del proceso
    const q = avance(proceso);
    const activo = q < 0.16 ? 0 : q < 0.36 ? 1 : q < 0.7 ? 2 : 3;
    pasos.forEach((li, i) => li.classList.toggle('activo', i === activo));
    barra.style.width = `${(q * 100).toFixed(1)}%`;
    // Materiales
    const mq = avance(materiales);
    ponerMaterial(Math.min(MATERIALES.length - 1, Math.round(mq * (MATERIALES.length - 1))));
    // Cinta de palabras
    if (visible(cinta)) {
      const c = paso(cinta);
      lineas.forEach((l) => { const dir = Number(l.dataset.dir); l.style.transform = `translate3d(${(dir > 0 ? -c * 35 : -35 + c * 35).toFixed(2)}%,0,0)`; });
    }
    // Carril de trabajos
    const t = avance(trabajos);
    const sobra = Math.max(0, carril.scrollWidth - innerWidth);
    carril.style.transform = `translate3d(${(-sobra * t).toFixed(1)}px,0,0)`;
    // Paralaje: cada foto se desliza un poco dentro de su marco
    if (visible(trabajos) && !reducir) $$('.obra img', carril).forEach((img) => {
      const r = img.parentElement.getBoundingClientRect();
      img.style.transform = `translate3d(${(((r.left + r.width / 2) / innerWidth - 0.5) * -9).toFixed(2)}%,0,0)`;
    });
    return { q, mq };
  }

  let gl = true;
  try { const c = document.createElement('canvas'); gl = !!(window.THREE && THREE.GLTFLoader && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { gl = false; }
  if (!gl) {
    raiz.classList.add('nogl');
    cab.classList.add('pegada');
    palabras.forEach((s) => { s.style.opacity = 1; });
    const tick = () => { scrollGeneral(); pista.style.opacity = 1 - cl(scrollY / 200); };
    addEventListener('scroll', tick, { passive: true }); addEventListener('resize', tick); tick();
    return;
  }

  let actual = 0, sucio = true, ultimoQ = -1, ultimoM = -1, ultimoY = scrollY, vel = 0, gx = 0, gy = 0, mx = 0, my = 0;
  const cargador = new THREE.GLTFLoader();
  const cargar = (url) => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
  const luces = (escena, fuerza = 1) => {
    escena.add(new THREE.HemisphereLight(0xfff4e6, 0x6b4f36, 0.62 * fuerza));
    const sol = new THREE.DirectionalLight(0xfff0e2, 0.82 * fuerza); sol.position.set(3, 5, 7); escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xffe2c4, 0.22 * fuerza); relleno.position.set(-5, 1, 3); escena.add(relleno);
    return sol;
  };
  const nuevoRender = (canvas) => {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    return r;
  };
  const anisotropia = (obj, r) => obj.traverse((o) => { if (o.isMesh && o.material && o.material.map) o.material.map.anisotropy = r.capabilities.getMaxAnisotropy(); });

  // ---------- Capa delantera (pantalla completa): monograma y listones ----------
  const rLogo = nuevoRender($('#gl-logo'));
  const eLogo = new THREE.Scene(), cLogo = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cLogo.position.set(0, 0, 14); luces(eLogo);
  const grupoLogo = new THREE.Group(), interior = new THREE.Group(); grupoLogo.add(interior); eLogo.add(grupoLogo);
  const SALIDAS = {   // de dónde llega cada pieza y con qué giro
    M_izq: { p: [-9, 2, -3], r: [0.4, 1.6, 0.9], d: 0 },
    M_der: { p: [9, -2, -3], r: [-0.5, -1.8, -0.7], d: 0.07 },
    M_centro: { p: [0, -8, 1], r: [1.4, 0.3, 0.6], d: 0.14 },
    S_arriba: { p: [-2, 8, 2], r: [-1.2, 2.4, 0.4], d: 0.3 },
    S_abajo: { p: [2.5, -7, 3], r: [1.1, -2.2, -0.5], d: 0.36 },
  };
  const piezasLogo = [];
  let medida = { ancho: 4.4, alto: 3.5 }, logoListo = false;
  let pos = { hs: 1, hy: 0, dx: 0, dy: 0, ds: 0.1, fy: 0 };
  // Listones: a 9 m de la cámara, tapan la pantalla entera cuando pasan
  const grupoListones = new THREE.Group(); grupoListones.position.z = 5; grupoListones.visible = false; eLogo.add(grupoListones);
  const listones = [];
  let tapa = { ancho: 8, alto: 4.8 };

  function encajarLogo() {
    const w = innerWidth, h = innerHeight;
    rLogo.setSize(w, h, false); cLogo.aspect = w / h; cLogo.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(cLogo.fov / 2));
    const ppm = h / (2 * tan * cLogo.position.z); // píxeles por metro en z=0
    const altoPx = Math.min(h * 0.36, w * 0.5 * medida.alto / medida.ancho);
    const centroY = h * 0.4;
    const altoLogo = 38, anchoLogo = altoLogo * medida.ancho / medida.alto, cabAlto = 72, margen = Math.max(16, w * 0.03);
    pos = {
      hs: altoPx / (medida.alto * ppm), hy: (h / 2 - centroY) / ppm,
      dx: (margen + anchoLogo / 2 - w / 2) / ppm, dy: (h / 2 - cabAlto / 2) / ppm, ds: altoLogo / (medida.alto * ppm),
      fy: (h / 2 - h * 0.36) / ppm,
    };
    const dist = cLogo.position.z - grupoListones.position.z;
    tapa = { alto: 2 * tan * dist, ancho: 2 * tan * dist * w / h };
    raiz.style.setProperty('--logo-ancho', `${anchoLogo.toFixed(1)}px`);
    lema.style.setProperty('--lema-top', `${(centroY + altoPx / 2 + 28).toFixed(0)}px`);
    finalTexto.style.setProperty('--final-top', `${(h * 0.36 + altoPx / 2 + 36).toFixed(0)}px`);
    sucio = true;
  }

  function pintarListones() {
    // El telón más cercano al centro de la pantalla decide
    let t = -1, texto = '';
    telones.forEach((el) => { const v = paso(el); if (v > 0 && v < 1 && (t < 0 || Math.abs(v - 0.5) < Math.abs(t - 0.5))) { t = v; texto = el.dataset.texto; } });
    grupoListones.visible = t > 0 && listones.length > 0;
    if (!grupoListones.visible) { rotulo.style.opacity = 0; return false; }
    const n = listones.length, alto = tapa.alto * 1.12 / n;
    listones.forEach((l, i) => {
      const dir = i % 2 ? -1 : 1, ret = (i % 3) * 0.03;
      const u = cl((t - 0.1 - ret) / 0.8);
      // entra de un lado, se queda tapando y sale por el otro
      let x;
      if (u < 0.42) x = dir * (1 - salida(u / 0.42));
      else if (u < 0.58) x = 0;
      else x = -dir * entrada((u - 0.58) / 0.42);
      const ancho = tapa.ancho * 1.25;
      l.n.position.set(x * (ancho * 1.15), tapa.alto / 2 - alto * (i + 0.5) + tapa.alto * 0.06, 0);
      l.n.scale.set(ancho / l.largo, alto / 0.62, 1);
      const giro = reducir ? 0 : Math.sin(Math.PI * cl(u / 0.42)) * (1 - tramo(u, 0.42, 0.58)) + Math.sin(Math.PI * tramo(u, 0.58, 1));
      l.n.rotation.set(giro * 0.5 * dir, 0, giro * 0.06 * dir);
    });
    const cubre = 1 - cl(Math.abs(t - 0.5) / 0.16);
    rotulo.textContent = texto; rotulo.style.opacity = suave(cubre).toFixed(3);
    rotulo.style.transform = `scale(${(0.94 + 0.06 * suave(cubre)).toFixed(3)})`;
    return true;
  }

  // ---------- Escena del armario: del despiece al mueble ----------
  const lienzo = $('#gl-armario');
  const rArm = nuevoRender(lienzo);
  rArm.shadowMap.enabled = true; rArm.shadowMap.type = THREE.PCFSoftShadowMap;
  const eArm = new THREE.Scene(), cArm = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const sol = luces(eArm, 1.05);
  sol.position.set(2.5, 6, 4); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 });
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.16 }));
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; eArm.add(suelo);
  const grupoArm = new THREE.Group(); eArm.add(grupoArm);
  const ORDEN = ['Suelo', 'Zocalo', 'Lateral_izq', 'Lateral_der', 'Trasera', 'Division', 'Techo', 'Balda_1', 'Balda_2', 'Balda_3', 'Balda_4', 'Maletero', 'Barra', 'Cajon_1', 'Cajon_2'];
  const PUERTAS = { Puerta_izq: -1.65, Puerta_der: 1.65 };
  const piezasArm = [];
  let armListo = false;

  function prepararArmario(g) {
    const nodos = [...ORDEN, ...Object.keys(PUERTAS)].map((n) => g.scene.getObjectByName(n)).filter(Boolean);
    const huecos = [];
    nodos.forEach((n) => {
      n.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const caja = new THREE.Box3().setFromObject(n), tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
      const fino = [tam.x, tam.y, tam.z].indexOf(Math.min(tam.x, tam.y, tam.z));
      const qPlano = new THREE.Quaternion();
      let huella;
      if (fino === 0) { qPlano.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2); huella = [tam.y, tam.z, tam.x]; }
      else if (fino === 2) { qPlano.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); huella = [tam.x, tam.y, tam.z]; }
      else huella = [tam.x, tam.z, tam.y];
      huecos.push({ n, qPlano, huella, desfase: centro.clone().sub(n.position), destino: n.position.clone() });
    });
    // Reparto en el suelo, como un despiece: filas ordenadas por tamaño
    const porTam = [...huecos].sort((a, b) => b.huella[0] * b.huella[1] - a.huella[0] * a.huella[1]);
    const maxAncho = 3.9, sep = 0.12; let x = 0, z = 0, filaAlto = 0; const filas = [[]];
    porTam.forEach((h) => {
      if (x + h.huella[0] > maxAncho && x > 0) { z += filaAlto + sep; x = 0; filaAlto = 0; filas.push([]); }
      h.plano = new THREE.Vector3(x + h.huella[0] / 2, h.huella[2] / 2, z + h.huella[1] / 2);
      x += h.huella[0] + sep; filaAlto = Math.max(filaAlto, h.huella[1]); filas[filas.length - 1].push(h);
    });
    const fondoTotal = z + filaAlto;
    filas.forEach((f) => {
      const ancho = f.reduce((s, h) => s + h.huella[0] + sep, -sep);
      f.forEach((h) => { h.plano.x -= ancho / 2; h.plano.z -= fondoTotal / 2 - 0.4; });
    });
    huecos.forEach((h, i) => {
      h.planoNodo = h.plano.clone().sub(h.desfase.clone().applyQuaternion(h.qPlano));
      h.puerta = h.n.name in PUERTAS;
      h.qFinal = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.puerta ? PUERTAS[h.n.name] : 0);
      h.retraso = h.puerta ? 0 : ORDEN.indexOf(h.n.name) / ORDEN.length;
      h.caida = (i % 7) / 7;
      grupoArm.add(h.n); piezasArm.push(h);
    });
    anisotropia(grupoArm, rArm);
    armListo = true;
  }

  const qTmp = new THREE.Quaternion(), qCerrada = new THREE.Quaternion();
  function pintarArmario(q) {
    if (!armListo) return;
    const caer = tramo(q, 0, 0.16), montar = tramo(q, 0.36, 0.7), llegar = tramo(q, 0.7, 0.84), cerrar = tramo(q, 0.84, 0.97);
    piezasArm.forEach((h) => {
      const c = suave(tramo(caer, h.caida * 0.5, h.caida * 0.5 + 0.5));
      const e = h.puerta ? suave(llegar) : suave(tramo(montar, h.retraso * 0.6, h.retraso * 0.6 + 0.4));
      const p = h.planoNodo.clone(); p.y += (1 - c) * 3.5;
      p.lerp(h.destino, e); p.y += Math.sin(Math.PI * e) * 0.5;
      h.n.position.copy(p);
      qTmp.copy(h.qPlano).slerp(h.qFinal, e);
      if (h.puerta) qTmp.slerp(qCerrada, suave(cerrar));
      h.n.quaternion.copy(qTmp);
      h.n.visible = c > 0.01;
    });
    const v = suave(tramo(q, 0.25, 0.75));
    const ang = L(0.12, -0.55, suave(q)), dist = L(6.2, 6.8, v), alto = L(9.2, 1.9, v);
    cArm.position.set(Math.sin(ang) * dist, alto, Math.cos(ang) * dist);
    cArm.lookAt(0, L(0, 1.15, v), L(0.85, 0, v));
    rArm.render(eArm, cArm);
  }

  // ---------- Escena de materiales: carrusel de muestras ----------
  const lienzoM = $('#gl-muestras');
  const rMat = nuevoRender(lienzoM);
  const eMat = new THREE.Scene(), cMat = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  luces(eMat, 1.1);
  const anillo = new THREE.Group(); eMat.add(anillo);
  const NOMBRES_M = ['roble', 'nogal', 'pino', 'cerezo', 'lacado'];
  const muestras = [], RADIO = 2.0, PASO = (Math.PI * 2) / NOMBRES_M.length;
  function prepararMuestras(g) {
    NOMBRES_M.forEach((m, i) => {
      const n = g.scene.getObjectByName(`Muestra_${m}`);
      if (!n) return;
      n.position.set(0, 0, 0);
      const soporte = new THREE.Group(); soporte.add(n); anillo.add(soporte);
      muestras.push({ n, soporte, i });
    });
    anisotropia(anillo, rMat);
  }
  function pintarMuestras(mq, t) {
    if (!muestras.length) return;
    const k = mq * (NOMBRES_M.length - 1);
    muestras.forEach(({ n, soporte, i }) => {
      const a = (i - k) * PASO;
      soporte.position.set(Math.sin(a) * RADIO * 1.15, 0, Math.cos(a) * RADIO - RADIO);
      const cerca = cl(1 - Math.abs(i - k));
      soporte.rotation.y = -a * 0.8;
      const vaiven = reducir ? 0 : Math.sin(t * 0.8 + i) * 0.12 * cerca;
      n.rotation.y = reducir ? 0 : (i - k) * 1.1 + vaiven;
      n.rotation.x = reducir ? 0 : -0.12 * cerca;
      n.position.y = 0.18 * suave(cerca);
      soporte.scale.setScalar(0.72 + 0.5 * suave(cerca));
    });
    rMat.render(eMat, cMat);
  }

  const lienzos = [[lienzo, rArm, cArm], [lienzoM, rMat, cMat]];
  function encajarLienzos() {
    lienzos.forEach(([c, r, cam]) => {
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    });
    cMat.position.set(0, 0.3, cMat.aspect < 1 ? 7.2 : 4.9); cMat.lookAt(0, 0.12, 0);
    sucio = true;
  }
  new ResizeObserver(encajarLienzos).observe(lienzo);
  new ResizeObserver(encajarLienzos).observe(lienzoM);

  // ---------- Bucle ----------
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('resize', () => { encajarLogo(); encajarLienzos(); });

  function fotograma(ms) {
    const t = ms / 1000;
    const { q, mq } = scrollGeneral();
    const objetivo = avance(intro);
    actual = reducir ? objetivo : actual + (objetivo - actual) * 0.1;
    vel += ((scrollY - ultimoY) - vel) * 0.15; ultimoY = scrollY;
    gx += (mx - gx) * 0.06; gy += (my - gy) * 0.06;
    const a = tramo(actual, 0, 0.55), d = suave(tramo(actual, 0.68, 1));
    // Al final de la página el logo sale de la cabecera, vuelve al centro y regresa
    const f = visible(final) ? avance(final) : 0;
    const vuelta = suave(tramo(f, 0.05, 0.4)) * (1 - suave(tramo(f, 0.8, 1)));
    cab.classList.toggle('pegada', d > 0.9);
    pista.style.opacity = (1 - tramo(actual, 0, 0.12)).toFixed(3);
    lema.style.opacity = (tramo(a, 0.85, 1) * (1 - tramo(d, 0, 0.25))).toFixed(3);
    lema.style.transform = `translateY(${((1 - tramo(a, 0.85, 1)) * 16).toFixed(1)}px)`;
    const ft = tramo(f, 0.3, 0.45) * (1 - tramo(f, 0.72, 0.85));
    finalTexto.style.opacity = ft.toFixed(3);
    finalTexto.style.transform = `translateY(${((1 - tramo(f, 0.3, 0.45)) * 20).toFixed(1)}px)`;

    const hayListones = pintarListones();
    const quieto = d >= 1 && vuelta === 0 && Math.abs(objetivo - actual) < 1e-4 && Math.abs(vel) < 0.05;
    if (logoListo && (!quieto || sucio || hayListones)) {
      const abre = Math.sin(Math.PI * vuelta) * (reducir ? 0 : 1);   // las piezas se separan un poco por el camino
      piezasLogo.forEach((pz) => {
        const e = suave(tramo(a, pz.d, pz.d + 0.55)), k = 1 - e;
        const flota = reducir ? 0 : Math.sin(t * 0.9 + pz.fase) * 0.15 * k;
        pz.n.position.set(L(pz.ini.x, pz.fin.x, e) + pz.fuera.x * abre, L(pz.ini.y, pz.fin.y, e) + flota + pz.fuera.y * abre, L(pz.ini.z, pz.fin.z, e) + abre * 0.8);
        pz.n.rotation.set(pz.r[0] * k + abre * 0.2, pz.r[1] * k + flota * 0.5 + abre * pz.r[1] * 0.15, pz.r[2] * k);
      });
      const giro = ((1 - d) * a + vuelta) * (reducir ? 0 : 1);
      const px = L(0, pos.dx, d), py = L(pos.hy, pos.dy, d), ps = L(pos.hs, pos.ds, d);
      grupoLogo.position.set(L(px, 0, vuelta), L(py, pos.fy, vuelta), 0);
      grupoLogo.scale.setScalar(L(ps, pos.hs, vuelta));
      const inercia = reducir ? 0 : Math.max(-0.6, Math.min(0.6, vel * 0.02)) * d * (1 - vuelta);
      grupoLogo.rotation.set(gy * 0.15 * giro, gx * 0.3 * giro + inercia + (reducir ? 0 : Math.sin(t * 0.5) * 0.12 * vuelta), 0);
      rLogo.render(eLogo, cLogo);
    } else if (hayListones) rLogo.render(eLogo, cLogo);
    if (visible(proceso) && (q !== ultimoQ || sucio)) { pintarArmario(q); ultimoQ = q; }
    if (visible(materiales) && (mq !== ultimoM || sucio || !reducir)) { pintarMuestras(mq, t); ultimoM = mq; }
    sucio = false;
    requestAnimationFrame(fotograma);
  }

  actual = avance(intro);
  Promise.allSettled(['/web/monograma.glb', '/web/armario.glb', '/web/listones.glb', '/web/muestras.glb'].map(cargar)).then(([m, arm, lis, mue]) => {
    if (m.status === 'fulfilled') {
      const nodos = Object.keys(SALIDAS).map((n) => m.value.scene.getObjectByName(n)).filter(Boolean);
      const caja = new THREE.Box3(); nodos.forEach((n) => caja.expandByObject(n));
      const tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
      medida = { ancho: tam.x, alto: tam.y };
      interior.position.copy(centro).multiplyScalar(-1);
      nodos.forEach((n, i) => {
        const s = SALIDAS[n.name];
        const fuera = n.position.clone().sub(centro).multiplyScalar(0.35);
        piezasLogo.push({ n, fin: n.position.clone(), ini: new THREE.Vector3(...s.p).add(centro), r: s.r, d: s.d, fase: i * 1.3, fuera });
        interior.add(n);
      });
      anisotropia(interior, rLogo);
      logoListo = true;
    } else {
      raiz.classList.add('nogl');
    }
    if (lis.status === 'fulfilled') {
      for (let i = 0; i < 7; i++) {
        const n = lis.value.scene.getObjectByName(`Liston_${i}`);
        if (!n) continue;
        const largo = new THREE.Box3().setFromObject(n).getSize(new THREE.Vector3()).x;
        grupoListones.add(n); listones.push({ n, largo });
      }
      anisotropia(grupoListones, rLogo);
    }
    if (arm.status === 'fulfilled') prepararArmario(arm.value); else proceso.querySelector('.escena').hidden = true;
    if (mue.status === 'fulfilled') prepararMuestras(mue.value); else materiales.querySelector('.escena').hidden = true;
    encajarLogo(); encajarLienzos();
    requestAnimationFrame(fotograma);
  });
})();
