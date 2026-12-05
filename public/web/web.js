// Web pública de Magaña y Sánchez: animaciones de scroll y las dos escenas 3D hechas en Blender
// (monograma.glb y armario.glb). Si el navegador no tiene WebGL, se ve el logo plano y el resto funciona igual.
(() => {
  const $ = (s) => document.querySelector(s);
  const raiz = document.documentElement;
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (v) => Math.max(0, Math.min(1, v));
  const L = (a, b, t) => a + (b - a) * t;
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const tramo = (v, a, b) => cl((v - a) / (b - a));
  // Avance de una sección "pegajosa": 0 al entrar arriba, 1 al terminar de recorrerla.
  const avance = (el) => { const r = el.getBoundingClientRect(); return cl(-r.top / Math.max(1, r.height - innerHeight)); };

  // ---------- Animaciones sin 3D ----------
  const vista = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('dentro'); vista.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll('.rv').forEach((el) => vista.observe(el));

  $('#formulario').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#respuesta').textContent = 'Gracias. Esta versión de la web todavía no envía el formulario: llámanos o escríbenos mientras tanto.';
  });

  const cab = $('#cab'), lema = $('#lema'), pista = $('#pista'), intro = $('#arriba');
  const proceso = $('#proceso'), pasos = [...document.querySelectorAll('#pasos li')], barra = $('#avance');
  const trabajos = $('#trabajos'), carril = $('#carril'), taller = $('#taller'), veta = $('#veta-linea');

  function scrollGeneral() {
    // Línea de madera que se "corta" al bajar por el taller
    const r = taller.getBoundingClientRect();
    veta.style.setProperty('--avance', cl((innerHeight - r.top) / (r.height + innerHeight * 0.2)).toFixed(3));
    // Carril de trabajos: el scroll vertical lo mueve en horizontal
    const t = avance(trabajos);
    const sobra = Math.max(0, carril.scrollWidth - innerWidth);
    carril.style.transform = `translate3d(${(-sobra * t).toFixed(1)}px,0,0)`;
    // Pasos del proceso
    const q = avance(proceso);
    const activo = q < 0.16 ? 0 : q < 0.36 ? 1 : q < 0.7 ? 2 : 3;
    pasos.forEach((li, i) => li.classList.toggle('activo', i === activo));
    barra.style.width = `${(q * 100).toFixed(1)}%`;
    return q;
  }

  let gl = true;
  try { const c = document.createElement('canvas'); gl = !!(window.THREE && THREE.GLTFLoader && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { gl = false; }
  if (!gl) {
    raiz.classList.add('nogl');
    cab.classList.add('pegada');
    const tick = () => { scrollGeneral(); pista.style.opacity = 1 - cl(scrollY / 200); };
    addEventListener('scroll', tick, { passive: true }); addEventListener('resize', tick); tick();
    return;
  }

  let actual = 0, sucio = true, ultimoQ = -1, ultimoY = scrollY, vel = 0, gx = 0, gy = 0, mx = 0, my = 0;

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

  // ---------- Escena 1: el monograma se monta y acaba como logo de la cabecera ----------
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
  let pos = { hs: 1, hy: 0, dx: 0, dy: 0, ds: 0.1 };

  function encajarLogo() {
    const w = innerWidth, h = innerHeight;
    rLogo.setSize(w, h, false); cLogo.aspect = w / h; cLogo.updateProjectionMatrix();
    const ppm = h / (2 * Math.tan(THREE.MathUtils.degToRad(cLogo.fov / 2)) * cLogo.position.z); // píxeles por metro en z=0
    const altoPx = Math.min(h * 0.36, w * 0.5 * medida.alto / medida.ancho);
    const centroY = h * 0.4;
    const altoLogo = 38, anchoLogo = altoLogo * medida.ancho / medida.alto, cabAlto = 72, margen = Math.max(16, w * 0.03);
    pos = {
      hs: altoPx / (medida.alto * ppm), hy: (h / 2 - centroY) / ppm,
      dx: (margen + anchoLogo / 2 - w / 2) / ppm, dy: (h / 2 - cabAlto / 2) / ppm, ds: altoLogo / (medida.alto * ppm),
    };
    raiz.style.setProperty('--logo-ancho', `${anchoLogo.toFixed(1)}px`);
    lema.style.setProperty('--lema-top', `${(centroY + altoPx / 2 + 28).toFixed(0)}px`);
    sucio = true;
  }

  // ---------- Escena 2: el armario pasa del despiece al mueble montado ----------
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
      const desfase = centro.clone().sub(n.position);
      huecos.push({ n, qPlano, huella, desfase, destino: n.position.clone() });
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
      // posición del origen del nodo cuando la pieza está tumbada
      h.planoNodo = h.plano.clone().sub(h.desfase.clone().applyQuaternion(h.qPlano));
      const esPuerta = h.n.name in PUERTAS;
      h.qFinal = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), esPuerta ? PUERTAS[h.n.name] : 0);
      h.retraso = esPuerta ? 0 : ORDEN.indexOf(h.n.name) / ORDEN.length;
      h.caida = (i % 7) / 7;
      h.puerta = esPuerta;
      grupoArm.add(h.n); piezasArm.push(h);
    });
    anisotropia(grupoArm, rArm);
    armListo = true;
  }

  function encajarArmario() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    rArm.setSize(w, h, false); cArm.aspect = w / h; cArm.updateProjectionMatrix();
    sucio = true;
  }
  new ResizeObserver(encajarArmario).observe(lienzo);

  const qTmp = new THREE.Quaternion(), qCerrada = new THREE.Quaternion();
  function pintarArmario(q) {
    if (!armListo) return;
    const caer = tramo(q, 0, 0.16), montar = tramo(q, 0.36, 0.7), llegar = tramo(q, 0.7, 0.84), cerrar = tramo(q, 0.84, 0.97);
    piezasArm.forEach((h) => {
      // 1) las piezas caen sobre el suelo, ya cortadas
      const c = suave(tramo(caer, h.caida * 0.5, h.caida * 0.5 + 0.5));
      // 2) se levantan y encajan (las puertas, al final)
      const e = h.puerta ? suave(llegar) : suave(tramo(montar, h.retraso * 0.6, h.retraso * 0.6 + 0.4));
      const p = h.planoNodo.clone(); p.y += (1 - c) * 3.5;
      p.lerp(h.destino, e); p.y += Math.sin(Math.PI * e) * 0.5;
      h.n.position.copy(p);
      qTmp.copy(h.qPlano).slerp(h.qFinal, e);
      if (h.puerta) qTmp.slerp(qCerrada, suave(cerrar));
      h.n.quaternion.copy(qTmp);
      h.n.visible = c > 0.01;
    });
    // La cámara pasa de mirar el despiece desde arriba a ver el armario de tres cuartos
    const vista = suave(tramo(q, 0.25, 0.75));
    const ang = L(0.12, -0.55, suave(q)), dist = L(6.2, 6.8, vista), alto = L(9.2, 1.9, vista);
    cArm.position.set(Math.sin(ang) * dist, alto, Math.cos(ang) * dist);
    cArm.lookAt(0, L(0, 1.15, vista), L(0.85, 0, vista));
    rArm.render(eArm, cArm);
  }

  // ---------- Bucle ----------
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('resize', () => { encajarLogo(); encajarArmario(); });

  function fotograma(ms) {
    const t = ms / 1000;
    const q = scrollGeneral();
    const objetivo = avance(intro);
    actual = reducir ? objetivo : actual + (objetivo - actual) * 0.1;
    vel += ((scrollY - ultimoY) - vel) * 0.15; ultimoY = scrollY;
    gx += (mx - gx) * 0.06; gy += (my - gy) * 0.06;
    const a = tramo(actual, 0, 0.55), d = suave(tramo(actual, 0.68, 1));
    cab.classList.toggle('pegada', d > 0.9);
    pista.style.opacity = (1 - tramo(actual, 0, 0.12)).toFixed(3);
    lema.style.opacity = (tramo(a, 0.85, 1) * (1 - tramo(d, 0, 0.25))).toFixed(3);
    lema.style.transform = `translateY(${((1 - tramo(a, 0.85, 1)) * 16).toFixed(1)}px)`;

    const quieto = d >= 1 && Math.abs(objetivo - actual) < 1e-4 && Math.abs(vel) < 0.05;
    if (logoListo && (!quieto || sucio)) {
      piezasLogo.forEach((pz) => {
        const e = suave(tramo(a, pz.d, pz.d + 0.55)), k = 1 - e;
        const flota = reducir ? 0 : Math.sin(t * 0.9 + pz.fase) * 0.15 * k;
        pz.n.position.set(L(pz.ini.x, pz.fin.x, e), L(pz.ini.y, pz.fin.y, e) + flota, L(pz.ini.z, pz.fin.z, e));
        pz.n.rotation.set(pz.r[0] * k, pz.r[1] * k + flota * 0.5, pz.r[2] * k);
      });
      const giro = (1 - d) * a * (reducir ? 0 : 1);
      grupoLogo.position.set(L(0, pos.dx, d), L(pos.hy, pos.dy, d), 0);
      grupoLogo.scale.setScalar(L(pos.hs, pos.ds, d));
      // Ya en la cabecera, el logo gira un poco con la velocidad del scroll
      const inercia = reducir ? 0 : Math.max(-0.6, Math.min(0.6, vel * 0.02)) * d;
      grupoLogo.rotation.set(gy * 0.15 * giro, gx * 0.3 * giro + inercia, 0);
      rLogo.render(eLogo, cLogo);
    }
    // El armario solo se dibuja cuando su sección está a la vista
    const r = proceso.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight && (q !== ultimoQ || sucio)) { pintarArmario(q); ultimoQ = q; }
    sucio = false;
    requestAnimationFrame(fotograma);
  }

  actual = avance(intro);
  Promise.allSettled([cargar('/web/monograma.glb'), cargar('/web/armario.glb')]).then(([m, arm]) => {
    if (m.status === 'fulfilled') {
      const nodos = Object.keys(SALIDAS).map((n) => m.value.scene.getObjectByName(n)).filter(Boolean);
      const caja = new THREE.Box3(); nodos.forEach((n) => caja.expandByObject(n));
      const tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
      medida = { ancho: tam.x, alto: tam.y };
      interior.position.copy(centro).multiplyScalar(-1);
      nodos.forEach((n, i) => {
        const s = SALIDAS[n.name];
        piezasLogo.push({ n, fin: n.position.clone(), ini: new THREE.Vector3(...s.p).add(centro), r: s.r, d: s.d, fase: i * 1.3 });
        interior.add(n);
      });
      anisotropia(interior, rLogo);
      logoListo = true;
    } else {
      raiz.classList.add('nogl');
    }
    if (arm.status === 'fulfilled') prepararArmario(arm.value);
    else document.querySelector('.escena').hidden = true;
    encajarLogo(); encajarArmario();
    requestAnimationFrame(fotograma);
  });
})();
