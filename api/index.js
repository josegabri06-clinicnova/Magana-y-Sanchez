// Función de Vercel: atiende /admin y /api/* con el mismo código que el servidor local.
// La web pública y los archivos estáticos los sirve directamente la CDN de Vercel desde public/.
import { crearManejador } from '../server.js';

export default crearManejador(process.env);
