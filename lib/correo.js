// Envío del aviso de una solicitud de presupuesto al correo del taller.
// Preferente: SMTP (SMTP_USER + SMTP_PASS; por defecto Gmail, smtp.gmail.com:465 con contraseña de aplicación).
// Alternativa: Resend (https://resend.com) con RESEND_API_KEY. Sin nada configurado no se envía correo,
// pero la solicitud queda guardada igualmente en el panel de administración.
import nodemailer from 'nodemailer';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SITIO = 'https://www.myscarpinteros.com';
const C = { fondo: '#fdf8f3', papel: '#ffffff', texto: '#1d130b', suave: '#75624f', madera: '#664320', madera2: '#b88150', crema: '#faeadb', borde: '#f0e2d4' };
const LETRA = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const TITULAR = "'Avenir Next',Avenir,'Century Gothic',Helvetica,Arial,sans-serif";

// Botón «a prueba de balas» (tabla con fondo), que se ve igual en Gmail, Outlook y Apple Mail.
const boton = (href, texto, principal) => `<td style="padding:0 8px 8px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="${principal ? C.madera : C.crema}" style="border-radius:10px;background:${principal ? C.madera : C.crema}">
<a href="${esc(href)}" style="display:inline-block;padding:12px 20px;font:600 15px ${LETRA};color:${principal ? '#ffffff' : C.madera};text-decoration:none;border-radius:10px">${texto}</a></td></tr></table></td>`;

export function correoSolicitud(s, cuando = new Date()) {
  const filas = [['Nombre', s.nombre], ['Teléfono', s.telefono], ['Correo', s.email || '—'], ['Trabajo', s.tipo]];
  const tel = s.telefono.replace(/[^\d+]/g, '');
  const wa = tel.replace(/^\+/, '').replace(/^(?!34)(\d{9})$/, '34$1');
  const fecha = cuando.toLocaleString('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>Nueva solicitud de presupuesto</title></head>
<body style="margin:0;padding:0;background:${C.fondo}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(s.nombre)} pide presupuesto de ${esc(s.tipo.toLowerCase())} · ${esc(s.telefono)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.fondo}" style="background:${C.fondo}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:${C.papel};border:1px solid ${C.borde};border-radius:18px;overflow:hidden">
<tr><td align="center" bgcolor="${C.crema}" style="background:${C.crema};padding:28px 24px 22px;border-bottom:3px solid ${C.madera2}">
<a href="${SITIO}" style="text-decoration:none"><img src="${SITIO}/correo-logo.png" width="84" height="69" alt="Magaña y Sánchez" style="display:block;margin:0 auto 12px;border:0;outline:none"></a>
<div style="font:500 13px ${TITULAR};letter-spacing:3px;text-transform:uppercase;color:${C.madera}">Magaña y Sánchez</div>
<div style="font:13px ${LETRA};color:${C.suave};margin-top:4px">Carpintería de madera a medida · Murcia y Alicante</div>
</td></tr>
<tr><td style="padding:28px 28px 8px">
<div style="display:inline-block;padding:5px 12px;border-radius:999px;background:${C.crema};font:600 12px ${LETRA};color:${C.madera};letter-spacing:.5px;text-transform:uppercase">${esc(s.tipo)}</div>
<h1 style="margin:14px 0 4px;font:500 24px/1.25 ${TITULAR};color:${C.texto}">Nueva solicitud de presupuesto</h1>
<p style="margin:0;font:14px ${LETRA};color:${C.suave}">Recibida el ${esc(fecha)} desde la web</p>
</td></tr>
<tr><td style="padding:16px 28px 4px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${filas.slice(0, 3).map(([k, v], n) => `<tr>
<td style="padding:11px 12px 11px 0;width:92px;font:14px ${LETRA};color:${C.suave};${n ? `border-top:1px solid ${C.borde};` : ''}vertical-align:top">${k}</td>
<td style="padding:11px 0;font:600 15px ${LETRA};color:${C.texto};${n ? `border-top:1px solid ${C.borde};` : ''}">${esc(v)}</td></tr>`).join('')}</table>
</td></tr>
<tr><td style="padding:12px 28px 4px">
<div style="font:600 12px ${LETRA};letter-spacing:.5px;text-transform:uppercase;color:${C.suave};margin-bottom:8px">Mensaje</div>
<div style="padding:14px 16px;background:${C.fondo};border-left:3px solid ${C.madera2};border-radius:4px 10px 10px 4px;font:15px/1.5 ${LETRA};color:${C.texto};white-space:pre-wrap">${esc(s.mensaje || '(sin mensaje)')}</div>
</td></tr>
<tr><td style="padding:22px 28px 20px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
${boton(`tel:${tel}`, 'Llamar', true)}${boton(`https://wa.me/${wa}`, 'WhatsApp', false)}${s.email ? boton(`mailto:${s.email}?subject=${encodeURIComponent(`Tu presupuesto de ${s.tipo.toLowerCase()} · Magaña y Sánchez`)}`, 'Responder', false) : ''}
</tr></table>
</td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid ${C.borde}">
<p style="margin:0;font:13px/1.5 ${LETRA};color:${C.suave}">También la tenéis en el panel, en <a href="${SITIO}/admin" style="color:${C.madera};font-weight:600;text-decoration:underline">Solicitudes</a>.</p>
</td></tr>
</table>
<p style="margin:16px 0 0;font:12px ${LETRA};color:${C.suave}">Aviso automático de <a href="${SITIO}" style="color:${C.suave}">myscarpinteros.com</a></p>
</td></tr></table>
</body></html>`;
  const text = ['Nueva solicitud de presupuesto', `Recibida el ${fecha}`, '', ...filas.map(([k, v]) => `${k}: ${v}`), '', 'Mensaje:', s.mensaje || '(sin mensaje)',
    '', `Llamar: tel:${tel}`, `WhatsApp: https://wa.me/${wa}`, '', `Panel: ${SITIO}/admin`].join('\n');
  return { subject: `Presupuesto: ${s.tipo} · ${s.nombre}`, html, text };
}

const destinos = (env) => (env.CORREO_DESTINO || 'maganaysanchez@gmail.com').split(',').map((x) => x.trim()).filter(Boolean);

// Transporte SMTP a partir de las variables de entorno (se puede inyectar otro en las pruebas).
export function transporteSmtp(env) {
  const puerto = Number(env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: puerto,
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : puerto === 465,
    auth: { user: env.SMTP_USER, pass: String(env.SMTP_PASS).replace(/\s+/g, '') },  // Gmail muestra la clave en bloques con espacios
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  });
}

async function porSmtp(env, s, transporte) {
  const { subject, html, text } = correoSolicitud(s);
  const t = transporte || transporteSmtp(env);
  try {
    await t.sendMail({
      from: env.CORREO_REMITENTE || `"Web Magaña y Sánchez" <${env.SMTP_USER}>`,
      to: destinos(env),
      ...(s.email ? { replyTo: `"${s.nombre.replace(/["\\]/g, '')}" <${s.email}>` } : {}),
      subject, html, text,
    });
    return 'enviado';
  } catch (e) {
    console.error('SMTP', e.code || '', e.responseCode || '', String(e.message).slice(0, 300));
    return 'error';
  } finally { if (!transporte) t.close(); }
}

async function porResend(env, s, fetchImpl) {
  const { subject, html, text } = correoSolicitud(s);
  const r = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.CORREO_REMITENTE || 'Web Magaña y Sánchez <onboarding@resend.dev>',
      to: destinos(env),
      ...(s.email ? { reply_to: s.email } : {}),
      subject, html, text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) { console.error('Resend', r.status, (await r.text()).slice(0, 300)); return 'error'; }
  return 'enviado';
}

export async function enviarSolicitud(env, s, fetchImpl = fetch, transporte) {
  if (env.SMTP_USER && env.SMTP_PASS) return porSmtp(env, s, transporte);
  if (env.RESEND_API_KEY) return porResend(env, s, fetchImpl);
  return 'sin-configurar';
}
