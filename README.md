# Plataforma de carpintería con IA (prototipo)

El carpintero mete las medidas; OpenAI, Gemini y Claude proponen distribuciones;
el programa calcula con reglas exactas el despiece, el corte y el presupuesto.

## Arrancar

    node server.js

Abre http://localhost:4321. Sin claves funciona en modo ejemplo.

## Conectar las IA

    cp .env.example .env

Escribe tus claves en `.env` y reinicia. Cada propuesta consume saldo de tu cuenta.

## Proyectos con varios muebles

Cada proyecto puede tener varios muebles, cada uno con su diseño, despiece y plan de corte (se cortan
por separado, sin compartir tablero). El total, el CSV y los dos PDF los reúnen.
Los proyectos guardados con la versión anterior se convierten solos; queda una copia en `taller-demo-v2-copia`.

## Visita a obra

- Ancho y alto en tres puntos, fondo y holgura (10 mm si no se indica). Manda la medida menor y avisa si
  varían más de 10 mm. Las cuentas están en `public/hueco.js`.
- «Probar con…» abre el diseñador con las medidas ajustadas; no cambia nada hasta guardar.
- Comprobaciones, fecha, observaciones y hasta 20 fotos (antes, durante y después).
- Las fotos se guardan solo en el navegador de ese dispositivo, sin copia de seguridad, y no se envían a ninguna IA.

## Calendario

Reúne visitas, montajes, entregas, vencimientos de cobro y citas apuntadas a mano, con lo atrasado
y los próximos 14 días. No se sincroniza con el calendario del móvil ni envía avisos.

## Cobros

Plazos por proyecto (hay un plan de partida 40 · 40 · 20), marcados como cobrados a mano, y resumen en
Presupuestos › Cobros. Es control interno: **no emite facturas ni recibos y no mueve dinero**.

## Pedido de material

En Proyectos › Material se eligen encargos y salen tableros, canto, y herrajes, para copiar, CSV o PDF.
El documento no lleva clientes ni precios, y nada se envía solo.

- Por defecto los tableros se suman mueble a mueble. «Cortar juntos» puede ahorrar tableros, y entonces
  hay que cortar con el plan conjunto (cada pieza lleva la letra de su mueble).
- El canto va sin mermas. Tableros de distinto material, grosor o formato no se mezclan.
- El optimizador no garantiza el mínimo posible de tableros.

## Asistente

Se explica el encargo en una frase y pregunta lo que falte. Nunca inventa medidas, y lo que supone
(acabado, número de cajones, módulos añadidos) queda escrito antes de crear el proyecto.
Sin claves usa reglas sencillas (`lib/asistente.js`); con una clave en `.env` interpreta la primera IA disponible
(Anthropic, OpenAI o Gemini). Los nombres de clientes ya registrados se quitan antes de enviar el texto.

## Los dos PDF

- **PDF taller** (ficha y diseñador): despiece, plan de corte y presupuesto con costes y margen. Es interno.
- **Presupuesto cliente** (ficha): descripción, dibujo, importe, IVA, condiciones y firma. Sin costes ni margen.
  Las condiciones que trae son un texto provisional y faltan los datos fiscales de la empresa.

## Imágenes realistas

Con clave de OpenAI o Gemini se genera una imagen del diseño, opcionalmente sobre una foto
de la estancia. Es orientativa y puede no coincidir exactamente con el despiece.

## Pruebas

    node --test

## Seguridad y límites

- Las claves solo las usa el servidor; el navegador no las recibe.
- El servidor solo escucha en tu ordenador. **No lo publiques en internet tal cual**:
  faltan usuarios, contraseñas, HTTPS y límites de gasto por usuario.
- La foto (reducida y sin metadatos) se envía a OpenAI y Gemini al pedir la imagen.
- El tipo, medidas, material, estilo y notas se envían a las IA elegidas. No pongas datos personales del cliente.
- Las reglas de construcción (holguras, guías de 13 mm, bisagras) son genéricas.
  Un carpintero debe validarlas y revisar el despiece antes de cortar.
- Los precios incluidos son de ejemplo.
- Los datos se guardan en cada navegador: lo apuntado en el móvil no aparece en el ordenador.

## Presentación

En `presentacion/`: la propuesta en PDF, las capturas del prototipo y el código de las diapositivas.
El PDF se genera a partir de ese código y puede variar algo respecto a la versión publicada.
