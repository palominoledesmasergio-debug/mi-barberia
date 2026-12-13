import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';

const ADMIN_EMAILS = [
  'palominoledesmasergio@gmail.com',
  ...(process.env.ADMIN_EMAIL ? [process.env.ADMIN_EMAIL] : []),
].map((e) => e.toLowerCase());

const BARBER_INFO = {
  brandName: 'SERGIO BARBER',
  address: 'Alcalá la Real, Jaén (23680)',
  mainEmail: 'palominoledesmasergio@gmail.com',
  notificationEmail: (
    process.env.BARBER_NOTIFICATION_EMAIL || 'sergiopalominoledeama@gmail.com'
  ).trim(),
  whatsappNumber: '34644720925',
};

function getSupabaseClients(authHeader) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const authClient = createClient(url, anonKey, {
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  });

  const dbClient = serviceKey ? createClient(url, serviceKey) : authClient;
  return { authClient, dbClient, hasServiceKey: Boolean(serviceKey) };
}

function getGoogleCalendarClient() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.GOOGLE_PRIVATE_KEY;
  const calendarId = process.env.GOOGLE_CALENDAR_ID || BARBER_INFO.mainEmail;

  if (!clientEmail || !rawPrivateKey || !calendarId) {
    return null;
  }

  const privateKey = rawPrivateKey
    .replace(/^"|"$/g, '')
    .replace(/\\n/g, '\n');

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/calendar'],
  });

  const calendar = google.calendar({ version: 'v3', auth });
  return { calendar, calendarId };
}

async function createGoogleCalendarEvent({
  serviceName,
  clientName,
  clientPhone,
  clientEmail,
  startTimeIso,
  endTimeIso,
}) {
  const gcal = getGoogleCalendarClient();
  if (!gcal) return { eventId: null, error: 'Faltan variables de Google Calendar en Vercel.' };

  try {
    const res = await gcal.calendar.events.insert({
      calendarId: gcal.calendarId,
      requestBody: {
        summary: `${serviceName} · ${clientName}`,
        description: `Cliente: ${clientName}\nTeléfono: ${clientPhone}\nEmail: ${clientEmail || 'No indicado'}\nServicio: ${serviceName}`,
        location: BARBER_INFO.address,
        start: {
          dateTime: startTimeIso,
          timeZone: 'Europe/Madrid',
        },
        end: {
          dateTime: endTimeIso,
          timeZone: 'Europe/Madrid',
        },
      },
    });
    return { eventId: res.data?.id || null, error: null };
  } catch (err) {
    console.error('Error creando evento en Google Calendar:', err);
    return { eventId: null, error: err?.message || 'Error en Google Calendar' };
  }
}

async function updateGoogleCalendarEvent({
  eventId,
  serviceName,
  clientName,
  clientPhone,
  clientEmail,
  startTimeIso,
  endTimeIso,
}) {
  const gcal = getGoogleCalendarClient();
  if (!gcal) return null;

  if (!eventId) {
    const created = await createGoogleCalendarEvent({
      serviceName,
      clientName,
      clientPhone,
      clientEmail,
      startTimeIso,
      endTimeIso,
    });
    return created.eventId;
  }

  try {
    await gcal.calendar.events.patch({
      calendarId: gcal.calendarId,
      eventId,
      requestBody: {
        start: {
          dateTime: startTimeIso,
          timeZone: 'Europe/Madrid',
        },
        end: {
          dateTime: endTimeIso,
          timeZone: 'Europe/Madrid',
        },
      },
    });
    return eventId;
  } catch (err) {
    console.error('Error actualizando evento en Google Calendar:', err);
    return eventId;
  }
}

async function deleteGoogleCalendarEvent(eventId) {
  if (!eventId) return;
  const gcal = getGoogleCalendarClient();
  if (!gcal) return;

  try {
    await gcal.calendar.events.delete({
      calendarId: gcal.calendarId,
      eventId,
    });
  } catch (err) {
    console.error('Error borrando evento en Google Calendar:', err);
  }
}

function getMadridDateStr(dateObj = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
}

function getMadridTomorrowDateStr() {
  const todayStr = getMadridDateStr(new Date());
  const probe = new Date(`${todayStr}T12:00:00Z`);
  probe.setUTCDate(probe.getUTCDate() + 1);
  return probe.toISOString().slice(0, 10);
}

function madridLocalToUtcIso(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utcGuess);

  const getPart = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  const madridAsUtc = Date.UTC(
    getPart('year'),
    getPart('month') - 1,
    getPart('day'),
    getPart('hour'),
    getPart('minute'),
    0
  );

  const offsetMs = madridAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs).toISOString();
}

function getMadridHHMM(isoString) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(isoString));
}

function buildGoogleCalendarLink({ serviceName, startTime, endTime }) {
  const formatUtc = (iso) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cita en ${BARBER_INFO.brandName} · ${serviceName}`,
    dates: `${formatUtc(startTime)}/${formatUtc(endTime)}`,
    details: `Reserva confirmada en ${BARBER_INFO.brandName}.`,
    location: BARBER_INFO.address,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

async function sendBrevoEmail({
  toEmail,
  toName,
  subject,
  htmlContent,
  replyToEmail,
  replyToName,
}) {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) {
    return {
      ok: false,
      error: 'Falta la variable BREVO_API_KEY en Vercel (Settings → Environment Variables).',
    };
  }
  if (apiKey.startsWith('xsmtpsib-')) {
    return {
      ok: false,
      error:
        'Has pegado una clave SMTP (xsmtpsib-...) en BREVO_API_KEY. Crea una clave API v3 (xkeysib-...) en Brevo → SMTP y API → Claves API.',
    };
  }
  if (!toEmail) {
    return {
      ok: false,
      error: 'Falta el correo de destino.',
    };
  }

  const candidateSenders = Array.from(
    new Set(
      [process.env.BREVO_SENDER_EMAIL, BARBER_INFO.mainEmail]
        .map((e) => (e || '').trim())
        .filter(Boolean)
    )
  );

  let lastError = 'Error desconocido al enviar el correo.';

  for (const senderEmail of candidateSenders) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: BARBER_INFO.brandName,
            email: senderEmail,
          },
          replyTo: {
            email: replyToEmail || BARBER_INFO.mainEmail,
            name: replyToName || BARBER_INFO.brandName,
          },
          to: [
            {
              email: toEmail,
              name: toName || 'Cliente',
            },
          ],
          subject,
          htmlContent,
        }),
      });

      const rawText = await res.text();
      let parsed = {};
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsed = {};
      }

      if (res.ok) {
        return {
          ok: true,
          error: null,
          messageId: parsed.messageId || null,
          senderUsed: senderEmail,
        };
      }

      lastError = `Brevo (${res.status}): ${parsed.message || rawText || 'Error rechazado'}`;
      console.error(`Brevo fallo con remitente ${senderEmail}:`, lastError);
    } catch (err) {
      lastError = err?.message || 'Error de red conectando con Brevo.';
      console.error('Excepción enviando email con Brevo:', err);
    }
  }

  return { ok: false, error: lastError };
}

async function sendConfirmationEmail({
  toEmail,
  clientName,
  serviceName,
  servicePrice,
  startTime,
  endTime,
  appointmentId,
  originUrl,
  isReminder = false,
}) {
  const dateObj = new Date(startTime);
  const formattedDate = dateObj.toLocaleDateString('es-ES', {
    timeZone: 'Europe/Madrid',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const capitalDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  const formattedTime = getMadridHHMM(startTime);
  const priceText =
    servicePrice !== undefined && servicePrice !== null
      ? `${Number(servicePrice).toFixed(2).replace('.', ',')} €`
      : '';

  const googleCalUrl = buildGoogleCalendarLink({ serviceName, startTime, endTime });
  const appleCalUrl = `${originUrl}/api/ics?id=${encodeURIComponent(appointmentId)}`;
  const whatsappUrl = `https://wa.me/${BARBER_INFO.whatsappNumber}?text=${encodeURIComponent(
    isReminder
      ? `Hola Sergio, te confirmo que nos vemos mañana a las ${formattedTime}.`
      : `Hola Sergio, acabo de reservar cita para el ${capitalDate} a las ${formattedTime}.`
  )}`;

  const badgeTitle = isReminder
    ? 'Recordatorio de Cita · Mañana'
    : 'Confirmación de Reserva';
  const introText = isReminder
    ? `Te recordamos que <strong>mañana</strong> tienes cita reservada en <strong>${BARBER_INFO.brandName}</strong>. Aquí tienes los detalles:`
    : 'Tu cita ha quedado confirmada automáticamente. Aquí tienes los detalles de tu reserva:';
  const subjectText = isReminder
    ? `Recordatorio: Mañana tienes cita a las ${formattedTime} (${BARBER_INFO.brandName})`
    : `Cita confirmada · ${capitalDate} a las ${formattedTime} (${BARBER_INFO.brandName})`;

  const htmlContent = `
    <div style="background-color:#000000;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;padding:32px 16px;">
      <div style="max-width:540px;margin:0 auto;background-color:#141414;border:1px solid #B8A36E;padding:32px 24px;">
        <div style="text-align:center;border-bottom:1px solid #2A2A2A;padding-bottom:20px;margin-bottom:24px;">
          <p style="color:#B8A36E;font-size:11px;letter-spacing:3px;text-transform:uppercase;margin:0 0 8px 0;">
            ${badgeTitle}
          </p>
          <h1 style="color:#FFFFFF;font-size:26px;letter-spacing:2px;margin:0;text-transform:uppercase;">
            ${BARBER_INFO.brandName}
          </h1>
        </div>

        <p style="font-size:16px;color:#FFFFFF;margin:0 0 14px 0;">
          Hola <strong>${clientName}</strong>,
        </p>
        <p style="font-size:14px;color:#CCCCCC;line-height:1.6;margin:0 0 24px 0;">
          ${introText}
        </p>

        <div style="background-color:#1E1E1E;border:1px solid #2A2A2A;padding:18px;margin-bottom:24px;">
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Servicio:</strong> ${serviceName} ${priceText ? `(${priceText})` : ''}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Día:</strong> ${capitalDate}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Hora:</strong> ${formattedTime} (45 min)
          </p>
          <p style="margin:0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Ubicación:</strong> ${BARBER_INFO.address}
          </p>
        </div>

        <div style="text-align:center;margin-bottom:24px;">
          <a href="${googleCalUrl}" style="display:inline-block;background-color:#B8A36E;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:13px;padding:14px 20px;text-transform:uppercase;letter-spacing:1px;margin:4px;">
            Añadir a Google Calendar
          </a>
          <a href="${appleCalUrl}" style="display:inline-block;background-color:transparent;color:#B8A36E;border:1px solid #B8A36E;text-decoration:none;font-weight:bold;font-size:13px;padding:13px 20px;text-transform:uppercase;letter-spacing:1px;margin:4px;">
            Apple Calendar
          </a>
        </div>

        <p style="font-size:12px;color:#8E8E8E;line-height:1.5;text-align:center;border-top:1px solid #2A2A2A;padding-top:18px;margin:0;">
          Si necesitas modificar o cancelar tu cita, puedes hacerlo desde la web o escribiendo por
          <a href="${whatsappUrl}" style="color:#B8A36E;text-decoration:underline;">WhatsApp</a>.
        </p>
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail,
    toName: clientName,
    subject: subjectText,
    htmlContent,
    replyToEmail: BARBER_INFO.mainEmail,
    replyToName: BARBER_INFO.brandName,
  });
}

async function sendBarberBookingNotification({
  clientName,
  clientPhone,
  clientEmail,
  serviceName,
  servicePrice,
  startTime,
  originUrl,
  isTest = false,
}) {
  const dateObj = new Date(startTime);
  const formattedDate = dateObj.toLocaleDateString('es-ES', {
    timeZone: 'Europe/Madrid',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const capitalDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  const formattedTime = getMadridHHMM(startTime);
  const priceText =
    servicePrice !== undefined && servicePrice !== null
      ? `${Number(servicePrice).toFixed(2).replace('.', ',')} €`
      : '';

  const digits = String(clientPhone || '').replace(/\D/g, '');
  const waPhone = digits.length === 9 ? `34${digits}` : digits;
  const clientWhatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `Hola ${clientName}, soy Sergio. He recibido tu reserva para el ${capitalDate} a las ${formattedTime}. ¡Nos vemos!`
      )}`
    : '';
  const panelUrl = `${originUrl}/#reservar`;

  const htmlContent = `
    <div style="background-color:#000000;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;padding:32px 16px;">
      <div style="max-width:540px;margin:0 auto;background-color:#141414;border:1px solid #B8A36E;padding:32px 24px;">
        <div style="text-align:center;border-bottom:1px solid #2A2A2A;padding-bottom:20px;margin-bottom:24px;">
          <p style="color:#B8A36E;font-size:11px;letter-spacing:3px;text-transform:uppercase;margin:0 0 8px 0;">
            ${isTest ? 'Prueba de Notificación' : 'Nueva Cita Reservada'}
          </p>
          <h1 style="color:#FFFFFF;font-size:26px;letter-spacing:2px;margin:0;text-transform:uppercase;">
            ${BARBER_INFO.brandName}
          </h1>
        </div>

        <p style="font-size:15px;color:#CCCCCC;line-height:1.6;margin:0 0 20px 0;">
          ${
            isTest
              ? `Este es un correo de prueba para confirmar que las notificaciones de nuevas citas te llegan correctamente a <strong>${BARBER_INFO.notificationEmail}</strong>:`
              : 'Un cliente acaba de reservar una cita desde la web. Aquí tienes todos sus datos:'
          }
        </p>

        <div style="background-color:#1E1E1E;border:1px solid #2A2A2A;padding:18px;margin-bottom:24px;">
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Cliente:</strong> ${clientName}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Teléfono:</strong> ${clientPhone}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Email:</strong> ${clientEmail || 'No indicado'}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Servicio:</strong> ${serviceName} ${priceText ? `(${priceText})` : ''}
          </p>
          <p style="margin:0 0 10px 0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Día:</strong> ${capitalDate}
          </p>
          <p style="margin:0;font-size:14px;color:#CCCCCC;">
            <strong style="color:#B8A36E;">Hora:</strong> ${formattedTime} (45 min)
          </p>
        </div>

        <div style="text-align:center;">
          ${
            clientWhatsappUrl
              ? `<a href="${clientWhatsappUrl}" style="display:inline-block;background-color:#B8A36E;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:13px;padding:14px 20px;text-transform:uppercase;letter-spacing:1px;margin:4px;">
                  Abrir WhatsApp del Cliente
                </a>`
              : ''
          }
          <a href="${panelUrl}" style="display:inline-block;background-color:transparent;color:#B8A36E;border:1px solid #B8A36E;text-decoration:none;font-weight:bold;font-size:13px;padding:13px 20px;text-transform:uppercase;letter-spacing:1px;margin:4px;">
            Ver Panel Barbero
          </a>
        </div>
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: BARBER_INFO.notificationEmail,
    toName: 'Sergio Barber',
    subject: isTest
      ? `Prueba de aviso · ${BARBER_INFO.brandName}`
      : `Nueva cita: ${clientName} · ${capitalDate} a las ${formattedTime}`,
    htmlContent,
    replyToEmail: clientEmail || BARBER_INFO.mainEmail,
    replyToName: clientName,
  });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const authHeader = req.headers.get('authorization');
  const { authClient, dbClient } = getSupabaseClients(authHeader);

  if (searchParams.get('admin') === 'true') {
    const {
      data: { user },
    } = await authClient.auth.getUser();

    if (!user || !ADMIN_EMAILS.includes((user.email || '').toLowerCase())) {
      return NextResponse.json({ isAdmin: false }, { status: 200 });
    }

    const nowIso = new Date().toISOString();

    await dbClient
      .from('appointments')
      .update({ status: 'completed' })
      .eq('status', 'confirmed')
      .lte('end_time', nowIso);

    const [{ data: upcoming }, { data: clientCancelled }] = await Promise.all([
      dbClient
        .from('appointments')
        .select('*, services(name, price, duration_minutes)')
        .eq('status', 'confirmed')
        .gt('end_time', nowIso)
        .order('start_time', { ascending: true }),
      dbClient
        .from('appointments')
        .select('*, services(name, price, duration_minutes)')
        .eq('status', 'cancelled')
        .eq('cancelled_by', 'client')
        .gt('end_time', nowIso)
        .order('start_time', { ascending: true }),
    ]);

    return NextResponse.json({
      isAdmin: true,
      upcoming: upcoming || [],
      clientCancelled: clientCancelled || [],
    });
  }

  const date = searchParams.get('date');
  if (!date) {
    return NextResponse.json({ bookedSlots: [] });
  }

  const dayStartIso = madridLocalToUtcIso(date, '00:00');
  const dayEndIso = madridLocalToUtcIso(date, '23:59');

  const { data: appts } = await dbClient
    .from('appointments')
    .select('start_time')
    .eq('status', 'confirmed')
    .gte('start_time', dayStartIso)
    .lte('start_time', dayEndIso);

  const bookedSlots = (appts || []).map((row) => getMadridHHMM(row.start_time));
  return NextResponse.json({ bookedSlots });
}

export async function POST(req) {
  const authHeader = req.headers.get('authorization');
  const { authClient, dbClient, hasServiceKey } = getSupabaseClients(authHeader);

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Debes iniciar sesión con Google.' }, { status: 401 });
  }

  const body = await req.json();
  const { serviceId, date, time, clientPhone } = body;

  if (!serviceId || !date || !time || !clientPhone) {
    return NextResponse.json(
      { error: 'Faltan datos obligatorios para la reserva.' },
      { status: 400 }
    );
  }

  const digits = String(clientPhone).replace(/\D/g, '');
  if (digits.length < 9) {
    return NextResponse.json(
      { error: 'El teléfono debe tener al menos 9 dígitos.' },
      { status: 400 }
    );
  }

  const { data: service } = await dbClient
    .from('services')
    .select('*')
    .eq('id', serviceId)
    .single();

  if (!service) {
    return NextResponse.json({ error: 'Servicio no encontrado.' }, { status: 404 });
  }

  const startTimeIso = madridLocalToUtcIso(date, time);
  const durationMins = Number(service.duration_minutes) || 45;
  const endTimeIso = new Date(
    new Date(startTimeIso).getTime() + durationMins * 60000
  ).toISOString();

  const { data: existing } = await dbClient
    .from('appointments')
    .select('id')
    .eq('status', 'confirmed')
    .eq('start_time', startTimeIso);

  if (existing && existing.length > 0) {
    return NextResponse.json(
      { error: 'Esa hora ya acaba de ser reservada. Elige otra.' },
      { status: 409 }
    );
  }

  const clientName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    (user.email ? user.email.split('@')[0] : 'Cliente');

  const newRow = {
    user_id: user.id,
    service_id: serviceId,
    client_name: clientName,
    client_email: user.email || '',
    client_phone: String(clientPhone).trim(),
    start_time: startTimeIso,
    end_time: endTimeIso,
    status: 'confirmed',
  };

  let { data: inserted, error: insertError } = await dbClient
    .from('appointments')
    .insert(newRow)
    .select('*')
    .single();

  if (insertError && hasServiceKey) {
    const retry = await authClient
      .from('appointments')
      .insert(newRow)
      .select('*')
      .single();
    inserted = retry.data;
    insertError = retry.error;
  }

  if (insertError || !inserted) {
    console.error('Supabase insertError:', insertError);
    return NextResponse.json(
      {
        error: `No se pudo guardar la reserva: ${
          insertError?.message || 'error desconocido en Supabase'
        }`,
      },
      { status: 500 }
    );
  }

  const { eventId: googleEventId } = await createGoogleCalendarEvent({
    serviceName: service.name,
    clientName,
    clientPhone: String(clientPhone).trim(),
    clientEmail: user.email || '',
    startTimeIso,
    endTimeIso,
  });

  if (googleEventId) {
    await dbClient
      .from('appointments')
      .update({ google_event_id: googleEventId })
      .eq('id', inserted.id);
    inserted.google_event_id = googleEventId;
  }

  const appointmentWithService = {
    ...inserted,
    services: {
      name: service.name,
      price: service.price,
      duration_minutes: service.duration_minutes,
    },
  };

  const originUrl = new URL(req.url).origin;
  const [clientRes, barberRes] = await Promise.all([
    sendConfirmationEmail({
      toEmail: user.email,
      clientName,
      serviceName: service.name,
      servicePrice: service.price,
      startTime: startTimeIso,
      endTime: endTimeIso,
      appointmentId: inserted.id,
      originUrl,
      isReminder: false,
    }),
    sendBarberBookingNotification({
      clientName,
      clientPhone: String(clientPhone).trim(),
      clientEmail: user.email || '',
      serviceName: service.name,
      servicePrice: service.price,
      startTime: startTimeIso,
      originUrl,
      isTest: false,
    }),
  ]);

  return NextResponse.json(
    {
      appointment: appointmentWithService,
      emailSent: clientRes.ok,
      barberNotified: barberRes.ok,
      barberNotifiedTo: BARBER_INFO.notificationEmail,
      barberNotificationError: barberRes.error,
      calendarSynced: Boolean(googleEventId),
    },
    { status: 201 }
  );
}

export async function PATCH(req) {
  const authHeader = req.headers.get('authorization');
  const { authClient, dbClient } = getSupabaseClients(authHeader);

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user || !ADMIN_EMAILS.includes((user.email || '').toLowerCase())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === 'test_notification') {
    const originUrl = new URL(req.url).origin;
    const testRes = await sendBarberBookingNotification({
      clientName: 'Cliente de Prueba',
      clientPhone: '644 720 925',
      clientEmail: user.email || BARBER_INFO.mainEmail,
      serviceName: 'Corte de pelo',
      servicePrice: 10,
      startTime: new Date().toISOString(),
      originUrl,
      isTest: true,
    });

    if (!testRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: testRes.error,
          sentTo: BARBER_INFO.notificationEmail,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      sentTo: BARBER_INFO.notificationEmail,
      messageId: testRes.messageId,
      senderUsed: testRes.senderUsed,
    });
  }

  if (body.action === 'sync_missing_calendar') {
    const nowIso = new Date().toISOString();
    const { data: missingAppts, error: fetchErr } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('status', 'confirmed')
      .is('google_event_id', null)
      .gt('end_time', nowIso)
      .order('start_time', { ascending: true });

    if (fetchErr) {
      return NextResponse.json(
        { error: 'Error consultando citas pendientes de calendario.' },
        { status: 500 }
      );
    }

    let syncedCount = 0;
    let lastError = null;

    for (const appt of missingAppts || []) {
      const { eventId, error } = await createGoogleCalendarEvent({
        serviceName: appt.services?.name || 'Barbería',
        clientName: appt.client_name,
        clientPhone: appt.client_phone,
        clientEmail: appt.client_email || '',
        startTimeIso: appt.start_time,
        endTimeIso: appt.end_time,
      });

      if (eventId) {
        await dbClient
          .from('appointments')
          .update({ google_event_id: eventId })
          .eq('id', appt.id);
        syncedCount += 1;
      } else if (error) {
        lastError = error;
      }
    }

    return NextResponse.json({
      ok: true,
      syncedCount,
      totalChecked: (missingAppts || []).length,
      errorDetail: lastError,
    });
  }

  if (body.action === 'remind_tomorrow_all') {
    const nowIso = new Date().toISOString();
    const tomorrowStr = getMadridTomorrowDateStr();
    const originUrl = new URL(req.url).origin;

    const { data: upcoming, error: fetchErr } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('status', 'confirmed')
      .gt('end_time', nowIso)
      .order('start_time', { ascending: true });

    if (fetchErr) {
      return NextResponse.json(
        { error: 'Error consultando las citas de mañana.' },
        { status: 500 }
      );
    }

    const tomorrowAppts = (upcoming || []).filter(
      (appt) => getMadridDateStr(new Date(appt.start_time)) === tomorrowStr
    );

    if (tomorrowAppts.length === 0) {
      return NextResponse.json({
        ok: true,
        sentCount: 0,
        totalTomorrow: 0,
      });
    }

    const pendingAppts = tomorrowAppts.filter((a) => !a.reminder_sent);
    const targets = pendingAppts.length > 0 ? pendingAppts : tomorrowAppts;

    let sentCount = 0;

    for (const appt of targets) {
      if (appt.client_email) {
        const sent = await sendConfirmationEmail({
          toEmail: appt.client_email,
          clientName: appt.client_name,
          serviceName: appt.services?.name || 'Barbería',
          servicePrice: appt.services?.price,
          startTime: appt.start_time,
          endTime: appt.end_time,
          appointmentId: appt.id,
          originUrl,
          isReminder: true,
        });
        if (sent.ok) {
          sentCount += 1;
        }
      }

      await dbClient
        .from('appointments')
        .update({ reminder_sent: true })
        .eq('id', appt.id);
    }

    return NextResponse.json({
      ok: true,
      sentCount,
      totalTomorrow: tomorrowAppts.length,
    });
  }

  if (body.action === 'reschedule') {
    const { appointmentId, newDate, newTime } = body;
    if (!appointmentId || !newDate || !newTime) {
      return NextResponse.json({ error: 'Faltan fecha u hora nueva.' }, { status: 400 });
    }

    const { data: currentAppt } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('id', appointmentId)
      .single();

    if (!currentAppt) {
      return NextResponse.json({ error: 'Cita no encontrada.' }, { status: 404 });
    }

    const newStartIso = madridLocalToUtcIso(newDate, newTime);
    const durationMins = Number(currentAppt.services?.duration_minutes) || 45;
    const newEndIso = new Date(
      new Date(newStartIso).getTime() + durationMins * 60000
    ).toISOString();

    const updatedGoogleEventId = await updateGoogleCalendarEvent({
      eventId: currentAppt.google_event_id,
      serviceName: currentAppt.services?.name || 'Barbería',
      clientName: currentAppt.client_name,
      clientPhone: currentAppt.client_phone,
      clientEmail: currentAppt.client_email || '',
      startTimeIso: newStartIso,
      endTimeIso: newEndIso,
    });

    const { data: updated, error: updateErr } = await dbClient
      .from('appointments')
      .update({
        start_time: newStartIso,
        end_time: newEndIso,
        rescheduled_by_barber: true,
        previous_start_time: currentAppt.start_time,
        status: 'confirmed',
        ...(updatedGoogleEventId ? { google_event_id: updatedGoogleEventId } : {}),
      })
      .eq('id', appointmentId)
      .select('*, services(name, price, duration_minutes)')
      .single();

    if (updateErr) {
      return NextResponse.json({ error: 'Error al reprogramar la cita.' }, { status: 500 });
    }

    return NextResponse.json({ appointment: updated });
  }

  if (body.appointmentId) {
    await dbClient
      .from('appointments')
      .update({ cancelled_by: 'client_seen' })
      .eq('id', body.appointmentId);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const by = searchParams.get('by');

  const authHeader = req.headers.get('authorization');
  const { authClient, dbClient } = getSupabaseClients(authHeader);

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user || !id) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  const isAdmin = ADMIN_EMAILS.includes((user.email || '').toLowerCase());

  const { data: existingAppt } = await dbClient
    .from('appointments')
    .select('id, user_id, google_event_id')
    .eq('id', id)
    .single();

  if (!existingAppt) {
    return NextResponse.json({ error: 'Cita no encontrada.' }, { status: 404 });
  }

  if (by === 'barber' && isAdmin) {
    await dbClient
      .from('appointments')
      .update({ status: 'cancelled', cancelled_by: 'barber' })
      .eq('id', id);
    await deleteGoogleCalendarEvent(existingAppt.google_event_id);
  } else if (existingAppt.user_id === user.id) {
    await dbClient
      .from('appointments')
      .update({ status: 'cancelled', cancelled_by: 'client' })
      .eq('id', id)
      .eq('user_id', user.id);
    await deleteGoogleCalendarEvent(existingAppt.google_event_id);
  } else {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
