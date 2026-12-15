// Registro del taller: clientes, ingresos y gastos (lo que antes iba en el Excel).
// Se guarda como un único JSON: en Vercel, en un Blob privado con escrituras condicionales (ETag)
// para que dos cambios a la vez no se pisen; en local, en datos/registro.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { dirname } from 'node:path';

export class ErrorRegistro extends Error {}

export const CATEGORIAS = {
  ingreso: ['Cobro de trabajo', 'Anticipo', 'Otros ingresos'],
  gasto: ['Material', 'Herrajes', 'Herramientas', 'Vehículo y gasoil', 'Sueldos', 'Alquiler y suministros', 'Impuestos y gestoría', 'Otros gastos'],
};

const vacio = () => ({ version: 1, clientes: [], movimientos: [], solicitudes: [], ultimaCopia: null });
const ARCHIVO_BLOB = 'registro/datos.json';
const hoy = () => new Date().toISOString().slice(0, 10);

// ---------- Almacenes ----------
export function almacenMemoria(inicial = vacio()) {
  let datos = structuredClone(inicial), etag = 'm0', n = 0;
  const copias = {};
  return {
    copias,
    async leer() { return { datos: structuredClone(datos), etag }; },
    async escribir(nuevo, previo) {
      if (previo !== etag) return false;
      datos = structuredClone(nuevo); etag = `m${++n}`; return true;
    },
    async copia(nombre, d) { copias[nombre] = structuredClone(d); },
  };
}

export function almacenArchivo(ruta) {
  const huella = (t) => createHash('sha1').update(t).digest('hex');
  return {
    async leer() {
      try { const t = await readFile(ruta, 'utf8'); return { datos: JSON.parse(t), etag: huella(t) }; }
      catch (e) { if (e.code === 'ENOENT') return { datos: vacio(), etag: null }; throw e; }
    },
    async escribir(nuevo, previo) {
      const actual = await this.leer();
      if (actual.etag !== previo) return false;
      await mkdir(dirname(ruta), { recursive: true });
      await writeFile(ruta, JSON.stringify(nuevo, null, 1));
      return true;
    },
    async copia(nombre, d) {
      await mkdir(`${dirname(ruta)}/copias`, { recursive: true });
      await writeFile(`${dirname(ruta)}/copias/${nombre}.json`, JSON.stringify(d));
    },
  };
}

export async function almacenBlob(env) {
  const blob = await import('@vercel/blob');
  const opciones = { access: 'private', token: env.BLOB_READ_WRITE_TOKEN };
  return {
    async leer() {
      const r = await blob.get(ARCHIVO_BLOB, { ...opciones, useCache: false });
      if (!r || r.statusCode !== 200) return { datos: vacio(), etag: null };
      const texto = await new Response(r.stream).text();
      return { datos: JSON.parse(texto), etag: r.blob.etag };
    },
    async escribir(nuevo, previo) {
      try {
        await blob.put(ARCHIVO_BLOB, JSON.stringify(nuevo), {
          ...opciones, contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60,
          ...(previo ? { ifMatch: previo } : {}),
        });
        return true;
      } catch (e) {
        if (e instanceof blob.BlobPreconditionFailedError || /already exists|precondition/i.test(e.message)) return false;
        throw e;
      }
    },
    async copia(nombre, d) {
      await blob.put(`registro/copias/${nombre}.json`, JSON.stringify(d), {
        ...opciones, contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
      });
    },
  };
}

export async function crearAlmacen(env) {
  if (env.BLOB_READ_WRITE_TOKEN) return almacenBlob(env);
  if (env.VERCEL === '1') throw new ErrorRegistro('Falta conectar el almacén de datos (Vercel Blob) al proyecto');
  return almacenArchivo(env.REGISTRO_ARCHIVO || new URL('../datos/registro.json', import.meta.url).pathname);
}

// ---------- Validación ----------
const texto = (v, max, campo, obligatorio = false) => {
  const t = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (obligatorio && !t) throw new ErrorRegistro(`Falta ${campo}`);
  if (t.length > max) throw new ErrorRegistro(`${campo} es demasiado largo (máximo ${max} caracteres)`);
  return t;
};
const fechaValida = (f) => {
  if (typeof f !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(f)) throw new ErrorRegistro('Fecha no válida');
  const d = new Date(`${f}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f) throw new ErrorRegistro('Fecha no válida');
  if (f < '2000-01-01' || f > '2100-12-31') throw new ErrorRegistro('Fecha fuera de rango');
  return f;
};
const centimos = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(/\./g, '').replace(',', '.')) : Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new ErrorRegistro('El importe tiene que ser mayor que 0');
  if (n > 10_000_000) throw new ErrorRegistro('Importe demasiado alto');
  return Math.round(n * 100);
};
const mismoNombre = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;

// ---------- Operaciones (todas reciben y devuelven el documento entero) ----------
export function guardarCliente(datos, cuerpo) {
  const nombre = texto(cuerpo.nombre, 80, 'el nombre del cliente', true);
  const cliente = { nombre, telefono: texto(cuerpo.telefono, 30, 'el teléfono'), nota: texto(cuerpo.nota, 300, 'la nota') };
  const repetido = datos.clientes.find((c) => mismoNombre(c.nombre, nombre) && c.id !== cuerpo.id);
  if (repetido) throw new ErrorRegistro(`Ya existe un cliente llamado «${repetido.nombre}»`);
  if (cuerpo.id) {
    const c = datos.clientes.find((x) => x.id === cuerpo.id);
    if (!c) throw new ErrorRegistro('Ese cliente ya no existe');
    Object.assign(c, cliente);
    return { datos, id: c.id };
  }
  const id = randomUUID();
  datos.clientes.push({ id, ...cliente, creado: new Date().toISOString() });
  return { datos, id };
}

export function borrarCliente(datos, { id }) {
  const usados = datos.movimientos.filter((m) => m.clienteId === id).length;
  if (usados) throw new ErrorRegistro(`Este cliente tiene ${usados} apunte${usados > 1 ? 's' : ''}; bórralos o cámbialos de cliente antes`);
  datos.clientes = datos.clientes.filter((c) => c.id !== id);
  return { datos };
}

export function guardarMovimiento(datos, cuerpo) {
  const tipo = cuerpo.tipo === 'ingreso' || cuerpo.tipo === 'gasto' ? cuerpo.tipo : null;
  if (!tipo) throw new ErrorRegistro('Elige si es un ingreso o un gasto');
  const categoria = CATEGORIAS[tipo].includes(cuerpo.categoria) ? cuerpo.categoria : CATEGORIAS[tipo][0];
  let clienteId = null;
  const nuevoNombre = texto(cuerpo.clienteNombre, 80, 'el nombre del cliente');
  if (cuerpo.clienteId) {
    if (!datos.clientes.some((c) => c.id === cuerpo.clienteId)) throw new ErrorRegistro('Ese cliente ya no existe');
    clienteId = cuerpo.clienteId;
  } else if (nuevoNombre) {
    const existe = datos.clientes.find((c) => mismoNombre(c.nombre, nuevoNombre));
    clienteId = existe ? existe.id : guardarCliente(datos, { nombre: nuevoNombre }).id;
  }
  if (tipo === 'ingreso' && !clienteId && categoria !== 'Otros ingresos') throw new ErrorRegistro('¿De qué cliente es este ingreso?');
  const mov = {
    tipo, categoria, clienteId, fecha: fechaValida(cuerpo.fecha), importe: centimos(cuerpo.importe),
    trabajo: texto(cuerpo.trabajo, 120, 'el trabajo'), nota: texto(cuerpo.nota, 300, 'la nota'),
  };
  if (cuerpo.id) {
    const m = datos.movimientos.find((x) => x.id === cuerpo.id);
    if (!m) throw new ErrorRegistro('Ese apunte ya no existe');
    Object.assign(m, mov, { editado: new Date().toISOString() });
    return { datos, id: m.id };
  }
  const id = randomUUID();
  datos.movimientos.push({ id, ...mov, creado: new Date().toISOString() });
  return { datos, id };
}

export function borrarMovimiento(datos, { id }) {
  const antes = datos.movimientos.length;
  datos.movimientos = datos.movimientos.filter((m) => m.id !== id);
  if (datos.movimientos.length === antes) throw new ErrorRegistro('Ese apunte ya no existe');
  return { datos };
}

// Lee, aplica el cambio y escribe solo si nadie ha escrito entretanto; si alguien lo hizo, vuelve a empezar.
export async function modificar(almacen, operacion, cuerpo) {
  for (let intento = 0; intento < 5; intento++) {
    const { datos, etag } = await almacen.leer();
    if (datos.ultimaCopia !== hoy() && etag) {   // una copia de seguridad al día, antes del primer cambio
      await almacen.copia(hoy(), datos);
      datos.ultimaCopia = hoy();
    }
    const { id } = operacion(datos, cuerpo || {});
    if (await almacen.escribir(datos, etag)) return { datos, id };
  }
  throw new ErrorRegistro('Hay demasiados cambios a la vez; vuelve a intentarlo');
}

// ---------- Solicitudes de presupuesto que llegan desde la web ----------
export const TIPOS_TRABAJO = ['Cocina', 'Armario o vestidor', 'Puertas', 'Escalera o exterior', 'Baño o lavadero', 'Local o negocio', 'Otro'];
const MAX_SOLICITUDES = 500;
const CONSERVAR_SOLICITUDES = 365 * 24 * 3600 * 1000; // un año

export function validarSolicitud(cuerpo) {
  const nombre = texto(cuerpo.nombre, 80, 'tu nombre', true);
  const telefono = texto(cuerpo.telefono, 30, 'tu teléfono', true);
  if (!/^[+\d][\d\s().-]{7,}$/.test(telefono)) throw new ErrorRegistro('Revisa el teléfono');
  const email = texto(cuerpo.email, 120, 'el correo');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new ErrorRegistro('Revisa el correo electrónico');
  const tipo = TIPOS_TRABAJO.includes(cuerpo.tipo) ? cuerpo.tipo : 'Otro';
  const mensaje = typeof cuerpo.mensaje === 'string' ? cuerpo.mensaje.trim().slice(0, 1500) : '';
  if (cuerpo.acepto !== true) throw new ErrorRegistro('Necesitamos tu permiso para contactarte');
  return { nombre, telefono, email, tipo, mensaje };
}

export function guardarSolicitud(datos, solicitud) {
  datos.solicitudes ||= [];
  const id = randomUUID();
  datos.solicitudes.unshift({ id, ...solicitud, fecha: new Date().toISOString(), atendida: false });
  // La política de privacidad promete borrar las solicitudes al cabo de un año como máximo.
  const limite = Date.now() - CONSERVAR_SOLICITUDES;
  datos.solicitudes = datos.solicitudes.filter((s) => !(Date.parse(s.fecha) < limite)).slice(0, MAX_SOLICITUDES);
  return { datos, id };
}

export function marcarSolicitud(datos, { id, atendida, correo }) {
  const s = (datos.solicitudes || []).find((x) => x.id === id);
  if (!s) throw new ErrorRegistro('Esa solicitud ya no existe');
  if (typeof atendida === 'boolean') s.atendida = atendida;
  if (typeof correo === 'string') s.correo = correo;
  return { datos, id };
}

export function borrarSolicitud(datos, { id }) {
  datos.solicitudes = (datos.solicitudes || []).filter((x) => x.id !== id);
  return { datos };
}

export const publico = (datos) => ({ clientes: datos.clientes, movimientos: datos.movimientos, solicitudes: datos.solicitudes || [], categorias: CATEGORIAS });

// Exportación para abrir en Excel (punto y coma, coma decimal y BOM para los acentos)
export function csv(datos) {
  const nombre = new Map(datos.clientes.map((c) => [c.id, c.nombre]));
  const celda = (v, i) => {
    let t = String(v ?? '');
    if (i === 5) return t;   // el importe es un número, puede empezar por «-»
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;   // evita fórmulas inyectadas al abrir en Excel
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const filas = [['Fecha', 'Tipo', 'Cliente', 'Trabajo', 'Categoría', 'Importe (€)', 'Nota']];
  [...datos.movimientos].sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((m) => {
    const imp = ((m.tipo === 'gasto' ? -1 : 1) * m.importe / 100).toFixed(2).replace('.', ',');
    filas.push([m.fecha, m.tipo === 'gasto' ? 'Gasto' : 'Ingreso', nombre.get(m.clienteId) || '', m.trabajo, m.categoria, imp, m.nota]);
  });
  return '﻿' + filas.map((f) => f.map((v, i) => celda(v, i)).join(';')).join('\r\n') + '\r\n';
}
