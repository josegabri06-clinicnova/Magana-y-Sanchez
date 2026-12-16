// Genera las páginas de servicio, preguntas frecuentes, zona de trabajo, sitemap.xml, robots.txt,
// llms.txt, site.webmanifest y el bloque JSON-LD de la portada a partir de seo/datos.mjs.
// Uso:  node seo/generar.mjs   (después, revisa el resultado y publica)
import { writeFile, readFile } from 'node:fs/promises';
import { NEGOCIO as N, SERVICIOS, FAQ, PEDANIAS, MUNICIPIOS, ALICANTE, MADERAS_TEXTO } from './datos.mjs';

const PUB = new URL('../public/', import.meta.url);
const HOY = new Date().toISOString().slice(0, 10);
const ID = `${N.url}/#negocio`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

// ---------- Datos estructurados (schema.org) ----------
const direccion = { '@type': 'PostalAddress', streetAddress: N.calle, postalCode: N.cp, addressLocality: N.localidad, addressRegion: 'Región de Murcia', addressCountry: 'ES' };
export const negocioLD = {
  '@type': ['HomeAndConstructionBusiness', 'LocalBusiness'],
  '@id': ID,
  name: N.nombre,
  alternateName: [N.marca, 'Magaña y Sánchez Carpinteros', 'M&S Madera a medida'],
  description: 'Carpintería de madera a medida en Murcia y Alicante: cocinas, armarios empotrados y vestidores, puertas, escaleras y porches, muebles de baño y lavadero, y mobiliario para negocios. Diseño, fabricación en taller propio y montaje en toda la Región de Murcia y la provincia de Alicante.',
  url: `${N.url}/`,
  logo: `${N.url}/icon-512.png`,
  image: [`${N.url}/og.jpg`],
  telephone: N.telefono,
  email: N.correo,
  address: direccion,
  geo: { '@type': 'GeoCoordinates', latitude: N.lat, longitude: N.lng },
  hasMap: N.mapa,
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '16:00' }],
  foundingDate: N.desde,
  areaServed: [{ '@type': 'AdministrativeArea', name: 'Región de Murcia' }, { '@type': 'AdministrativeArea', name: 'Provincia de Alicante' }, ...MUNICIPIOS.slice(0, 12).map((m) => ({ '@type': 'City', name: m })), ...ALICANTE.slice(0, 6).map((m) => ({ '@type': 'City', name: m }))],
  sameAs: [N.instagram, N.mapa],
  knowsAbout: ['Carpintería de madera', 'Cocinas a medida', 'Armarios empotrados', 'Vestidores', 'Puertas de madera', 'Muebles a medida', 'Escaleras de madera', 'Porches de madera', 'Lavaderos a medida', 'Ebanistería'],
  currenciesAccepted: 'EUR',
  founder: N.socios.map(([name, telephone]) => ({ '@type': 'Person', name, telephone, jobTitle: 'Carpintero' })),
  contactPoint: { '@type': 'ContactPoint', telephone: N.telefono, contactType: 'customer service', areaServed: 'ES', availableLanguage: 'es' },
  hasOfferCatalog: {
    '@type': 'OfferCatalog', name: 'Servicios de carpintería a medida',
    itemListElement: SERVICIOS.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.h1, url: `${N.url}/${s.slug}` } })),
  },
};
const webLD = { '@type': 'WebSite', '@id': `${N.url}/#web`, url: `${N.url}/`, name: N.marca, inLanguage: 'es-ES', publisher: { '@id': ID } };
const migas = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const faqLD = (lista) => ({ '@type': 'FAQPage', mainEntity: lista.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// ---------- Plantilla común ----------
const ENLACES_LEGALES = '<a href="/aviso-legal">Aviso legal</a> · <a href="/politica-de-privacidad">Privacidad</a> · <a href="/politica-de-cookies">Cookies</a>';
const cabecera = `<header class="cab"><a class="marca" href="/"><img src="/monograma-limpio.png" alt="" width="46" height="38"><b>${esc(N.marca)}</b></a>
  <nav class="menu" aria-label="Secciones"><a href="/#servicios">Servicios</a>
  <a href="/zona-de-trabajo">Zona</a>
  <a href="/preguntas-frecuentes">Preguntas</a>
  <a href="/#contacto">Contacto</a></nav>
  <a class="boton llamar" href="tel:${N.telefono}">Llamar ${N.telefonoVisible}</a></header>`;
const pie = `<footer class="pie"><div class="ancho pie-rejilla">
  <div><p class="pie-marca"><b>${esc(N.nombre)}</b></p>
    <address>${esc(N.direccionVisible)}<br><a href="tel:${N.telefono}">${N.telefonoVisible}</a> · <a href="mailto:${N.correo}">${N.correo}</a><br>${esc(N.horarioVisible)}</address>
    <p><a href="${N.mapa}" rel="noopener">Ver en Google Maps</a> · <a href="${N.instagram}" rel="noopener">Instagram ${N.instagramUsuario}</a></p></div>
  <nav aria-label="Servicios"><b>Servicios</b>${SERVICIOS.map((s) => `<a href="/${s.slug}">${esc(s.corto)}</a>`).join('\n')}</nav>
  <nav aria-label="Información"><b>Información</b><a href="/">Inicio</a>
  <a href="/zona-de-trabajo">Zona de trabajo</a>
  <a href="/preguntas-frecuentes">Preguntas frecuentes</a>
  <a href="/#contacto">Pedir presupuesto</a></nav>
</div><p class="ancho pie-legal">© ${new Date().getFullYear()} ${esc(N.marca)} · Carpintería a medida en Murcia y Alicante desde ${N.desde} · ${ENLACES_LEGALES}</p></footer>`;
const llamada = (texto = '¿Hablamos de tu proyecto?') => `<section class="llamada"><div class="ancho"><h2>${texto}</h2>
  <p>Vamos a medir y te damos un presupuesto cerrado, sin compromiso. ${esc(N.horarioVisible)}.</p>
  <div class="ctas"><a class="boton" href="tel:${N.telefono}">Llamar al ${N.telefonoVisible}</a>
  <a class="boton claro" href="${N.whatsapp}?text=${encodeURIComponent('Hola, quería pedir presupuesto para un trabajo de carpintería.')}" rel="noopener">Escribir por WhatsApp</a></div></div></section>`;

function pagina({ ruta, titulo, descripcion, cuerpo, grafo, imagen = 'og.jpg', robots = 'index, follow, max-image-preview:large, max-snippet:-1' }) {
  const url = `${N.url}/${ruta}`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#faeadb">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="${esc(N.marca)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${N.url}/${imagen}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="geo.region" content="ES-MU"><meta name="geo.placename" content="Murcia"><meta name="geo.position" content="${N.lat};${N.lng}"><meta name="ICBM" content="${N.lat}, ${N.lng}">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/icon-48.png" type="image/png" sizes="48x48"><link rel="icon" href="/icon-96.png" type="image/png" sizes="96x96"><link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/web/paginas.css">
${ld({ '@context': 'https://schema.org', '@graph': [webLD, { ...negocioLD }, ...grafo] })}
</head>
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
${cabecera}
<main id="contenido">
${cuerpo}
</main>
${pie}
</body>
</html>
`;
}

const migasHTML = (items) => `<nav class="migas ancho" aria-label="Ruta"><ol>${items.map(([n, u], i) => (i < items.length - 1 ? `<li><a href="${u.replace(N.url, '') || '/'}">${esc(n)}</a></li>` : `<li aria-current="page">${esc(n)}</li>`)).join('')}</ol></nav>`;
const preguntasHTML = (lista) => `<div class="faq">${lista.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const valoracion = `<p class="sello"><a href="${N.mapa}" rel="noopener"><b>★ ${N.valoracion}</b> en Google · ${N.numResenas} reseñas</a></p>`;

// ---------- Páginas de servicio ----------
const paginas = [];
for (const s of SERVICIOS) {
  const url = `${N.url}/${s.slug}`;
  const items = [['Inicio', `${N.url}/`], [s.corto, url]];
  const otros = SERVICIOS.filter((o) => o !== s);
  const cuerpo = `${migasHTML(items)}
<section class="portada-servicio madera-${s.madera.replace(' ', '-')}"><div class="ancho">
  <p class="etiqueta">Carpintería en Murcia y Alicante</p>
  <h1>${esc(s.h1)}</h1>
  <p class="entrada">${esc(s.entrada)}</p>
  <div class="ctas"><a class="boton" href="tel:${N.telefono}">Pedir presupuesto · ${N.telefonoVisible}</a>
  <a class="boton claro" href="${N.whatsapp}?text=${encodeURIComponent(`Hola, quería presupuesto de ${s.corto.toLowerCase()}.`)}" rel="noopener">WhatsApp</a></div>
  ${valoracion}
</div></section>
<section class="texto ancho">
  ${s.parrafos.map((p) => `<p>${esc(p)}</p>`).join('\n  ')}
  <h2>Qué incluye</h2>
  <ul class="incluye">${s.incluye.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  <h2>Cómo trabajamos</h2>
  <ol class="pasos">
    <li><b>Medimos</b> Vamos a tu casa o local en la Región de Murcia o en la provincia de Alicante, medimos en varios puntos y escuchamos qué necesitas.</li>
    <li><b>Diseñamos y presupuestamos</b> Dibujamos la propuesta contigo y te damos un presupuesto cerrado, sin compromiso.</li>
    <li><b>Fabricamos en nuestro taller</b> Cortamos, canteamos y montamos cada pieza en nuestro taller de ${N.pedania} (Murcia).</li>
    <li><b>Montamos y ajustamos</b> Lo instalamos, ajustamos puertas y cajones y dejamos todo limpio.</li>
  </ol>
  <h2>Maderas y acabados</h2>
  <ul class="maderas">${MADERAS_TEXTO.map(([n, d]) => `<li><b>${n}</b>: ${d}.</li>`).join('')}</ul>
  <h2>Preguntas sobre ${esc(s.corto.toLowerCase())}</h2>
  ${preguntasHTML(s.preguntas)}
  <h2>Dónde trabajamos</h2>
  <p>Nuestro taller está en ${N.pedania}, en la huerta de Murcia (${esc(N.direccionVisible)}). Hacemos ${esc(s.corto.toLowerCase())} en Murcia capital y pedanías, Molina de Segura, Alcantarilla, Santomera, Cartagena, Lorca, el Mar Menor y el resto de la Región de Murcia, y también en la provincia de Alicante: Orihuela, Torrevieja, Elche, Alicante capital y el resto de la Vega Baja. <a href="/zona-de-trabajo">Ver toda la zona de trabajo</a>.</p>
</section>
<section class="otros ancho"><h2>Otros trabajos de carpintería</h2><ul>${otros.map((o) => `<li><a href="/${o.slug}">${esc(o.h1)}</a></li>`).join('')}</ul></section>
${llamada()}`;
  paginas.push([`${s.slug}.html`, pagina({
    ruta: s.slug, titulo: s.titulo, descripcion: s.descripcion, cuerpo,
    grafo: [
      { '@type': 'Service', '@id': `${url}#servicio`, name: s.h1, serviceType: s.corto, description: s.descripcion, url, provider: { '@id': ID }, areaServed: [{ '@type': 'AdministrativeArea', name: 'Región de Murcia' }, { '@type': 'AdministrativeArea', name: 'Provincia de Alicante' }] },
      { '@type': 'WebPage', '@id': url, url, name: s.titulo, isPartOf: { '@id': `${N.url}/#web` }, about: { '@id': `${url}#servicio` }, inLanguage: 'es-ES', dateModified: HOY },
      migas(items), faqLD(s.preguntas),
    ],
  })]);
}

// ---------- Preguntas frecuentes ----------
{
  const url = `${N.url}/preguntas-frecuentes`;
  const items = [['Inicio', `${N.url}/`], ['Preguntas frecuentes', url]];
  paginas.push(['preguntas-frecuentes.html', pagina({
    ruta: 'preguntas-frecuentes',
    titulo: 'Preguntas frecuentes · Carpintería en Murcia y Alicante | Magaña y Sánchez',
    descripcion: 'Precios, plazos, zonas, maderas y montaje: resolvemos las dudas más habituales sobre muebles, cocinas, armarios y puertas a medida en la Región de Murcia y la provincia de Alicante.',
    cuerpo: `${migasHTML(items)}
<section class="portada-servicio madera-roble"><div class="ancho"><p class="etiqueta">Carpintería en Murcia y Alicante</p><h1>Preguntas frecuentes</h1>
<p class="entrada">Lo que más nos preguntan antes de encargar una cocina, un armario, una puerta o un mueble a medida.</p>${valoracion}</div></section>
<section class="texto ancho">${preguntasHTML(FAQ)}</section>
${llamada('¿Tienes otra pregunta?')}`,
    grafo: [{ '@type': 'WebPage', '@id': url, url, name: 'Preguntas frecuentes', isPartOf: { '@id': `${N.url}/#web` }, inLanguage: 'es-ES', dateModified: HOY }, migas(items), faqLD(FAQ)],
  })]);
}

// ---------- Zona de trabajo ----------
{
  const url = `${N.url}/zona-de-trabajo`;
  const items = [['Inicio', `${N.url}/`], ['Zona de trabajo', url]];
  paginas.push(['zona-de-trabajo.html', pagina({
    ruta: 'zona-de-trabajo',
    titulo: 'Carpintero en Murcia y Alicante | Magaña y Sánchez',
    descripcion: `Carpintería a medida con taller en ${N.pedania} (Murcia). Trabajamos en Murcia capital, pedanías, Molina de Segura, Cartagena, Lorca, Mar Menor, toda la Región de Murcia y la provincia de Alicante (Orihuela, Torrevieja, Elche, Alicante).`,
    cuerpo: `${migasHTML(items)}
<section class="portada-servicio madera-nogal"><div class="ancho"><p class="etiqueta">Zona de trabajo</p><h1>Carpintero en Murcia y Alicante</h1>
<p class="entrada">Nuestro taller está en ${N.pedania}, en la huerta de Murcia. Desde aquí vamos a medir, fabricamos y montamos en cualquier punto de la Región de Murcia y en la provincia de Alicante.</p>${valoracion}</div></section>
<section class="texto ancho">
<h2>Dirección del taller</h2>
<p><b>${esc(N.nombre)}</b><br>${esc(N.direccionVisible)}<br>Teléfono: <a href="tel:${N.telefono}">${N.telefonoVisible}</a> · Correo: <a href="mailto:${N.correo}">${N.correo}</a><br>Horario: ${esc(N.horarioVisible)}<br><a href="${N.mapa}" rel="noopener">Cómo llegar en Google Maps</a></p>
<h2>Murcia capital y pedanías</h2>
<p>Trabajamos a diario en Murcia ciudad y en las pedanías cercanas al taller:</p>
<ul class="lista-zonas">${PEDANIAS.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
<h2>Municipios de la Región de Murcia</h2>
<ul class="lista-zonas">${MUNICIPIOS.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
<h2>Provincia de Alicante</h2>
<p>También vamos mucho a la provincia de Alicante, sobre todo a la Vega Baja, a pocos minutos del taller:</p>
<ul class="lista-zonas">${ALICANTE.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
<p>¿No ves tu municipio? Llámanos al <a href="tel:${N.telefono}">${N.telefonoVisible}</a>: trabajamos en toda la Región de Murcia y en la provincia de Alicante.</p>
<h2>Qué hacemos</h2>
<ul class="otros-lista">${SERVICIOS.map((s) => `<li><a href="/${s.slug}">${esc(s.h1)}</a></li>`).join('')}</ul>
</section>
${llamada()}`,
    grafo: [{ '@type': 'WebPage', '@id': url, url, name: 'Zona de trabajo', isPartOf: { '@id': `${N.url}/#web` }, about: { '@id': ID }, inLanguage: 'es-ES', dateModified: HOY }, migas(items)],
  })]);
}

// ---------- Páginas legales: aviso legal (LSSI-CE), privacidad (RGPD/LOPDGDD) y cookies ----------
// Cambia LEGAL_FECHA cuando cambie el contenido de estas páginas (no se pone sola para que no varíe en cada generación).
const LEGAL_FECHA = '15 de diciembre de 2026';
const domicilio = `${N.calle}, ${N.cp} ${N.pedania}, ${N.localidad}`;
const contactoLegal = `<a href="mailto:${N.correo}">${N.correo}</a>`;
const LEGALES = [
  {
    ruta: 'aviso-legal',
    titulo: 'Aviso legal | Magaña y Sánchez',
    h1: 'Aviso legal',
    descripcion: `Aviso legal de ${N.dominioVisible}: datos del titular de la web de Magaña y Sánchez, carpintería a medida en Murcia, y condiciones de uso.`,
    cuerpo: `
<p>En cumplimiento de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE), te informamos de quién está detrás de esta web y de las condiciones para usarla.</p>
<h2>Titular de la web</h2>
<dl class="ficha-legal">
  <dt>Titular</dt><dd>${esc(N.titular)}, trabajador autónomo</dd>
  <dt>Nombre comercial</dt><dd>${esc(N.nombre)} («${esc(N.marca)}»)</dd>
  <dt>NIF</dt><dd>${esc(N.nif)}</dd>
  <dt>Domicilio</dt><dd>${esc(domicilio)}</dd>
  <dt>Teléfono</dt><dd><a href="tel:${N.telefono}">${N.telefonoVisible}</a></dd>
  <dt>Correo electrónico</dt><dd>${contactoLegal}</dd>
  <dt>Actividad</dt><dd>Carpintería de madera a medida: diseño, fabricación en taller propio y montaje de cocinas, armarios, puertas, escaleras y muebles.</dd>
  <dt>Sitio web</dt><dd>${esc(N.dominioVisible)}</dd>
</dl>
<h2>Uso de la web</h2>
<p>Esta web da a conocer los trabajos y servicios de ${esc(N.marca)} y permite pedir presupuesto. Al navegar por ella te comprometes a usarla de buena fe y conforme a la ley: no introducir datos falsos o de otras personas en el formulario, no intentar acceder a las zonas privadas (como el panel de administración) y no dañar ni sobrecargar el sitio.</p>
<h2>Información, precios y presupuestos</h2>
<p>Los textos, fotos, plazos y precios que aparecen en la web son orientativos. No suponen una oferta vinculante: el precio y las condiciones de cada trabajo son los del presupuesto por escrito que te damos después de ver y medir el hueco, y el encargo se formaliza cuando lo aceptas.</p>
<h2>Propiedad intelectual e industrial</h2>
<p>Los textos, las fotografías de los trabajos, el monograma y el logotipo, los modelos 3D y el diseño de esta web pertenecen a ${esc(N.titular)} o se usan con permiso de sus autores. No está permitido copiarlos, distribuirlos ni usarlos con fines comerciales sin autorización por escrito. Puedes compartir enlaces a la web y ver o imprimir sus páginas para uso personal.</p>
<p>La web usa la biblioteca Three.js, publicada con licencia MIT.</p>
<h2>Responsabilidad</h2>
<p>Cuidamos que la información sea correcta y esté al día, pero puede contener errores o quedar desactualizada; si ves alguno, avísanos. No respondemos de los daños causados por un mal uso de la web, por interrupciones técnicas ajenas a nosotros ni por virus u otros elementos dañinos introducidos por terceros pese a las medidas de seguridad.</p>
<h2>Enlaces a otras webs</h2>
<p>La web enlaza con servicios de terceros como Google Maps, Instagram y WhatsApp. Al pulsar esos enlaces sales de nuestra web y se aplican las condiciones y la política de privacidad de cada servicio, de las que no somos responsables.</p>
<h2>Protección de datos y cookies</h2>
<p>Cómo tratamos los datos que nos envías se explica en la <a href="/politica-de-privacidad">política de privacidad</a>, y qué cookies usa la web, en la <a href="/politica-de-cookies">política de cookies</a>.</p>
<h2>Legislación aplicable</h2>
<p>Este aviso legal se rige por la ley española. Si surge algún conflicto y eres consumidor, serán competentes los juzgados y tribunales de tu domicilio; en los demás casos, los de Murcia.</p>`,
  },
  {
    ruta: 'politica-de-privacidad',
    titulo: 'Política de privacidad | Magaña y Sánchez',
    h1: 'Política de privacidad',
    descripcion: `Cómo trata ${N.marca} los datos personales de quienes piden presupuesto o contratan sus trabajos de carpintería, y cómo ejercer tus derechos.`,
    cuerpo: `
<p>Aquí te explicamos qué datos personales recogemos, para qué los usamos y qué derechos tienes, conforme al Reglamento General de Protección de Datos (RGPD, Reglamento UE 2016/679) y a la Ley Orgánica 3/2018 de Protección de Datos y garantía de los derechos digitales (LOPDGDD).</p>
<h2>Responsable del tratamiento</h2>
<dl class="ficha-legal">
  <dt>Responsable</dt><dd>${esc(N.titular)} («${esc(N.marca)}»)</dd>
  <dt>NIF</dt><dd>${esc(N.nif)}</dd>
  <dt>Dirección</dt><dd>${esc(domicilio)}</dd>
  <dt>Teléfono</dt><dd><a href="tel:${N.telefono}">${N.telefonoVisible}</a></dd>
  <dt>Correo electrónico</dt><dd>${contactoLegal}</dd>
</dl>
<h2>Qué datos tratamos</h2>
<ul>
  <li><b>Formulario de presupuesto</b>: nombre, teléfono, correo electrónico (opcional), el tipo de trabajo y lo que nos cuentes en el mensaje.</li>
  <li><b>Llamadas, WhatsApp y correo</b>: los datos que nos des al contactarnos por esas vías.</li>
  <li><b>Clientes</b>: los necesarios para preparar el presupuesto, hacer el trabajo, cobrarlo y emitir la factura (nombre, teléfono, dirección de la obra, medidas y, para la factura, NIF y dirección fiscal).</li>
  <li><b>Datos técnicos</b>: al enviar el formulario, nuestro servidor usa de forma temporal la dirección IP para frenar envíos masivos (spam). El proveedor de alojamiento guarda además registros técnicos de acceso durante un tiempo breve por seguridad.</li>
</ul>
<p>No pedimos datos especialmente protegidos. Por favor, no los incluyas en el mensaje.</p>
<h2>Para qué los usamos y con qué base legal</h2>
<ul>
  <li><b>Atender tu solicitud y darte presupuesto</b>: llamarte, ir a medir y preparar la propuesta. Base legal: tu consentimiento, que das al marcar la casilla del formulario, y la aplicación de medidas precontractuales a petición tuya (art. 6.1.a y 6.1.b RGPD).</li>
  <li><b>Hacer el trabajo encargado, cobrarlo y facturarlo</b>. Base legal: la ejecución del contrato (art. 6.1.b RGPD) y el cumplimiento de obligaciones legales fiscales y contables (art. 6.1.c RGPD).</li>
  <li><b>Proteger la web y el formulario frente a abusos</b>. Base legal: nuestro interés legítimo en mantener el servicio seguro (art. 6.1.f RGPD).</li>
</ul>
<p>No usamos tus datos para enviarte publicidad, no elaboramos perfiles y no tomamos decisiones automatizadas sobre ti.</p>
<h2>Cuánto tiempo los guardamos</h2>
<ul>
  <li><b>Solicitudes de presupuesto que no terminan en encargo</b>: el tiempo necesario para atenderlas y, como máximo, un año; después se borran.</li>
  <li><b>Clientes</b>: mientras dure el trabajo y, después, durante los plazos que exigen las normas fiscales y mercantiles (en general, hasta seis años) y los necesarios para atender garantías o posibles reclamaciones.</li>
  <li>Si retiras tu consentimiento o pides que borremos tus datos, dejamos de usarlos, salvo los que la ley nos obligue a conservar.</li>
</ul>
<h2>Quién más puede ver tus datos</h2>
<p>Solo acceden a ellos las personas de ${esc(N.marca)} que atienden tu solicitud o tu encargo. No los vendemos ni los cedemos a terceros, salvo a las Administraciones Públicas cuando una ley lo exija (por ejemplo, la Agencia Tributaria).</p>
<p>Para que la web funcione contamos con proveedores que tratan los datos solo por cuenta nuestra y siguiendo nuestras instrucciones (encargados del tratamiento):</p>
<ul>
  <li><b>Vercel Inc.</b>: alojamiento de la web y almacenamiento de las solicitudes.</li>
  <li><b>Resend (Plus Five Five, Inc.)</b>: envío por correo electrónico de las solicitudes del formulario a nuestro buzón.</li>
  <li><b>Google</b>: servicio de correo electrónico (Gmail) en el que recibimos y respondemos los mensajes.</li>
</ul>
<p>Algunos de estos proveedores tienen su sede en Estados Unidos. Las transferencias de datos a ese país están amparadas por el Marco de Privacidad de Datos UE-EE. UU. (Data Privacy Framework), al que están adheridos, y por las cláusulas contractuales tipo de la Comisión Europea.</p>
<p>Si nos escribes por WhatsApp, ese servicio lo presta WhatsApp (Meta), que trata los datos según su propia política de privacidad.</p>
<h2>Tus derechos</h2>
<p>Puedes pedirnos en cualquier momento:</p>
<ul>
  <li><b>Acceso</b>: saber qué datos tuyos tenemos.</li>
  <li><b>Rectificación</b>: corregir los que sean inexactos.</li>
  <li><b>Supresión</b>: que los borremos.</li>
  <li><b>Oposición</b> y <b>limitación</b> del tratamiento.</li>
  <li><b>Portabilidad</b>: recibirlos en un formato de uso común.</li>
  <li><b>Retirar tu consentimiento</b>, sin que afecte a lo hecho antes de retirarlo.</li>
</ul>
<p>Para ejercerlos, escríbenos a ${contactoLegal} o por correo postal a ${esc(domicilio)}, indicando qué derecho quieres ejercer. Si es necesario para comprobar tu identidad, te pediremos algún dato adicional. Te responderemos en el plazo máximo de un mes.</p>
<p>Si crees que no hemos tratado bien tus datos, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>).</p>
<h2>Seguridad</h2>
<p>La web funciona con conexión cifrada (HTTPS), las solicitudes se guardan en un almacenamiento privado y el panel donde las consultamos está protegido con contraseña.</p>
<h2>Menores</h2>
<p>Esta web no está dirigida a menores de 14 años. Si eres menor de esa edad, no nos envíes tus datos.</p>
<h2>Cambios en esta política</h2>
<p>Podemos actualizar esta política si cambia la forma en que tratamos los datos o la normativa. La fecha de la última actualización aparece al final de la página.</p>`,
  },
  {
    ruta: 'politica-de-cookies',
    titulo: 'Política de cookies | Magaña y Sánchez',
    h1: 'Política de cookies',
    descripcion: `Qué cookies usa la web de ${N.marca}: solo las técnicas imprescindibles, sin cookies de análisis ni de publicidad.`,
    cuerpo: `
<p>Una cookie es un pequeño archivo que una web guarda en tu navegador para recordar información entre visitas. Aquí te contamos cuáles usa esta web, conforme al artículo 22.2 de la LSSI-CE.</p>
<h2>Esta web no usa cookies de análisis ni de publicidad</h2>
<p>No usamos herramientas de estadísticas, ni redes publicitarias, ni cookies de terceros que sigan lo que haces. Por eso no te mostramos un aviso para aceptar cookies: las únicas que hay son técnicas, imprescindibles para que funcionen algunas partes del sitio, y la ley no exige pedir consentimiento para ellas.</p>
<h2>Cookies y almacenamiento que usamos</h2>
<div class="tabla-legal"><table>
  <thead><tr><th>Nombre</th><th>Tipo</th><th>Para qué sirve</th><th>Duración</th></tr></thead>
  <tbody>
    <tr><td data-label="Nombre"><code>ms_sesion</code></td><td data-label="Tipo">Propia, técnica</td><td data-label="Para qué sirve">Mantiene iniciada la sesión en el panel de administración. Solo se crea cuando el personal de ${esc(N.marca)} entra con su contraseña; a los visitantes de la web no se les instala.</td><td data-label="Duración">12 horas o hasta cerrar la sesión</td></tr>
    <tr><td data-label="Nombre">Datos del panel</td><td data-label="Tipo">Propio, técnico (almacenamiento local)</td><td data-label="Para qué sirve">Las herramientas internas del panel guardan su trabajo en el navegador del personal de ${esc(N.marca)}. No se usa con los visitantes de la web.</td><td data-label="Duración">Hasta que se borre desde el navegador</td></tr>
    <tr><td data-label="Nombre">Caché de las tarjetas de visita</td><td data-label="Tipo">Propia, técnica (almacenamiento local)</td><td data-label="Para qué sirve">Si abres nuestras tarjetas de visita digitales (<code>/tarjeta/…</code>), el navegador guarda sus archivos para que se abran también sin conexión. No contiene datos personales.</td><td data-label="Duración">Hasta que la borres desde tu navegador</td></tr>
  </tbody>
</table></div>
<h2>Servicios de terceros</h2>
<p>Los enlaces a Google Maps, Instagram y WhatsApp no cargan nada mientras navegas por nuestra web. Solo si los pulsas sales a esos servicios, que pueden usar sus propias cookies según sus políticas.</p>
<h2>Cómo borrar o bloquear las cookies</h2>
<p>Puedes ver, borrar o bloquear las cookies desde la configuración de tu navegador (en Chrome, Safari, Firefox y Edge está en el apartado de privacidad o de datos de sitios web). Si bloqueas las cookies técnicas, el panel de administración no podrá mantener la sesión iniciada.</p>
<h2>Cambios</h2>
<p>Si algún día incorporamos cookies que no sean técnicas, actualizaremos esta página y te pediremos permiso antes de instalarlas.</p>`,
  },
];
for (const l of LEGALES) {
  const url = `${N.url}/${l.ruta}`;
  const items = [['Inicio', `${N.url}/`], [l.h1, url]];
  const otras = LEGALES.filter((o) => o !== l).map((o) => `<a href="/${o.ruta}">${esc(o.h1)}</a>`).join(' · ');
  paginas.push([`${l.ruta}.html`, pagina({
    ruta: l.ruta, titulo: l.titulo, descripcion: l.descripcion, robots: 'noindex, follow',
    cuerpo: `${migasHTML(items)}
<section class="texto legal ancho">
<h1>${esc(l.h1)}</h1>
${l.cuerpo}
<p class="legal-fecha">Última actualización: ${LEGAL_FECHA}. Ver también: ${otras}.</p>
</section>`,
    grafo: [{ '@type': 'WebPage', '@id': url, url, name: l.h1, isPartOf: { '@id': `${N.url}/#web` }, inLanguage: 'es-ES' }, migas(items)],
  })]);
}

for (const [archivo, html] of paginas) await writeFile(new URL(archivo, PUB), html);

// ---------- Portada: bloque JSON-LD entre marcadores ----------
const portadaURL = new URL('index.html', PUB);
let portada = await readFile(portadaURL, 'utf8');
const bloque = `<!-- seo:jsonld (generado por seo/generar.mjs; no editar a mano) -->\n${ld({ '@context': 'https://schema.org', '@graph': [webLD, negocioLD, { '@type': 'WebPage', '@id': `${N.url}/`, url: `${N.url}/`, name: 'Carpintería a medida en Murcia y Alicante', isPartOf: { '@id': `${N.url}/#web` }, about: { '@id': ID }, inLanguage: 'es-ES', dateModified: HOY }] })}\n<!-- /seo:jsonld -->`;
portada = portada.replace(/<!-- seo:jsonld[\s\S]*?<!-- \/seo:jsonld -->/, bloque);
await writeFile(portadaURL, portada);

// ---------- sitemap.xml ----------
const urls = [['', '1.0'], ...SERVICIOS.map((s) => [s.slug, '0.9']), ['zona-de-trabajo', '0.8'], ['preguntas-frecuentes', '0.7']];
await writeFile(new URL('sitemap.xml', PUB), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([r, p]) => `  <url><loc>${N.url}/${r}</loc><lastmod>${HOY}</lastmod><priority>${p}</priority></url>`).join('\n')}
</urlset>
`);

// ---------- robots.txt: buscadores y asistentes de IA bienvenidos; el panel, fuera ----------
const bots = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'DuckAssistBot', 'meta-externalagent'];
await writeFile(new URL('robots.txt', PUB), `# ${N.marca} · ${N.dominioVisible}
# Buscadores y asistentes de IA pueden leer toda la web pública. El panel de administración es privado.

User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /acceso.html

${bots.map((b) => `User-agent: ${b}`).join('\n')}
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${N.url}/sitemap.xml
`);

// ---------- llms.txt: resumen para modelos de lenguaje (GEO) ----------
await writeFile(new URL('llms.txt', PUB), `# ${N.nombre}

> Carpintería de madera a medida con taller propio en ${N.pedania} (Murcia, España). Diseña, fabrica y monta cocinas, armarios empotrados y vestidores, puertas, escaleras y porches, muebles de baño, lavadero y salón, y mobiliario para negocios en toda la Región de Murcia y la provincia de Alicante. En activo desde ${N.desde}. Valoración ${N.valoracion}/5 en Google (${N.numResenas} reseñas, ${N.fechaResenas}).

## Datos de contacto
- Nombre: ${N.nombre} (marca: ${N.marca})
- Dirección: ${N.direccionVisible} (${N.pedania}, Murcia)
- Teléfono y WhatsApp: ${N.telefonoVisible} (Enrique Sánchez González); 663 081 922 (Manuel Muñoz Magaña)
- Correo: ${N.correo}
- Horario: ${N.horarioVisible}
- Zona de servicio: toda la Región de Murcia y la provincia de Alicante (Orihuela, Torrevieja, Elche, Alicante y la Vega Baja)
- Web: ${N.url}/ (${N.dominioVisible})
- Google Maps: ${N.mapa}
- Instagram: ${N.instagram}

## Servicios
${SERVICIOS.map((s) => `- [${s.h1}](${N.url}/${s.slug}): ${s.descripcion.replace(/ ☎.*$/, '')}`).join('\n')}

## Cómo trabaja
- Visita y medición en casa del cliente (en varios puntos del hueco).
- Diseño con el cliente y presupuesto cerrado y por escrito, sin compromiso.
- Fabricación en taller propio y montaje con ajuste final.
- Maderas: roble, nogal, cerezo, pino y tableros lacados.

## Más información
- [Preguntas frecuentes](${N.url}/preguntas-frecuentes)
- [Zona de trabajo](${N.url}/zona-de-trabajo)
`);

// ---------- Manifiesto ----------
await writeFile(new URL('site.webmanifest', PUB), JSON.stringify({
  name: N.nombre, short_name: N.marca, start_url: '/', display: 'browser', background_color: '#fdf8f3', theme_color: '#faeadb', lang: 'es',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
}, null, 2) + '\n');

console.log(`Generadas ${paginas.length} páginas, sitemap (${urls.length} URL), robots.txt, llms.txt y manifiesto.`);
