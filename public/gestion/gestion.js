// Panel simple de Magaña y Sánchez: apuntar ingresos y gastos, ver movimientos, clientes y el resumen del mes.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const euroCorto = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
const eur = (c) => euro.format(c / 100);
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mesDe = (f) => f.slice(0, 7);
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nombreMes = (m, corto = false) => mayus(new Date(`${m}-15T12:00:00`).toLocaleDateString('es-ES', corto ? { month: 'short' } : { month: 'long', year: 'numeric' }));
const moverMes = (m, n) => { const [a, b] = m.split('-').map(Number); const d = new Date(a, b - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const sinTildes = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let datos = { clientes: [], movimientos: [], solicitudes: [], categorias: { ingreso: [], gasto: [] } };
let mes = mesDe(hoyISO()), filtro = 'todos', vista = 'apuntar', filtroSol = 'pendientes';
const cliente = (id) => datos.clientes.find((c) => c.id === id);
const porNombre = (n) => datos.clientes.find((c) => sinTildes(c.nombre) === sinTildes(n.trim()));

async function api(ruta, cuerpo) {
  const r = await fetch(ruta, cuerpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  if (r.status === 401) { location.href = '/admin'; throw new Error('Sesión caducada'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se ha podido guardar');
  return d;
}

let temporizador;
function aviso(texto, deshacer) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(texto)}</span>${deshacer ? '<button type="button">Deshacer</button>' : ''}`;
  t.hidden = false;
  if (deshacer) $('button', t).onclick = () => { t.hidden = true; deshacer(); };
  clearTimeout(temporizador); temporizador = setTimeout(() => { t.hidden = true; }, 6000);
}

// ---------- Formulario de apunte (el mismo para apuntar y para editar) ----------
function pintarFormulario(form, mov = null) {
  const tipo = mov?.tipo || form.dataset.tipo || 'ingreso';
  form.dataset.tipo = tipo;
  const cat = mov?.categoria || datos.categorias[tipo][0];
  const n = form.id;
  form.innerHTML = `
    <div class="tipo" role="radiogroup" aria-label="Tipo de apunte">
      <label><input type="radio" name="tipo" value="ingreso" ${tipo === 'ingreso' ? 'checked' : ''}><i class="ing"></i>Ingreso</label>
      <label><input type="radio" name="tipo" value="gasto" ${tipo === 'gasto' ? 'checked' : ''}><i class="gas"></i>Gasto</label>
    </div>
    <label class="importe">Importe<input name="importe" id="${n}-importe" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${mov ? (mov.importe / 100).toFixed(2).replace('.', ',') : ''}"><span>€</span></label>
    <label>Cliente${tipo === 'gasto' ? ' <small>(si el gasto es de un trabajo)</small>' : ''}<input name="cliente" list="l-clientes" autocomplete="off" placeholder="Escribe o elige un cliente" value="${esc(mov ? cliente(mov.clienteId)?.nombre || '' : '')}"></label>
    <p class="pista" hidden></p>
    <label>Trabajo<input name="trabajo" list="l-trabajos" autocomplete="off" maxlength="120" placeholder="Ej.: Armario del dormitorio" value="${esc(mov?.trabajo || '')}"></label>
    <fieldset class="chips"><legend>Categoría</legend>
      ${datos.categorias[tipo].map((c) => `<label><input type="radio" name="categoria" value="${esc(c)}" ${c === cat ? 'checked' : ''}>${esc(c)}</label>`).join('')}
    </fieldset>
    <label>Fecha<input type="date" name="fecha" value="${mov?.fecha || hoyISO()}" required></label>
    <details class="nota" ${mov?.nota ? 'open' : ''}><summary>Nota</summary><textarea name="nota" maxlength="300" rows="2">${esc(mov?.nota || '')}</textarea></details>
    <p class="error" role="alert"></p>
    ${mov ? '<div class="acciones"><button type="button" class="peligro" data-borrar>Borrar apunte</button><button class="boton">Guardar cambios</button></div>'
          : `<button class="guardar">Guardar ${tipo}</button>`}`;
  if (mov) form.dataset.id = mov.id; else delete form.dataset.id;
  $$('input[name="tipo"]', form).forEach((r) => r.addEventListener('change', () => {
    const conservar = { importe: form.importe.value, cliente: form.cliente.value, trabajo: form.trabajo.value, fecha: form.fecha.value, nota: form.nota.value };
    form.dataset.tipo = r.value;
    pintarFormulario(form, mov ? { ...mov, tipo: r.value, categoria: null } : null);
    Object.entries(conservar).forEach(([k, v]) => { form[k].value = v; });
    if (!mov) form.importe.focus();
  }));
  const pista = $('.pista', form);
  const revisarCliente = () => {
    const v = form.cliente.value.trim();
    pista.hidden = !v || !!porNombre(v);
    pista.textContent = `Se añadirá «${v}» como cliente nuevo.`;
    const c = porNombre(v);
    const trabajos = [...new Set(datos.movimientos.filter((m) => !c || m.clienteId === c.id).map((m) => m.trabajo).filter(Boolean))];
    $('#l-trabajos').innerHTML = trabajos.slice(-40).map((t) => `<option value="${esc(t)}">`).join('');
  };
  form.cliente.addEventListener('input', revisarCliente); form.cliente.addEventListener('focus', revisarCliente);
  form.trabajo.addEventListener('focus', revisarCliente);
  const borrar = $('[data-borrar]', form);
  if (borrar) borrar.onclick = () => borrarApunte(mov);
}

function leerFormulario(form) {
  const nombre = form.cliente.value.trim(), c = nombre && porNombre(nombre);
  return {
    id: form.dataset.id, tipo: form.dataset.tipo, importe: form.importe.value.trim(), fecha: form.fecha.value,
    clienteId: c ? c.id : null, clienteNombre: c ? '' : nombre, trabajo: form.trabajo.value,
    categoria: (form.querySelector('input[name="categoria"]:checked') || {}).value, nota: form.nota.value,
  };
}

async function enviarApunte(e) {
  e.preventDefault();
  const form = e.currentTarget, error = $('.error', form), boton = $('.guardar, .acciones .boton', form);
  const cuerpo = leerFormulario(form);
  error.textContent = '';
  if (!cuerpo.importe) { error.textContent = 'Escribe el importe'; form.importe.focus(); return; }
  if (boton) boton.disabled = true;
  try {
    const r = await api('/api/registro/movimiento', cuerpo);
    datos = r; refrescar();
    if (form.id === 'f-editar') { $('#d-mov').close(); aviso('Cambios guardados'); return; }
    const tipo = cuerpo.tipo;
    pintarFormulario(form);
    aviso(`${tipo === 'ingreso' ? 'Ingreso' : 'Gasto'} de ${eur(r.movimientos.find((m) => m.id === r.id).importe)} guardado`, async () => {
      datos = await api('/api/registro/movimiento/borrar', { id: r.id }); refrescar(); aviso('Apunte deshecho');
    });
    form.importe.focus();
  } catch (err) { error.textContent = err.message; }
  finally { if (boton) boton.disabled = false; }
}

async function borrarApunte(mov) {
  if (!mov) return;
  try {
    datos = await api('/api/registro/movimiento/borrar', { id: mov.id });
    $('#d-mov').close(); refrescar();
    aviso('Apunte borrado', async () => {
      const { id, ...resto } = mov;
      datos = await api('/api/registro/movimiento', { ...resto, importe: mov.importe / 100, clienteId: mov.clienteId });
      refrescar(); aviso('Apunte recuperado');
    });
  } catch (err) { $('#f-editar .error').textContent = err.message; }
}

function abrirApunte(id) {
  const mov = datos.movimientos.find((m) => m.id === id);
  if (!mov) return;
  pintarFormulario($('#f-editar'), mov);
  $('#d-mov').showModal();
}

// ---------- Listas ----------
const filaApunte = (m, conFecha = false) => {
  const c = cliente(m.clienteId);
  const titulo = [c?.nombre, m.trabajo].filter(Boolean).join(' · ') || m.categoria;
  const sub = [conFecha ? new Date(`${m.fecha}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '',
    titulo === m.categoria ? (m.tipo === 'gasto' ? 'Gasto general' : 'Ingreso') : m.categoria, m.nota].filter(Boolean).join(' · ');
  return `<li><button type="button" class="apunte-fila" data-mov="${m.id}"><i class="${m.tipo === 'ingreso' ? 'ing' : 'gas'}-dot" aria-label="${m.tipo}"></i>
    <span><b>${esc(titulo)}</b><small>${esc(sub)}</small></span><span class="num">${m.tipo === 'gasto' ? '−' : '+'}${eur(m.importe)}</span></button></li>`;
};
const ordenar = (lista) => [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || '').localeCompare(a.creado || ''));
const sumar = (lista, tipo) => lista.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.importe, 0);

function pintarUltimos() {
  const u = ordenar(datos.movimientos).slice(0, 8);
  $('#ultimos').innerHTML = u.length ? u.map((m) => filaApunte(m, true)).join('') : '<li class="vacio">Aún no hay apuntes. Empieza por el primero.</li>';
}

function pintarMovimientos() {
  $$('#v-movimientos .mes-nombre').forEach((h) => { h.textContent = nombreMes(mes); });
  const q = sinTildes($('#buscar-mov').value.trim());
  const delMes = datos.movimientos.filter((m) => mesDe(m.fecha) === mes);
  const lista = ordenar(delMes).filter((m) => (filtro === 'todos' || m.tipo === filtro)
    && (!q || sinTildes(`${cliente(m.clienteId)?.nombre || ''} ${m.trabajo} ${m.categoria} ${m.nota}`).includes(q)));
  const ing = sumar(delMes, 'ingreso'), gas = sumar(delMes, 'gasto');
  $('#mov-totales').innerHTML = `<div class="total"><span>Ingresos</span><b class="num">${eur(ing)}</b></div>
    <div class="total"><span>Gastos</span><b class="num">${eur(gas)}</b></div>
    <div class="total"><span>Resultado</span><b class="num ${ing - gas < 0 ? 'neg' : ''}">${eur(ing - gas)}</b></div>`;
  if (!lista.length) { $('#mov-lista').innerHTML = `<p class="vacio">${delMes.length ? 'Nada coincide con la búsqueda.' : 'No hay apuntes este mes.'}</p>`; return; }
  const dias = new Map();
  lista.forEach((m) => { if (!dias.has(m.fecha)) dias.set(m.fecha, []); dias.get(m.fecha).push(m); });
  $('#mov-lista').innerHTML = [...dias].map(([f, ms]) => `<p class="dia">${mayus(new Date(`${f}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <div class="tarjeta"><ul class="lista">${ms.map((m) => filaApunte(m)).join('')}</ul></div>`).join('');
}

function resumenCliente(c) {
  const ms = datos.movimientos.filter((m) => m.clienteId === c.id);
  const trabajos = new Set(ms.map((m) => m.trabajo).filter(Boolean));
  const ultimo = ms.reduce((u, m) => (m.fecha > u ? m.fecha : u), '');
  return { ms, ing: sumar(ms, 'ingreso'), gas: sumar(ms, 'gasto'), trabajos: trabajos.size, ultimo };
}

function pintarClientes() {
  const q = sinTildes($('#buscar-cli').value.trim());
  const lista = datos.clientes.filter((c) => !q || sinTildes(`${c.nombre} ${c.telefono}`).includes(q))
    .map((c) => ({ c, r: resumenCliente(c) })).sort((a, b) => (b.r.ultimo || '').localeCompare(a.r.ultimo || '') || a.c.nombre.localeCompare(b.c.nombre, 'es'));
  $('#cli-lista').innerHTML = lista.length ? lista.map(({ c, r }) => `<li><button type="button" class="cliente-fila" data-cli="${c.id}">
      <span><b>${esc(c.nombre)}</b><small>${esc(c.telefono || 'Sin teléfono')} · ${r.trabajos} trabajo${r.trabajos === 1 ? '' : 's'}</small></span>
      <span class="num">${eur(r.ing)}<small>cobrado</small></span><span class="num">${eur(r.gas)}<small>gastado</small></span>
      <span class="num ${r.ing - r.gas < 0 ? 'neg' : ''}">${eur(r.ing - r.gas)}<small>resultado</small></span></button></li>`).join('')
    : `<li class="vacio">${datos.clientes.length ? 'Ningún cliente coincide.' : 'Aún no hay clientes. Se crean solos al apuntar, o con «Nuevo cliente».'}</li>`;
}

function abrirCliente(id) {
  const c = id ? cliente(id) : null;
  const f = $('#f-cliente');
  f.reset(); f.dataset.id = c?.id || '';
  $('.error', f).textContent = '';
  $('#d-cli-t').textContent = c ? c.nombre : 'Nuevo cliente';
  if (c) { f.nombre.value = c.nombre; f.telefono.value = c.telefono || ''; f.nota.value = c.nota || ''; }
  $('#cli-borrar').hidden = !c;
  const det = $('#cli-detalle');
  if (!c) { det.innerHTML = ''; } else {
    const r = resumenCliente(c);
    const porTrabajo = new Map();
    r.ms.forEach((m) => { const k = m.trabajo || 'Sin trabajo'; const t = porTrabajo.get(k) || { ing: 0, gas: 0 }; t[m.tipo === 'ingreso' ? 'ing' : 'gas'] += m.importe; porTrabajo.set(k, t); });
    det.innerHTML = `<h3>Trabajos</h3>${porTrabajo.size ? `<div class="scroll"><table><thead><tr><th>Trabajo</th><th class="num">Cobrado</th><th class="num">Gastado</th><th class="num">Resultado</th></tr></thead><tbody>
      ${[...porTrabajo].map(([t, v]) => `<tr><td>${esc(t)}</td><td class="num">${eur(v.ing)}</td><td class="num">${eur(v.gas)}</td><td class="num ${v.ing - v.gas < 0 ? 'neg' : ''}">${eur(v.ing - v.gas)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="vacio">Sin apuntes todavía.</p>'}
      <h3>Apuntes</h3><ul class="lista">${ordenar(r.ms).slice(0, 30).map((m) => filaApunte(m, true)).join('')}</ul>
      <p><button type="button" class="boton" id="cli-apuntar">Apuntar para este cliente</button></p>`;
    $('#cli-apuntar').onclick = () => { $('#d-cli').close(); irA('apuntar'); const fa = $('#f-apunte'); fa.cliente.value = c.nombre; fa.importe.focus(); };
  }
  $('#d-cli').showModal();
}

// ---------- Solicitudes de presupuesto ----------
const ESTADO_CORREO = { enviado: 'Aviso enviado al correo', 'sin-configurar': 'Correo aún sin configurar: solo está aquí', error: 'No se pudo enviar el aviso por correo' };
function pintarSolicitudes() {
  const todas = datos.solicitudes || [];
  const pend = todas.filter((s) => !s.atendida).length;
  const lista = filtroSol === 'todas' ? todas : todas.filter((s) => !s.atendida);
  $('#nota-sol').textContent = todas.length ? `${pend} pendiente${pend === 1 ? '' : 's'} de ${todas.length}. Llegan desde el formulario de la web.` : '';
  $('#sol-lista').innerHTML = lista.length ? lista.map((s) => {
    const tel = String(s.telefono).replace(/[^\d+]/g, ''), wa = tel.replace(/^\+/, '').replace(/^(\d{9})$/, '34$1');
    const cuando = new Date(s.fecha).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `<li class="sol${s.atendida ? ' atendida' : ''}">
      <div class="sol-cab"><b>${esc(s.nombre)}</b><span class="sol-tipo">${esc(s.tipo)}</span><span>${esc(cuando)}</span></div>
      ${s.mensaje ? `<p>${esc(s.mensaje)}</p>` : ''}
      <div class="sol-acciones"><a class="principal" href="tel:${esc(tel)}">Llamar ${esc(s.telefono)}</a><a href="https://wa.me/${esc(wa)}">WhatsApp</a>
        ${s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ''}
        <button type="button" data-sol-atender="${s.id}" data-valor="${!s.atendida}">${s.atendida ? 'Marcar pendiente' : 'Marcar atendida'}</button>
        <button type="button" data-sol-cliente="${s.id}">Crear cliente</button></div>
      <span class="sol-correo">${esc(ESTADO_CORREO[s.correo] || '')}</span></li>`;
  }).join('') : `<li class="vacio">${todas.length ? 'No hay solicitudes pendientes.' : 'Todavía no ha llegado ninguna solicitud desde la web.'}</li>`;
}
function pintarGlobo() {
  const n = (datos.solicitudes || []).filter((s) => !s.atendida).length;
  const g = $('#globo'); g.hidden = !n; g.textContent = n > 9 ? '9+' : String(n);
}

// ---------- Resumen ----------
const totalesMes = (m) => { const ms = datos.movimientos.filter((x) => mesDe(x.fecha) === m); const ing = sumar(ms, 'ingreso'), gas = sumar(ms, 'gasto'); return { ms, ing, gas, res: ing - gas }; };
const cambio = (a, b) => (b ? `${a >= b ? '↑' : '↓'} ${Math.abs(Math.round(((a - b) / Math.abs(b)) * 100))} % que en ${nombreMes(moverMes(mes, -1), true).replace('.', '')}` : 'Sin datos del mes anterior');

function pintarResumen() {
  $$('#v-resumen .mes-nombre').forEach((h) => { h.textContent = nombreMes(mes); });
  const t = totalesMes(mes), p = totalesMes(moverMes(mes, -1));
  const ano = mes.slice(0, 4), delAno = datos.movimientos.filter((m) => m.fecha.startsWith(ano));
  const ai = sumar(delAno, 'ingreso'), ag = sumar(delAno, 'gasto');
  $('#res-ano').innerHTML = `Año ${ano}: <b class="num">${eur(ai)}</b> ingresos · <b class="num">${eur(ag)}</b> gastos · <b class="num ${ai - ag < 0 ? 'neg' : ''}">${eur(ai - ag)}</b> resultado`;
  const margen = t.ing ? Math.round((t.res / t.ing) * 100) : null;
  $('#res-kpis').innerHTML = `
    <div class="kpi"><span><i class="ing"></i>Ingresos</span><b>${eur(t.ing)}</b><small>${cambio(t.ing, p.ing)}</small></div>
    <div class="kpi"><span><i class="gas"></i>Gastos</span><b>${eur(t.gas)}</b><small>${cambio(t.gas, p.gas)}</small></div>
    <div class="kpi"><span>Beneficio</span><b class="${t.res < 0 ? 'neg' : ''}">${eur(t.res)}</b><small>${cambio(t.res, p.res)}</small></div>
    <div class="kpi"><span>Margen</span><b>${margen === null ? '—' : `${margen} %`}</b><small>${t.ms.length} apunte${t.ms.length === 1 ? '' : 's'} este mes</small></div>`;
  graficaMeses();
  // Gastos por categoría
  const porCat = new Map();
  t.ms.filter((m) => m.tipo === 'gasto').forEach((m) => porCat.set(m.categoria, (porCat.get(m.categoria) || 0) + m.importe));
  barras('#g-categorias', [...porCat].sort((a, b) => b[1] - a[1]), 'gas', 'No hay gastos este mes.');
  // Ingresos por cliente (6 primeros + otros)
  const porCli = new Map();
  t.ms.filter((m) => m.tipo === 'ingreso').forEach((m) => { const n = cliente(m.clienteId)?.nombre || 'Sin cliente'; porCli.set(n, (porCli.get(n) || 0) + m.importe); });
  let filas = [...porCli].sort((a, b) => b[1] - a[1]);
  if (filas.length > 7) filas = [...filas.slice(0, 6), ['Otros clientes', filas.slice(6).reduce((s, f) => s + f[1], 0)]];
  barras('#g-clientes', filas, 'ing', 'No hay ingresos este mes.');
  // Trabajos del mes
  const porTrabajo = new Map();
  t.ms.forEach((m) => {
    const general = !m.clienteId && !m.trabajo;
    const k = general ? 'general' : `${m.clienteId || ''}|${m.trabajo || ''}`;
    const v = porTrabajo.get(k) || { cli: general ? '—' : cliente(m.clienteId)?.nombre || '—', trabajo: general ? 'Gastos generales del taller' : m.trabajo || 'Sin especificar', ing: 0, gas: 0 };
    v[m.tipo === 'ingreso' ? 'ing' : 'gas'] += m.importe; porTrabajo.set(k, v);
  });
  const tr = [...porTrabajo.entries()].sort(([ka, a], [kb, b]) => (ka === 'general') - (kb === 'general') || b.ing - a.ing || b.gas - a.gas).map(([, v]) => v);
  $('#t-trabajos').innerHTML = tr.length ? `<thead><tr><th>Trabajo</th><th>Cliente</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Resultado</th></tr></thead><tbody>
    ${tr.map((v) => `<tr><td>${esc(v.trabajo)}</td><td>${esc(v.cli)}</td><td class="num">${eur(v.ing)}</td><td class="num">${eur(v.gas)}</td><td class="num ${v.ing - v.gas < 0 ? 'neg' : ''}">${eur(v.ing - v.gas)}</td></tr>`).join('')}</tbody>`
    : '<tbody><tr><td class="vacio">No hay apuntes este mes.</td></tr></tbody>';
}

function barras(sel, filas, color, vacio) {
  const max = Math.max(1, ...filas.map((f) => f[1])), total = filas.reduce((s, f) => s + f[1], 0);
  $(sel).innerHTML = filas.length ? filas.map(([n, v]) => `<div class="barra-fila" title="${esc(n)}: ${eur(v)} (${Math.round((v / total) * 100)} %)"><span>${esc(n)}</span>
    <span class="barra-pista"><i class="${color}" data-ancho="${Math.max(2, (v / max) * 100).toFixed(1)}"></i></span><span class="num">${eur(v)}</span></div>`).join('')
    : `<p class="vacio">${vacio}</p>`;
  $$('[data-ancho]', $(sel)).forEach((i) => { i.style.width = `${i.dataset.ancho}%`; });   // por CSSOM: la CSP no deja estilos en línea
}

function graficaMeses() {
  const fig = $('#g-meses'), svg = $('svg', fig), pop = $('.pop', fig);
  const meses = Array.from({ length: 12 }, (_, i) => moverMes(mes, i - 11));
  const val = meses.map((m) => ({ m, ...totalesMes(m) }));
  $('#t-meses').innerHTML = `<thead><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Resultado</th></tr></thead><tbody>
    ${val.map((v) => `<tr><td>${esc(nombreMes(v.m))}</td><td class="num">${eur(v.ing)}</td><td class="num">${eur(v.gas)}</td><td class="num ${v.res < 0 ? 'neg' : ''}">${eur(v.res)}</td></tr>`).join('')}</tbody>`;
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H) return;
  const izq = W < 520 ? 44 : 64, abajo = 26, arriba = 10, ancho = W - izq - 4, alto = H - abajo - arriba;
  const max = Math.max(1, ...val.map((v) => Math.max(v.ing, v.gas)));
  const paso = Math.pow(10, Math.floor(Math.log10(max / 100 / 4) || 0)) * 100;
  const tope = Math.ceil(max / (paso * 4)) * paso * 4 || 100;
  const y = (c) => arriba + alto - (c / tope) * alto;
  const grupo = ancho / 12, barra = Math.max(3, Math.min(22, (grupo - 10) / 2));
  const rect = (x, v, color) => { const h = Math.max(0, alto - (y(v) - arriba)); if (!h) return ''; const r = Math.min(4, h, barra / 2);
    return `<path d="M${x},${arriba + alto} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + barra - r} Q${x + barra},${y(v)} ${x + barra},${y(v) + r} V${arriba + alto} Z" fill="${color}"/>`; };
  let s = '';
  for (let i = 0; i <= 4; i++) {
    const v = (tope / 4) * i, yy = y(v);
    s += `<line x1="${izq}" x2="${W}" y1="${yy}" y2="${yy}" stroke="#efe1d2" stroke-width="1"/><text x="${izq - 8}" y="${yy + 4}" text-anchor="end">${esc(euroCorto.format(v / 100).replace(/\s?€/, ' €'))}</text>`;
  }
  val.forEach((v, i) => {
    const x0 = izq + grupo * i + (grupo - (barra * 2 + 2)) / 2;
    if (v.m === mes) s += `<rect x="${izq + grupo * i + 1}" y="${arriba}" width="${grupo - 2}" height="${alto}" rx="6" fill="#faeadb"/>`;
    s += rect(x0, v.ing, '#2f6fbd') + rect(x0 + barra + 2, v.gas, '#d9772b');
    const etiqueta = W < 520 && i % 2 ? '' : nombreMes(v.m, true).replace('.', '');
    s += `<text x="${izq + grupo * i + grupo / 2}" y="${H - 6}" text-anchor="middle" ${v.m === mes ? 'class="actual"' : ''}>${esc(etiqueta)}</text>`;
    s += `<rect class="zona" data-i="${i}" x="${izq + grupo * i}" y="${arriba}" width="${grupo}" height="${alto + abajo}" fill="transparent"/>`;
  });
  svg.innerHTML = s;
  const mostrar = (i, ev) => {
    const v = val[i];
    pop.innerHTML = `<b>${esc(nombreMes(v.m))}</b><p><span><i class="ing"></i>Ingresos</span><span class="num">${eur(v.ing)}</span></p>
      <p><span><i class="gas"></i>Gastos</span><span class="num">${eur(v.gas)}</span></p><p><span>Resultado</span><b class="num ${v.res < 0 ? 'neg' : ''}">${eur(v.res)}</b></p>`;
    pop.hidden = false;
    const cx = izq + grupo * i + grupo / 2, px = Math.min(Math.max(0, cx - pop.offsetWidth / 2), W - pop.offsetWidth);
    pop.style.left = `${px}px`; pop.style.top = `${Math.max(0, y(Math.max(v.ing, v.gas)) - pop.offsetHeight - 10)}px`;
  };
  $$('.zona', svg).forEach((z) => {
    z.addEventListener('pointerenter', (ev) => mostrar(+z.dataset.i, ev));
    z.addEventListener('pointerleave', () => { pop.hidden = true; });
    z.addEventListener('click', () => { mes = val[+z.dataset.i].m; pintarResumen(); });
  });
}
new ResizeObserver(() => { if (vista === 'resumen') graficaMeses(); }).observe($('#g-meses'));

// ---------- Navegación ----------
function irA(v) {
  vista = v;
  $$('.vista').forEach((s) => { s.hidden = s.id !== `v-${v}`; });
  $$('.pestanas button').forEach((b) => { if (b.dataset.vista === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (location.hash !== `#${v}`) history.replaceState(null, '', `#${v}`);
  refrescar();
  scrollTo(0, 0);
}
function refrescar() {
  $('#l-clientes').innerHTML = [...datos.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((c) => `<option value="${esc(c.nombre)}">`).join('');
  pintarUltimos(); pintarGlobo();
  if (vista === 'solicitudes') pintarSolicitudes();
  if (vista === 'movimientos') pintarMovimientos();
  if (vista === 'clientes') pintarClientes();
  if (vista === 'resumen') pintarResumen();
}

$$('.pestanas button').forEach((b) => b.addEventListener('click', () => irA(b.dataset.vista)));
$$('.mes-ant').forEach((b) => b.addEventListener('click', () => { mes = moverMes(mes, -1); refrescar(); }));
$$('.mes-sig').forEach((b) => b.addEventListener('click', () => { mes = moverMes(mes, 1); refrescar(); }));
$$('.filtros button').forEach((b) => b.addEventListener('click', () => {
  filtro = b.dataset.filtro; $$('.filtros button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintarMovimientos();
}));
$('#buscar-mov').addEventListener('input', pintarMovimientos);
$$('[data-sol]').forEach((b) => b.addEventListener('click', () => {
  filtroSol = b.dataset.sol; $$('[data-sol]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintarSolicitudes();
}));
$('#sol-lista').addEventListener('click', async (e) => {
  const at = e.target.closest('[data-sol-atender]');
  if (at) { try { datos = await api('/api/registro/solicitud', { id: at.dataset.solAtender, atendida: at.dataset.valor === 'true' }); refrescar(); } catch (err) { aviso(err.message); } return; }
  const cl = e.target.closest('[data-sol-cliente]');
  if (cl) {
    const s = datos.solicitudes.find((x) => x.id === cl.dataset.solCliente);
    if (!s) return;
    if (porNombre(s.nombre)) { abrirCliente(porNombre(s.nombre).id); return; }
    try { datos = await api('/api/registro/cliente', { nombre: s.nombre, telefono: s.telefono, nota: [s.tipo, s.email, s.mensaje].filter(Boolean).join(' · ').slice(0, 300) }); refrescar(); aviso(`Cliente «${s.nombre}» creado`); }
    catch (err) { aviso(err.message); }
  }
});
$('#buscar-cli').addEventListener('input', pintarClientes);
$('#nuevo-cliente').addEventListener('click', () => abrirCliente(null));
document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-mov]'); if (m) { if ($('#d-cli').open) $('#d-cli').close(); abrirApunte(m.dataset.mov); return; }
  const c = e.target.closest('[data-cli]'); if (c) abrirCliente(c.dataset.cli);
  if (!e.target.closest('.menu')) $('.menu').open = false;
});
$('#f-apunte').addEventListener('submit', enviarApunte);
$('#f-editar').addEventListener('submit', enviarApunte);
$('#f-cliente').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  try {
    datos = await api('/api/registro/cliente', { id: f.dataset.id || undefined, nombre: f.nombre.value, telefono: f.telefono.value, nota: f.nota.value });
    $('#d-cli').close(); refrescar(); aviso('Cliente guardado');
  } catch (err) { $('.error', f).textContent = err.message; }
});
$('#cli-borrar').addEventListener('click', async () => {
  const f = $('#f-cliente');
  try { datos = await api('/api/registro/cliente/borrar', { id: f.dataset.id }); $('#d-cli').close(); refrescar(); aviso('Cliente borrado'); }
  catch (err) { $('.error', f).textContent = err.message; }
});
$('#salir').addEventListener('click', async () => {
  try { await fetch('/api/salir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); } finally { location.href = '/'; }
});

(async () => {
  try { datos = await api('/api/registro'); }
  catch (err) { aviso(`No se han podido cargar los datos: ${err.message}`); }
  pintarFormulario($('#f-apunte'));
  irA(['apuntar', 'movimientos', 'clientes', 'solicitudes', 'resumen'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'apuntar');
})();
