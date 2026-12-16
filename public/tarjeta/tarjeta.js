// Tarjeta de visita en 3D de Magaña y Sánchez.
// Frente: crema con el monograma 3D de Blender (monograma.glb). Dorso: nogal con nombre, teléfono y un QR
// con la vCard, que la cámara del iPhone convierte en «Añadir a contactos».
(() => {
  const PERSONAS = {
    enrique: { nombre: 'Enrique Sánchez González', corto: 'Enrique', tel: '+34605787912', telVisible: '605 787 912' },
    manuel: { nombre: 'Manuel Muñoz Magaña', corto: 'Manuel', tel: '+34663081922', telVisible: '663 081 922' },
  };
  const CORREO = 'maganaysanchez@gmail.com', WEB = 'myscarpinteros.com';
  const clave = document.body.dataset.persona, P = PERSONAS[clave];
  const $ = (s) => document.querySelector(s);
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (v) => Math.max(0, Math.min(1, v)), L = (a, b, t) => a + (b - a) * t;
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Datos y botones ----------
  $('#nombre').textContent = P.nombre;
  $('#b-llamar').href = `tel:${P.tel}`; $('#b-llamar').textContent = `Llamar · ${P.telVisible}`;
  $('#b-wa').href = `https://wa.me/${P.tel.replace('+', '')}`;
  $('#b-guardar').href = `/tarjeta/${clave}.vcf`;
  $('#b-compartir').addEventListener('click', async () => {
    const url = `${location.origin}/tarjeta/${clave}`;
    try {
      if (navigator.share) await navigator.share({ title: `${P.nombre} · Magaña y Sánchez`, text: 'Mi tarjeta de visita', url });
      else { await navigator.clipboard.writeText(url); $('#b-compartir').textContent = 'Enlace copiado'; }
    } catch { /* el usuario canceló */ }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/tarjeta/sw.js', { scope: '/tarjeta/' }).catch(() => {});
  // Aviso para instalarla en el iPhone (solo en Safari de iOS y si aún no está instalada)
  const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent), instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let visto = false; try { visto = localStorage.getItem('mys-instalar') === '1'; } catch { /* sin almacenamiento */ }
  if (esIOS && !instalada && !visto) setTimeout(() => { $('#instalar').hidden = false; document.body.classList.add('con-aviso'); }, 2500);
  $('#instalar-cerrar').addEventListener('click', () => { $('#instalar').hidden = true; document.body.classList.remove('con-aviso'); try { localStorage.setItem('mys-instalar', '1'); } catch { /* */ } });

  // ---------- Texturas de las dos caras (canvas) ----------
  const TW = 2048, TH = Math.round(2048 / 1.545);
  const titular = '"Avenir Next", Avenir, "Century Gothic", "Segoe UI", system-ui, sans-serif';
  const cargarImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const espaciado = (x, texto, px, y, sep, alinear = 'center') => {
    const anchos = [...texto].map((c) => x.measureText(c).width), total = anchos.reduce((a, b) => a + b, 0) + sep * (texto.length - 1);
    let cx = alinear === 'center' ? px - total / 2 : px;
    [...texto].forEach((c, i) => { x.fillText(c, cx, y); cx += anchos[i] + sep; });
  };
  async function texturas() {
    const [nogal, roble, qr] = await Promise.all([cargarImg('/web/nogal.jpg'), cargarImg('/web/roble.jpg'), cargarImg(`/tarjeta/qr-${clave}.png`)]);
    // Frente
    const f = document.createElement('canvas'); f.width = TW; f.height = TH; let x = f.getContext('2d');
    x.fillStyle = '#faeadb'; x.fillRect(0, 0, TW, TH);
    if (roble) { x.globalAlpha = 0.07; x.drawImage(roble, 0, 0, TW, TH); x.globalAlpha = 1; }
    const g = x.createRadialGradient(TW / 2, TH * 0.4, 50, TW / 2, TH * 0.4, TW * 0.7); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(184,129,80,.12)');
    x.fillStyle = g; x.fillRect(0, 0, TW, TH);
    x.strokeStyle = 'rgba(102,67,32,.25)'; x.lineWidth = 4; x.strokeRect(70, 70, TW - 140, TH - 140);
    x.fillStyle = '#664320'; x.textBaseline = 'alphabetic'; x.font = `600 96px ${titular}`;
    espaciado(x, 'MAGAÑA Y SÁNCHEZ', TW / 2, TH * 0.83, 26);
    x.fillStyle = '#9a6a3c'; x.font = `500 46px ${titular}`;
    espaciado(x, 'CARPINTERÍA A MEDIDA', TW / 2, TH * 0.83 + 86, 18);
    // Dorso
    const d = document.createElement('canvas'); d.width = TW; d.height = TH; x = d.getContext('2d');
    x.fillStyle = '#3a2414'; x.fillRect(0, 0, TW, TH);
    if (nogal) { x.globalAlpha = 0.9; for (let i = 0; i < 2; i++) x.drawImage(nogal, i * TW / 2, 0, TW / 2, TH); x.globalAlpha = 1; }
    x.fillStyle = 'rgba(25,14,6,.55)'; x.fillRect(0, 0, TW, TH);
    const m = 130, qs = TH - 2 * m - 90, qx = TW - m - qs, qy = m;
    x.fillStyle = '#e0a86f'; x.font = `600 40px ${titular}`; x.textBaseline = 'top';
    espaciado(x, 'MAGAÑA Y SÁNCHEZ · CARPINTERÍA', m, m + 6, 10, 'left');
    // El texto se ajusta al hueco que deja el QR
    const hueco = qx - 30 - m - 50;
    const ajustar = (txt, peso, max) => { let t = max; do { x.font = `${peso} ${t}px ${titular}`; t -= 2; } while (x.measureText(txt).width > hueco && t > 30); };
    const [n1, ...resto] = P.nombre.split(' ');
    x.fillStyle = '#fbefe2';
    ajustar(resto.join(' '), 600, 104); const tn = x.font; x.fillText(n1, m, m + 110); x.font = tn; x.fillText(resto.join(' '), m, m + 230);
    ajustar(P.telVisible, 600, 96); x.fillText(P.telVisible, m, TH - m - 330);
    x.fillStyle = '#dcc4a6'; ajustar(CORREO, 500, 54); x.fillText(CORREO, m, TH - m - 200); x.fillText(WEB, m, TH - m - 120);
    // QR sobre una placa blanca
    x.fillStyle = '#fff'; const r = 36, px = qx - 30, py = qy - 30, ps = qs + 60;
    x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + ps, py, px + ps, py + ps, r); x.arcTo(px + ps, py + ps, px, py + ps, r); x.arcTo(px, py + ps, px, py, r); x.arcTo(px, py, px + ps, py, r); x.fill();
    if (qr) { x.imageSmoothingEnabled = false; x.drawImage(qr, qx, qy, qs, qs); }
    x.fillStyle = '#dcc4a6'; x.font = `500 40px ${titular}`; x.textAlign = 'center';
    x.fillText('Escanea y guarda mi contacto', qx + qs / 2, qy + qs + 60);
    return { frente: f, dorso: d, roble };
  }

  // ---------- Escena 3D ----------
  const escena = $('#escena'), lienzo = $('#gl');
  let gl = false;
  try { gl = !!(window.THREE && (lienzo.getContext('webgl2') || lienzo.getContext('webgl'))); } catch { gl = false; }
  if (!gl) {   // sin 3D: se muestra el dorso plano con el QR
    texturas().then(({ dorso }) => { lienzo.hidden = true; const img = $('#plana'); img.src = dorso.toDataURL('image/jpeg', 0.9); img.hidden = false; $('#pista').hidden = true; });
    $('#b-girar').hidden = true;
    return;
  }
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5));
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  sc.add(new THREE.HemisphereLight(0xfff4e6, 0x3a2414, 0.75));
  const sol = new THREE.DirectionalLight(0xfff0e0, 0.85); sol.position.set(2.5, 3, 6); sc.add(sol);
  const contra = new THREE.DirectionalLight(0xffcf9a, 0.35); contra.position.set(-4, -1, -3); sc.add(contra);

  const W = 3.4, H = 2.2, D = 0.045, R = 0.13;
  const forma = new THREE.Shape();
  forma.moveTo(-W / 2 + R, -H / 2); forma.lineTo(W / 2 - R, -H / 2); forma.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + R);
  forma.lineTo(W / 2, H / 2 - R); forma.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2); forma.lineTo(-W / 2 + R, H / 2);
  forma.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R); forma.lineTo(-W / 2, -H / 2 + R); forma.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + R, -H / 2);
  const cara = new THREE.ShapeGeometry(forma, 12);
  const uv = cara.attributes.uv, pos = cara.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + H / 2) / H);
  const canto = new THREE.ExtrudeGeometry(forma, { depth: D, bevelEnabled: false, curveSegments: 12 });
  canto.translate(0, 0, -D / 2);

  const tarjeta = new THREE.Group(), giro = new THREE.Group(); giro.add(tarjeta); sc.add(giro);
  const sombraC = document.createElement('canvas'); sombraC.width = sombraC.height = 128;
  const sx = sombraC.getContext('2d'), sg = sx.createRadialGradient(64, 64, 4, 64, 64, 64); sg.addColorStop(0, 'rgba(0,0,0,.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sombraC), transparent: true, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = -H / 2 - 0.55; sc.add(sombra);

  const aniso = r.capabilities.getMaxAnisotropy();
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso; return t; };
  let lista = false;
  texturas().then(({ frente, dorso, roble }) => {
    const mf = new THREE.MeshStandardMaterial({ map: tex(frente), roughness: 0.55 });
    const md = new THREE.MeshStandardMaterial({ map: tex(dorso), roughness: 0.6 });
    const mc = new THREE.MeshStandardMaterial({ color: 0xc89a6a, roughness: 0.7 });
    if (roble) { const t = new THREE.Texture(roble); t.needsUpdate = true; t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.4, 0.4); mc.map = t; mc.color.set(0xffffff); }
    const a = new THREE.Mesh(cara, mf); a.position.z = D / 2 + 0.0008;
    const b = new THREE.Mesh(cara, md); b.rotation.y = Math.PI; b.position.z = -D / 2 - 0.0008;
    const c = new THREE.Mesh(canto, [new THREE.MeshBasicMaterial({ visible: false }), mc]);
    tarjeta.add(a, b, c);
    lista = true; t0 = performance.now();
  });
  // El monograma 3D de Blender, en relieve sobre el frente
  new THREE.GLTFLoader().load('/web/monograma.glb', (g) => {
    const m = new THREE.Group();
    ['M_izq', 'M_der', 'M_centro', 'S_arriba', 'S_abajo'].forEach((n) => { const o = g.scene.getObjectByName(n); if (o) m.add(o); });
    const caja = new THREE.Box3().setFromObject(m), tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
    const s = (H * 0.42) / tam.y;
    m.children.forEach((o) => o.position.sub(centro));
    m.scale.setScalar(s);
    m.position.set(0, H * 0.13, D / 2 + (tam.z * s) / 2);
    m.traverse((o) => { if (o.isMesh && o.material.map) o.material.map.anisotropy = aniso; });
    tarjeta.add(m);
  });

  // ---------- Interacción: arrastrar para girar, tocar para dar la vuelta ----------
  let lado = 0, giroY = 0, giroX = 0, arrastre = null, movido = false, t0 = performance.now();
  const darVuelta = () => { lado = lado ? 0 : 1; $('#b-girar').textContent = lado ? 'Ver frente' : 'Ver QR'; $('#pista').style.opacity = 0; };
  $('#b-girar').addEventListener('click', darVuelta);
  escena.addEventListener('pointerdown', (e) => { arrastre = { x: e.clientX, y: e.clientY, gy: giroY, gx: giroX }; movido = false; escena.setPointerCapture(e.pointerId); });
  escena.addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) movido = true;
    giroY = arrastre.gy + dx * 0.012; giroX = Math.max(-0.6, Math.min(0.6, arrastre.gx + dy * 0.008));
  });
  const soltar = () => {
    if (!arrastre) return;
    if (!movido) darVuelta();
    else { const total = lado * Math.PI + giroY, cara = Math.round(total / Math.PI); lado = ((cara % 2) + 2) % 2; giroY = total - cara * Math.PI; $('#b-girar').textContent = lado ? 'Ver frente' : 'Ver QR'; $('#pista').style.opacity = 0; }
    arrastre = null;
  };
  escena.addEventListener('pointerup', soltar); escena.addEventListener('pointercancel', soltar);
  addEventListener('keydown', (e) => { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); darVuelta(); } });

  function encajar() {
    const w = escena.clientWidth, h = escena.clientHeight;
    r.setSize(w, h, false); cam.aspect = w / h;
    const ajusteAncho = (W * 1.18) / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * cam.aspect), ajusteAlto = (H * 1.5) / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    cam.position.set(0, 0.15, Math.max(ajusteAncho, ajusteAlto)); cam.lookAt(0, -0.05, 0); cam.updateProjectionMatrix();
  }
  new ResizeObserver(encajar).observe(escena);

  let anguloY = -2.6, anguloX = 0.4;
  function fotograma(ms) {
    const t = ms / 1000;
    const entrada = reducir ? 1 : suave(cl((ms - t0) / 1600));
    if (!arrastre) { giroY *= 0.9; giroX *= 0.9; }
    const vaiven = reducir || arrastre ? 0 : 1;
    const objetivoY = lado * Math.PI + giroY + Math.sin(t * 0.7) * 0.22 * vaiven;
    const objetivoX = giroX + Math.sin(t * 0.5) * 0.07 * vaiven - 0.06;
    anguloY = L(anguloY, objetivoY, reducir ? 1 : 0.09); anguloX = L(anguloX, objetivoX, reducir ? 1 : 0.09);
    giro.rotation.set(anguloX, anguloY * entrada + (1 - entrada) * -2.6, 0);
    giro.position.y = (1 - entrada) * -1.2 + Math.sin(t * 1.1) * 0.04 * vaiven;
    giro.scale.setScalar(0.6 + 0.4 * entrada);
    sombra.material.opacity = 0.35 + 0.25 * Math.cos(anguloX);
    if (lista) r.render(sc, cam);
    requestAnimationFrame(fotograma);
  }
  requestAnimationFrame(fotograma);
})();
