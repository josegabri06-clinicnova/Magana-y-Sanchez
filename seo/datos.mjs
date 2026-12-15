// Datos del negocio y contenido de las páginas de servicio.
// Es la única fuente de verdad para nombre, dirección y teléfono (NAP): portada, páginas,
// datos estructurados, sitemap y llms.txt salen de aquí con `node seo/generar.mjs`.
// Deben coincidir EXACTAMENTE con la ficha de Google Business Profile.

export const NEGOCIO = {
  nombre: 'Magaña y Sánchez Carpintería de Madera', // nombre tal cual está en Google Maps
  marca: 'Magaña y Sánchez',
  url: 'https://www.xn--magaaysanchez-lkb.com', // www.magañaysanchez.com en punycode
  dominioVisible: 'magañaysanchez.com',
  telefono: '+34605787912',
  telefonoVisible: '605 78 79 12',
  whatsapp: 'https://wa.me/34605787912',
  correo: 'maganaysanchez@gmail.com',
  calle: 'Carr. Orilla del Azarbe',
  cp: '30162',
  localidad: 'Murcia',
  pedania: 'Santa Cruz',
  provincia: 'Murcia',
  direccionVisible: 'Carr. Orilla del Azarbe, 30162 Murcia',
  lat: 38.031369,
  lng: -1.0631847,
  mapa: 'https://www.google.com/maps?cid=2802664444500742355',
  instagram: 'https://www.instagram.com/myscarpinteros/',
  instagramUsuario: '@myscarpinteros',
  horarioVisible: 'Lunes a viernes, de 8:00 a 16:00',
  desde: '2023',
  valoracion: '5,0',
  numResenas: 26,
  fechaResenas: 'diciembre de 2026',
};

// Zonas: municipios de la Región de Murcia y pedanías cercanas al taller (Santa Cruz).
export const PEDANIAS = ['Santa Cruz', 'Llano de Brujas', 'Alquerías', 'El Raal', 'Puente Tocinos', 'Monteagudo', 'Cabezo de Torres', 'Zarandona', 'Casillas', 'Torreagüera'];
export const MUNICIPIOS = ['Murcia', 'Cartagena', 'Lorca', 'Molina de Segura', 'Alcantarilla', 'Santomera', 'Beniel', 'Las Torres de Cotillas', 'Alguazas', 'Archena', 'Cieza', 'Alhama de Murcia', 'Totana', 'Torre-Pacheco', 'San Javier', 'San Pedro del Pinatar', 'Los Alcázares', 'La Unión', 'Mazarrón', 'Águilas', 'Mula', 'Caravaca de la Cruz', 'Jumilla', 'Yecla', 'Fortuna', 'Abanilla', 'Librilla', 'Fuente Álamo'];

const MADERAS = [
  ['Roble', 'resistente y de veta marcada; envejece bien y admite tintes y aceites'],
  ['Nogal', 'tono cálido y oscuro, muy elegante en vestidores, puertas y muebles de salón'],
  ['Cerezo', 'tono rojizo que se oscurece con el tiempo; ideal para muebles finos'],
  ['Pino', 'ligero, económico y fácil de teñir o lacar'],
  ['Lacado', 'tablero lacado en el color que elijas, liso y fácil de limpiar'],
];
export const MADERAS_TEXTO = MADERAS;

// Cada servicio genera /<slug>. Texto propio en cada página (nada duplicado de la portada).
export const SERVICIOS = [
  {
    slug: 'cocinas-a-medida-murcia',
    corto: 'Cocinas a medida',
    titulo: 'Cocinas a medida en Murcia | Magaña y Sánchez',
    h1: 'Cocinas a medida en Murcia',
    descripcion: 'Cocinas de madera a medida en Murcia: diseño, fabricación en taller propio y montaje. Medimos tu cocina y te damos presupuesto cerrado sin compromiso. ☎ 605 78 79 12.',
    madera: 'roble',
    entrada: 'Diseñamos y fabricamos cocinas a medida en nuestro taller de Santa Cruz (Murcia) y las montamos en tu casa. Cada mueble se dibuja para el hueco real de tu cocina, así que no hay rellenos ni centímetros perdidos.',
    parrafos: [
      'Una cocina de catálogo obliga a adaptar la cocina a los módulos. Nosotros hacemos lo contrario: medimos paredes, esquinas, tomas de agua y enchufes, y a partir de ahí dibujamos los muebles. Así aprovechamos los rincones, llegamos hasta el techo si quieres más almacenaje y dejamos cada electrodoméstico en su sitio.',
      'Antes de cortar una sola pieza te enseñamos la distribución y repasamos contigo cómo cocinas: dónde quieres la zona de trabajo, cuántos cajones necesitas, si prefieres columnas para horno y microondas o una isla. Cuando todo está claro, te damos un presupuesto cerrado.',
    ],
    incluye: ['Visita y medición en tu casa', 'Diseño de la distribución contigo', 'Muebles bajos, altos y columnas a medida', 'Frentes en madera maciza, chapa o lacado', 'Herrajes de cierre suave', 'Montaje, nivelado y ajuste de puertas y cajones'],
    preguntas: [
      ['¿Hacéis también la encimera?', 'Diseñamos los muebles pensando en la encimera que elijas para que todo encaje. Pregúntanos por las opciones al pedir presupuesto.'],
      ['¿Se puede cambiar solo los frentes de una cocina?', 'Sí. Si los cascos están en buen estado, podemos fabricar puertas y frentes de cajón nuevos a medida para renovar la cocina sin cambiarla entera.'],
      ['¿Qué madera es mejor para una cocina?', 'El roble es muy resistente al uso diario y el lacado es el más fácil de limpiar. Te enseñamos muestras y te aconsejamos según tu cocina y tu presupuesto.'],
    ],
  },
  {
    slug: 'armarios-empotrados-murcia',
    corto: 'Armarios y vestidores',
    titulo: 'Armarios empotrados y vestidores en Murcia | Magaña y Sánchez',
    h1: 'Armarios empotrados y vestidores a medida en Murcia',
    descripcion: 'Armarios empotrados y vestidores a medida en Murcia, hechos para tu hueco exacto aunque las paredes no estén a escuadra. Presupuesto sin compromiso.',
    madera: 'nogal',
    entrada: 'Fabricamos armarios empotrados y vestidores a medida para cualquier hueco de la casa: dormitorios, pasillos, buhardillas o bajo la escalera. Medimos el hueco en varios puntos porque casi ninguna pared está perfectamente a escuadra.',
    parrafos: [
      'Un armario a medida aprovecha el hueco del suelo al techo y de pared a pared. Por dentro lo organizamos según lo que vas a guardar: zonas de colgar largas y cortas, cajones, zapateros, baldas extraíbles o maleteros arriba.',
      'Medimos el ancho y el alto en tres puntos y el fondo del hueco; si varían, ajustamos el mueble y los remates para que el armario quede encajado y las puertas cierren rectas. Es lo que nuestros clientes más destacan: todo el espacio aprovechado hasta el último centímetro.',
    ],
    incluye: ['Medición del hueco en varios puntos', 'Interior a medida: barras, baldas, cajones y zapateros', 'Puertas batientes, correderas o sin puertas (vestidor)', 'Frentes en madera, chapa, lacado o espejo', 'Montaje y ajuste en casa'],
    preguntas: [
      ['¿Podéis hacer un armario en un hueco irregular o abuhardillado?', 'Sí. Es justo donde más se nota un armario a medida: adaptamos la altura y el fondo de cada módulo al techo inclinado o a las paredes que no están rectas.'],
      ['¿Correderas o batientes?', 'Las correderas no necesitan espacio para abrir y van bien en dormitorios estrechos; las batientes dejan ver todo el interior de una vez. Te aconsejamos según tu habitación.'],
      ['¿Renováis el interior de un armario que ya tengo?', 'Sí. Podemos rehacer el interior (baldas, cajones, barras) o cambiar solo las puertas de un armario existente.'],
    ],
  },
  {
    slug: 'puertas-de-madera-murcia',
    corto: 'Puertas de madera',
    titulo: 'Puertas de madera a medida en Murcia | Magaña y Sánchez',
    h1: 'Puertas de madera a medida en Murcia',
    descripcion: 'Puertas de paso y de entrada en madera maciza, chapadas o lacadas, fabricadas a la medida del cerco y colocadas en Murcia. Pide presupuesto sin compromiso.',
    madera: 'cerezo',
    entrada: 'Fabricamos puertas de paso y de entrada a la medida exacta del cerco, en madera maciza, chapadas o lacadas, y las colocamos en tu casa con los herrajes y manillas que elijas.',
    parrafos: [
      'Cuando un hueco no tiene una medida estándar, o cuando quieres que todas las puertas de la casa vayan a juego con un armario o un mueble, una puerta hecha a medida es la mejor solución. La fabricamos en el taller y la ajustamos en obra para que cierre sin rozar.',
      'También cambiamos puertas antiguas manteniendo el cerco cuando está en buen estado, o fabricamos cerco y tapajuntas nuevos si hace falta.',
    ],
    incluye: ['Medición del cerco o del hueco de obra', 'Puertas de paso lisas, con molduras o con vidrio', 'Puertas de entrada en madera maciza', 'Puertas de armario a juego', 'Bisagras, manillas y cerraduras a elegir', 'Colocación y ajuste'],
    preguntas: [
      ['¿Podéis hacer una puerta igual que las que ya tengo?', 'Sí. Tomamos medidas y detalles de la puerta existente (molduras, acabado, herrajes) y fabricamos una nueva a juego.'],
    ],
  },
  {
    slug: 'muebles-a-medida-murcia',
    corto: 'Muebles a medida',
    titulo: 'Muebles a medida en Murcia | Magaña y Sánchez',
    h1: 'Muebles a medida en Murcia',
    descripcion: 'Muebles de madera a medida en Murcia: muebles de salón, librerías, muebles de baño, lavaderos, mesas y estanterías. Diseño contigo, fabricación en taller y montaje.',
    madera: 'pino',
    entrada: 'Hacemos muebles a medida para cualquier rincón de la casa: muebles de salón y de televisión, librerías de suelo a techo, muebles de baño, lavaderos, mesas, bancos y estanterías. Piezas únicas, diseñadas para tu espacio y no sacadas de un catálogo.',
    parrafos: [
      'Partimos de tu espacio y de lo que necesitas guardar. Dibujamos el mueble contigo, elegimos la madera y el acabado, y lo fabricamos en nuestro taller. Al montarlo en casa lo ajustamos a la pared y al suelo para que quede integrado.',
      'Son trabajos muy habituales: un mueble de salón con mucho almacenaje, un lavadero aprovechando el hueco de la lavadora y la secadora, o un mueble de baño resistente a la humedad.',
    ],
    incluye: ['Muebles de salón y de televisión', 'Librerías y estanterías de suelo a techo', 'Muebles de baño', 'Lavaderos y cuartos de plancha', 'Mesas, bancos y mesitas', 'Diseño, fabricación y montaje'],
    preguntas: [
      ['¿Hacéis muebles sueltos o solo empotrados?', 'Las dos cosas: muebles sueltos como mesas o cómodas, y muebles empotrados o fijados a la pared.'],
      ['¿Qué material usáis en muebles de baño o lavadero?', 'Elegimos tableros y acabados preparados para la humedad y herrajes que no se oxidan. Te lo detallamos en el presupuesto.'],
    ],
  },
  {
    slug: 'restauracion-de-muebles-murcia',
    corto: 'Restauración de muebles',
    titulo: 'Restauración de muebles en Murcia | Magaña y Sánchez',
    h1: 'Restauración de muebles de madera en Murcia',
    descripcion: 'Restauramos muebles de madera en Murcia: reparación de estructura y uniones, decapado, tinte, barnizado y cambio de herrajes. Damos una segunda vida a tus muebles.',
    madera: 'nogal claro',
    entrada: 'Damos una segunda vida a los muebles que tienen historia: cómodas, aparadores, mesas, sillas, puertas y arcones. Reparamos la estructura, recuperamos la madera y devolvemos el acabado.',
    parrafos: [
      'Primero revisamos el mueble y te explicamos qué necesita: a veces basta con reencolar uniones y renovar el barniz; otras hay que reponer piezas, decapar acabados antiguos o cambiar herrajes.',
      'Cuando hace falta fabricar una pieza nueva (una pata, un cajón, una moldura), la hacemos en el taller con una madera parecida y la igualamos con tinte para que no se note.',
    ],
    incluye: ['Revisión y presupuesto del mueble', 'Reparación de estructura, uniones y cajones', 'Reposición de piezas en madera', 'Decapado, lijado, tinte y barnizado', 'Cambio o limpieza de herrajes'],
    preguntas: [
      ['¿Merece la pena restaurar un mueble antiguo?', 'Si la madera es maciza y la estructura está sana, casi siempre: el resultado dura muchos años más. Te lo decimos con sinceridad cuando vemos el mueble.'],
      ['¿Podéis cambiar el color de un mueble?', 'Sí. Lo decapamos y aplicamos un tinte o un lacado nuevo.'],
    ],
  },
  {
    slug: 'carpinteria-para-negocios-murcia',
    corto: 'Locales y negocios',
    titulo: 'Mobiliario a medida para negocios en Murcia | Magaña y Sánchez',
    h1: 'Mobiliario a medida para locales y negocios en Murcia',
    descripcion: 'Mostradores, expositores, barras y mobiliario de madera a medida para tiendas, oficinas y hostelería en Murcia. Diseño, fabricación y montaje con plazos acordados.',
    madera: 'roble oscuro',
    entrada: 'Fabricamos mostradores, expositores, estanterías, barras y mobiliario de madera para tiendas, oficinas, clínicas y hostelería en Murcia, pensados para el uso intensivo y con la imagen de tu marca.',
    parrafos: [
      'En un negocio el mueble trabaja todos los días: elegimos tableros, cantos y herrajes que aguanten el uso y sean fáciles de mantener. Diseñamos con tu plano del local para que la circulación y el almacenaje funcionen.',
      'Acordamos contigo el plazo por escrito y planificamos el montaje para molestar lo mínimo a la actividad del local.',
    ],
    incluye: ['Mostradores y barras', 'Expositores y estanterías', 'Mobiliario de oficina y recepción', 'Revestimientos y paneles de madera', 'Plazos acordados por escrito', 'Montaje planificado con tu negocio'],
    preguntas: [
      ['¿Podéis adaptar el mobiliario a la imagen de mi marca?', 'Sí. Elegimos contigo maderas, colores y acabados para que el mobiliario vaya con la imagen de tu negocio.'],
    ],
  },
];

// Preguntas generales (página /preguntas-frecuentes y resumen en la portada).
export const FAQ = [
  ['¿Dónde está la carpintería Magaña y Sánchez?', `El taller está en ${NEGOCIO.direccionVisible} (${NEGOCIO.pedania}, en la huerta de Murcia). Trabajamos en toda la Región de Murcia.`],
  ['¿En qué zonas trabajáis?', 'En toda la Región de Murcia: Murcia capital y sus pedanías, Molina de Segura, Alcantarilla, Santomera, Cartagena, Lorca, el Mar Menor y el resto de municipios. Pregúntanos por tu zona.'],
  ['¿Cuánto cuesta un mueble a medida?', 'Depende de las medidas, la madera, el acabado y los herrajes. Por eso vamos a medir y te damos un presupuesto cerrado y por escrito antes de empezar, sin compromiso.'],
  ['¿El presupuesto tiene coste?', 'No. La visita para medir y el presupuesto son sin compromiso.'],
  ['¿Cuánto se tarda en fabricar un mueble a medida?', 'Depende del trabajo y de la carga del taller. Te indicamos el plazo con el presupuesto; cumplir los plazos acordados es algo que nuestros clientes destacan en sus reseñas.'],
  ['¿Hacéis el montaje?', 'Sí. Fabricamos en nuestro taller y montamos en tu casa o local, ajustando puertas y cajones hasta que cierran perfectos. Al terminar dejamos todo limpio.'],
  ['¿Qué trabajos hacéis?', 'Cocinas a medida, armarios empotrados y vestidores, puertas de paso y de entrada, muebles de salón, baño y lavadero, restauración de muebles y mobiliario para locales y negocios.'],
  ['¿Con qué maderas trabajáis?', 'Roble, nogal, cerezo y pino en macizo o chapa, y tableros lacados en el color que elijas. Te enseñamos muestras para decidir.'],
  ['¿Qué horario tenéis?', `${NEGOCIO.horarioVisible}. Puedes llamarnos o escribirnos por WhatsApp al ${NEGOCIO.telefonoVisible}.`],
  ['¿Cómo pido presupuesto?', `Llámanos o escríbenos por WhatsApp al ${NEGOCIO.telefonoVisible}, o por correo a ${NEGOCIO.correo}. Cuéntanos qué necesitas y quedamos para ir a medir.`],
  ['¿Qué opinan vuestros clientes?', `Tenemos una valoración de ${NEGOCIO.valoracion} sobre 5 en Google con ${NEGOCIO.numResenas} reseñas (${NEGOCIO.fechaResenas}). Destacan el aprovechamiento del espacio, la calidad de los acabados, el cumplimiento de plazos y la limpieza.`],
];
