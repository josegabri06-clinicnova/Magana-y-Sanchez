// Genera las páginas de servicio, preguntas frecuentes, zona de trabajo, sitemap.xml, robots.txt,
// llms.txt, site.webmanifest y el bloque JSON-LD de la portada a partir de seo/datos.mjs.
// Uso:  node seo/generar.mjs   (después, revisa el resultado y publica)
import { writeFile, readFile } from 'node:fs/promises';
import { NEGOCIO as N, SERVICIOS, FAQ, PEDANIAS, MUNICIPIOS, MADERAS_TEXTO } from './datos.mjs';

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
  description: 'Carpintería de madera a medida en Murcia: cocinas, armarios empotrados y vestidores, puertas, escaleras y porches, muebles de baño y lavadero, y mobiliario para negocios. Diseño, fabricación en taller propio y montaje en toda la Región de Murcia.',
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
  areaServed: [{ '@type': 'AdministrativeArea', name: 'Región de Murcia' }, ...MUNICIPIOS.slice(0, 12).map((m) => ({ '@type': 'City', name: m }))],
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
const cabecera = `<header class="cab"><a class="marca" href="/"><img src="/monograma-limpio.png" alt="" width="46" height="38"><b>${esc(N.marca)}</b></a>
  <nav class="menu" aria-label="Secciones"><a href="/#servicios">Servicios</a><a href="/zona-de-trabajo">Zona</a><a href="/preguntas-frecuentes">Preguntas</a><a href="/#contacto">Contacto</a></nav>
  <a class="boton llamar" href="tel:${N.telefono}">Llamar ${N.telefonoVisible}</a></header>`;
const pie = `<footer class="pie"><div class="ancho pie-rejilla">
  <div><p class="pie-marca"><b>${esc(N.nombre)}</b></p>
    <address>${esc(N.direccionVisible)}<br><a href="tel:${N.telefono}">${N.telefonoVisible}</a> · <a href="mailto:${N.correo}">${N.correo}</a><br>${esc(N.horarioVisible)}</address>
    <p><a href="${N.mapa}" rel="noopener">Ver en Google Maps</a> · <a href="${N.instagram}" rel="noopener">Instagram ${N.instagramUsuario}</a></p></div>
  <nav aria-label="Servicios"><b>Servicios</b>${SERVICIOS.map((s) => `<a href="/${s.slug}">${esc(s.corto)}</a>`).join('')}</nav>
  <nav aria-label="Información"><b>Información</b><a href="/">Inicio</a><a href="/zona-de-trabajo">Zona de trabajo</a><a href="/preguntas-frecuentes">Preguntas frecuentes</a><a href="/#contacto">Pedir presupuesto</a></nav>
</div><p class="ancho pie-legal">© ${new Date().getFullYear()} ${esc(N.marca)} · Carpintería a medida en Murcia desde ${N.desde}</p></footer>`;
const llamada = (texto = '¿Hablamos de tu proyecto?') => `<section class="llamada"><div class="ancho"><h2>${texto}</h2>
  <p>Vamos a medir y te damos un presupuesto cerrado, sin compromiso. ${esc(N.horarioVisible)}.</p>
  <div class="ctas"><a class="boton" href="tel:${N.telefono}">Llamar al ${N.telefonoVisible}</a><a class="boton claro" href="${N.whatsapp}?text=${encodeURIComponent('Hola, quería pedir presupuesto para un trabajo de carpintería.')}" rel="noopener">Escribir por WhatsApp</a></div></div></section>`;

function pagina({ ruta, titulo, descripcion, cuerpo, grafo, imagen = 'og.jpg' }) {
  const url = `${N.url}/${ruta}`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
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
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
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
  <p class="etiqueta">Carpintería en Murcia</p>
  <h1>${esc(s.h1)}</h1>
  <p class="entrada">${esc(s.entrada)}</p>
  <div class="ctas"><a class="boton" href="tel:${N.telefono}">Pedir presupuesto · ${N.telefonoVisible}</a><a class="boton claro" href="${N.whatsapp}?text=${encodeURIComponent(`Hola, quería presupuesto de ${s.corto.toLowerCase()}.`)}" rel="noopener">WhatsApp</a></div>
  ${valoracion}
</div></section>
<section class="texto ancho">
  ${s.parrafos.map((p) => `<p>${esc(p)}</p>`).join('\n  ')}
  <h2>Qué incluye</h2>
  <ul class="incluye">${s.incluye.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  <h2>Cómo trabajamos</h2>
  <ol class="pasos">
    <li><b>Medimos</b> Vamos a tu casa o local en la Región de Murcia, medimos en varios puntos y escuchamos qué necesitas.</li>
    <li><b>Diseñamos y presupuestamos</b> Dibujamos la propuesta contigo y te damos un presupuesto cerrado, sin compromiso.</li>
    <li><b>Fabricamos en nuestro taller</b> Cortamos, canteamos y montamos cada pieza en nuestro taller de ${N.pedania} (Murcia).</li>
    <li><b>Montamos y ajustamos</b> Lo instalamos, ajustamos puertas y cajones y dejamos todo limpio.</li>
  </ol>
  <h2>Maderas y acabados</h2>
  <ul class="maderas">${MADERAS_TEXTO.map(([n, d]) => `<li><b>${n}</b>: ${d}.</li>`).join('')}</ul>
  <h2>Preguntas sobre ${esc(s.corto.toLowerCase())}</h2>
  ${preguntasHTML(s.preguntas)}
  <h2>Dónde trabajamos</h2>
  <p>Nuestro taller está en ${N.pedania}, en la huerta de Murcia (${esc(N.direccionVisible)}). Hacemos ${esc(s.corto.toLowerCase())} en Murcia capital y pedanías, Molina de Segura, Alcantarilla, Santomera, Cartagena, Lorca, el Mar Menor y el resto de la Región de Murcia. <a href="/zona-de-trabajo">Ver toda la zona de trabajo</a>.</p>
</section>
<section class="otros ancho"><h2>Otros trabajos de carpintería</h2><ul>${otros.map((o) => `<li><a href="/${o.slug}">${esc(o.h1)}</a></li>`).join('')}</ul></section>
${llamada()}`;
  paginas.push([`${s.slug}.html`, pagina({
    ruta: s.slug, titulo: s.titulo, descripcion: s.descripcion, cuerpo,
    grafo: [
      { '@type': 'Service', '@id': `${url}#servicio`, name: s.h1, serviceType: s.corto, description: s.descripcion, url, provider: { '@id': ID }, areaServed: { '@type': 'AdministrativeArea', name: 'Región de Murcia' } },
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
    titulo: 'Preguntas frecuentes · Carpintería en Murcia | Magaña y Sánchez',
    descripcion: 'Precios, plazos, zonas, maderas y montaje: resolvemos las dudas más habituales sobre muebles, cocinas, armarios y puertas a medida en la Región de Murcia.',
    cuerpo: `${migasHTML(items)}
<section class="portada-servicio madera-roble"><div class="ancho"><p class="etiqueta">Carpintería en Murcia</p><h1>Preguntas frecuentes</h1>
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
    titulo: 'Carpintero en Murcia y toda la Región | Magaña y Sánchez',
    descripcion: `Carpintería a medida con taller en ${N.pedania} (Murcia). Trabajamos en Murcia capital, pedanías, Molina de Segura, Cartagena, Lorca, Mar Menor y toda la Región de Murcia.`,
    cuerpo: `${migasHTML(items)}
<section class="portada-servicio madera-nogal"><div class="ancho"><p class="etiqueta">Zona de trabajo</p><h1>Carpintero en Murcia y toda la Región de Murcia</h1>
<p class="entrada">Nuestro taller está en ${N.pedania}, en la huerta de Murcia. Desde aquí vamos a medir, fabricamos y montamos en cualquier punto de la Región de Murcia.</p>${valoracion}</div></section>
<section class="texto ancho">
<h2>Dirección del taller</h2>
<p><b>${esc(N.nombre)}</b><br>${esc(N.direccionVisible)}<br>Teléfono: <a href="tel:${N.telefono}">${N.telefonoVisible}</a> · Correo: <a href="mailto:${N.correo}">${N.correo}</a><br>Horario: ${esc(N.horarioVisible)}<br><a href="${N.mapa}" rel="noopener">Cómo llegar en Google Maps</a></p>
<h2>Murcia capital y pedanías</h2>
<p>Trabajamos a diario en Murcia ciudad y en las pedanías cercanas al taller:</p>
<ul class="lista-zonas">${PEDANIAS.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
<h2>Municipios de la Región de Murcia</h2>
<ul class="lista-zonas">${MUNICIPIOS.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
<p>¿No ves tu municipio? Llámanos al <a href="tel:${N.telefono}">${N.telefonoVisible}</a>: trabajamos en toda la región.</p>
<h2>Qué hacemos</h2>
<ul class="otros-lista">${SERVICIOS.map((s) => `<li><a href="/${s.slug}">${esc(s.h1)}</a></li>`).join('')}</ul>
</section>
${llamada()}`,
    grafo: [{ '@type': 'WebPage', '@id': url, url, name: 'Zona de trabajo', isPartOf: { '@id': `${N.url}/#web` }, about: { '@id': ID }, inLanguage: 'es-ES', dateModified: HOY }, migas(items)],
  })]);
}

for (const [archivo, html] of paginas) await writeFile(new URL(archivo, PUB), html);

// ---------- Portada: bloque JSON-LD entre marcadores ----------
const portadaURL = new URL('index.html', PUB);
let portada = await readFile(portadaURL, 'utf8');
const bloque = `<!-- seo:jsonld (generado por seo/generar.mjs; no editar a mano) -->\n${ld({ '@context': 'https://schema.org', '@graph': [webLD, negocioLD, { '@type': 'WebPage', '@id': `${N.url}/`, url: `${N.url}/`, name: 'Carpintería a medida en Murcia', isPartOf: { '@id': `${N.url}/#web` }, about: { '@id': ID }, inLanguage: 'es-ES', dateModified: HOY }] })}\n<!-- /seo:jsonld -->`;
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

> Carpintería de madera a medida con taller propio en ${N.pedania} (Murcia, España). Diseña, fabrica y monta cocinas, armarios empotrados y vestidores, puertas, escaleras y porches, muebles de baño, lavadero y salón, y mobiliario para negocios en toda la Región de Murcia. En activo desde ${N.desde}. Valoración ${N.valoracion}/5 en Google (${N.numResenas} reseñas, ${N.fechaResenas}).

## Datos de contacto
- Nombre: ${N.nombre} (marca: ${N.marca})
- Dirección: ${N.direccionVisible} (${N.pedania}, Murcia)
- Teléfono y WhatsApp: ${N.telefonoVisible} (Enrique Sánchez González); 663 081 922 (Manuel Muñoz Magaña)
- Correo: ${N.correo}
- Horario: ${N.horarioVisible}
- Zona de servicio: toda la Región de Murcia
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
