// Envío del aviso de una solicitud de presupuesto al correo del taller.
// Preferente: SMTP (SMTP_USER + SMTP_PASS; por defecto Gmail, smtp.gmail.com:465 con contraseña de aplicación).
// Alternativa: Resend (https://resend.com) con RESEND_API_KEY. Sin nada configurado no se envía correo,
// pero la solicitud queda guardada igualmente en el panel de administración.
import nodemailer from 'nodemailer';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function correoSolicitud(s) {
  const filas = [['Nombre', s.nombre], ['Teléfono', s.telefono], ['Correo', s.email || '—'], ['Trabajo', s.tipo]];
  const tel = s.telefono.replace(/[^\d+]/g, '');
  const wa = tel.replace(/^\+/, '').replace(/^(?!34)(\d{9})$/, '34$1');
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;color:#1d130b;max-width:560px">
<h2 style="margin:0 0 12px;color:#664320">Nueva solicitud de presupuesto</h2>
<table style="border-collapse:collapse;width:100%">${filas.map(([k, v]) => `<tr><td style="padding:6px 10px 6px 0;color:#75624f;width:90px">${k}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`).join('')}</table>
<p style="margin:16px 0 6px;color:#75624f">Mensaje</p>
<p style="margin:0;padding:12px 14px;background:#faeadb;border-radius:10px;white-space:pre-wrap">${esc(s.mensaje || '(sin mensaje)')}</p>
<p style="margin:18px 0 0"><a href="tel:${esc(tel)}" style="color:#664320;font-weight:700">Llamar</a> · <a href="https://wa.me/${esc(wa)}" style="color:#664320;font-weight:700">WhatsApp</a>${s.email ? ` · <a href="mailto:${esc(s.email)}" style="color:#664320;font-weight:700">Responder por correo</a>` : ''}</p>
<p style="margin:18px 0 0;font-size:13px;color:#75624f">Enviado desde la web de Magaña y Sánchez. También lo tenéis en el panel, en «Solicitudes».</p></div>`;
  const text = [...filas.map(([k, v]) => `${k}: ${v}`), '', 'Mensaje:', s.mensaje || '(sin mensaje)'].join('\n');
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
