import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const DEFAULT_WEEKLY_SCHEDULE = {
  '1': { enabled: false, start: '16:15', end: '20:00' },
  '2': { enabled: false, start: '16:15', end: '20:00' },
  '3': { enabled: false, start: '16:15', end: '20:00' },
  '4': { enabled: false, start: '16:15', end: '20:00' },
  '5': { enabled: true, start: '16:15', end: '20:00' },
  '6': { enabled: true, start: '10:00', end: '13:45' },
  '0': { enabled: false, start: '10:00', end: '13:45' },
};

function isAdminEmail(email) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const ownerEmail = (process.env.GOOGLE_CALENDAR_ID || '').trim().toLowerCase();
  return normalized === ownerEmail || normalized === 'sergioo.barber@gmail.com';
}

function getMadridOffset(dateStr) {
  const probe = new Date(`${dateStr}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid',
    timeZoneName: 'shortOffset',
  }).formatToParts(probe);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT+1';
  const match = tzPart.match(/GMT([+-]\d+)/);
  const hours = match ? parseInt(match[1], 10) : 1;
  const sign = hours >= 0 ? '+' : '-';
  const abs = String(Math.abs(hours)).padStart(2, '0');
  return `${sign}${abs}:00`;
}

function getCalendarClient() {
  const privateKey = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_CLIENT_EMAIL,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/calendar'],
  });
  return google.calendar({ version: 'v3', auth });
}

// Comprueba en Supabase si el día está abierto o fue cancelado por el barbero
async function isDateOpenForBooking(dateStr) {
  const probe = new Date(`${dateStr}T12:00:00Z`);
  const dowKey = String(probe.getUTCDay());

  const { data } = await supabaseAdmin
    .from('barber_settings')
    .select('weekly_schedule, date_overrides')
    .eq('id', 'default')
    .single();

  const weekly = data?.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE;
  const overrides = Array.isArray(data?.date_overrides) ? data.date_overrides : [];

  const exactOverride = overrides.find((item) => item && item.date === dateStr);
  if (exactOverride) {
    return exactOverride.enabled !== false;
  }

  return Boolean(weekly[dowKey]?.enabled);
}

// Consultar horas ocupadas O cargar datos del Panel de Barbero (?admin=true)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const isAdminQuery = searchParams.get('admin') === 'true';

    if (isAdminQuery) {
      const authHeader = request.headers.get('authorization');
      if (!authHeader) {
        return NextResponse.json({ isAdmin: false }, { status: 401 });
      }

      const token = authHeader.replace('Bearer ', '');
      const { data: userData } = await supabaseAdmin.auth.getUser(token);
      if (!userData?.user || !isAdminEmail(userData.user.email)) {
        return NextResponse.json({ isAdmin: false }, { status: 403 });
      }

      const nowIso = new Date().toISOString();

      const { data: upcoming } = await supabaseAdmin
        .from('appointments')
        .select('*, services(name, price, duration_minutes)')
        .eq('status', 'confirmed')
        .gte('start_time', nowIso)
        .order('start_time', { ascending: true });

      const { data: clientCancelled } = await supabaseAdmin
        .from('appointments')
        .select('*, services(name, price)')
        .eq('status', 'cancelled')
        .eq('cancelled_by', 'client')
        .eq('admin_seen', false)
        .order('start_time', { ascending: true });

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

    const offset = getMadridOffset(date);
    const dayStart = `${date}T00:00:00${offset}`;
    const dayEnd = `${date}T23:59:59${offset}`;

    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select('start_time')
      .eq('status', 'confirmed')
      .gte('start_time', dayStart)
      .lte('start_time', dayEnd);

    if (error) {
      return NextResponse.json({ bookedSlots: [] });
    }

    const bookedSlots = (data || []).map((row) => {
      const formatter = new Intl.DateTimeFormat('es-ES', {
        timeZone: 'Europe/Madrid',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return formatter.format(new Date(row.start_time));
    });

    return NextResponse.json({ bookedSlots });
  } catch {
    return NextResponse.json({ bookedSlots: [] });
  }
}

// Crear nueva reserva con teléfono obligatorio y validación de día abierto
export async function POST(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Inicia sesión con Google primero.' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'Sesión no válida. Vuelve a entrar con Google.' }, { status: 401 });
    }

    const body = await request.json();
    const { serviceId, date, time, clientPhone } = body;

    const cleanPhone = (clientPhone || '').trim();
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (!cleanPhone || digitsOnly.length < 9) {
      return NextResponse.json(
        { error: 'El número de teléfono es obligatorio (mínimo 9 dígitos).' },
        { status: 400 }
      );
    }

    if (!serviceId || !date || !time) {
      return NextResponse.json({ error: 'Faltan datos de servicio, día u hora.' }, { status: 400 });
    }

    const isOpen = await isDateOpenForBooking(date);
    if (!isOpen) {
      return NextResponse.json(
        { error: 'Este día no está disponible para reservas (cerrado por la barbería).' },
        { status: 400 }
      );
    }

    const { data: service, error: serviceError } = await supabaseAdmin
      .from('services')
      .select('*')
      .eq('id', serviceId)
      .single();

    if (serviceError || !service) {
      return NextResponse.json({ error: 'Servicio no encontrado.' }, { status: 404 });
    }

    const offset = getMadridOffset(date);
    const startIso = `${date}T${time}:00${offset}`;
    const startDate = new Date(startIso);
    const endDate = new Date(startDate.getTime() + (service.duration_minutes || 45) * 60000);

    const { data: existing } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('status', 'confirmed')
      .eq('start_time', startDate.toISOString());

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: 'Esa hora acaba de reservarse. Elige otra disponible.' },
        { status: 409 }
      );
    }

    const clientName =
      userData.user.user_metadata?.full_name ||
      userData.user.email?.split('@')[0] ||
      'Cliente';
    const clientEmail = userData.user.email || '';

    let googleEventId = null;
    try {
      const calendar = getCalendarClient();
      const eventRes = await calendar.events.insert({
        calendarId: process.env.GOOGLE_CALENDAR_ID,
        requestBody: {
          summary: `${service.name} - ${clientName} (${cleanPhone})`,
          description: [
            `Servicio: ${service.name} (${service.price} €)`,
            `Cliente: ${clientName}`,
            `Teléfono: ${cleanPhone}`,
            `Email: ${clientEmail}`,
          ].join('\n'),
          start: {
            dateTime: startDate.toISOString(),
            timeZone: 'Europe/Madrid',
          },
          end: {
            dateTime: endDate.toISOString(),
            timeZone: 'Europe/Madrid',
          },
        },
      });
      googleEventId = eventRes.data.id || null;
    } catch (calErr) {
      console.error('Error Google Calendar:', calErr);
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('appointments')
      .insert({
        user_id: userData.user.id,
        client_name: clientName,
        client_email: clientEmail,
        client_phone: cleanPhone,
        service_id: service.id,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        google_event_id: googleEventId,
        status: 'confirmed',
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: 'No se pudo guardar la cita en la base de datos.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, appointment: inserted });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error interno al procesar la reserva.' }, { status: 500 });
  }
}

// Cancelar cita (por el cliente o por el barbero)
export async function DELETE(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabaseAdmin.auth.getUser(token);
    if (!userData?.user) {
      return NextResponse.json({ error: 'Sesión no válida.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const byParam = searchParams.get('by');
    if (!id) {
      return NextResponse.json({ error: 'ID de cita requerido.' }, { status: 400 });
    }

    const callerIsAdmin = isAdminEmail(userData.user.email);
    const cancelledByBarber = callerIsAdmin && byParam === 'barber';

    let query = supabaseAdmin
      .from('appointments')
      .select('*, services(name)')
      .eq('id', id);

    if (!callerIsAdmin) {
      query = query.eq('user_id', userData.user.id);
    }

    const { data: appt } = await query.single();

    if (!appt) {
      return NextResponse.json({ error: 'Cita no encontrada.' }, { status: 404 });
    }

    const calendar = getCalendarClient();

    if (appt.google_event_id) {
      try {
        await calendar.events.delete({
          calendarId: process.env.GOOGLE_CALENDAR_ID,
          eventId: appt.google_event_id,
        });
      } catch (e) {
        console.error('Error borrando evento de Calendar:', e);
      }
    }

    if (!cancelledByBarber) {
      try {
        const apptDateObj = new Date(appt.start_time);
        const dayFormatted = apptDateObj.toLocaleDateString('es-ES', {
          timeZone: 'Europe/Madrid',
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        });
        const timeFormatted = apptDateObj.toLocaleTimeString('es-ES', {
          timeZone: 'Europe/Madrid',
          hour: '2-digit',
          minute: '2-digit',
        });

        const alertStart = new Date(Date.now() + 60 * 1000);
        const alertEnd = new Date(alertStart.getTime() + 15 * 60000);

        await calendar.events.insert({
          calendarId: process.env.GOOGLE_CALENDAR_ID,
          requestBody: {
            summary: `❌ CITA CANCELADA: ${appt.client_name} (${dayFormatted} ${timeFormatted})`,
            description: `El cliente ${appt.client_name} (Tel: ${appt.client_phone || 'sin teléfono'}) ha cancelado su cita de ${appt.services?.name || 'Barbería'} prevista para el ${dayFormatted} a las ${timeFormatted}.`,
            start: {
              dateTime: alertStart.toISOString(),
              timeZone: 'Europe/Madrid',
            },
            end: {
              dateTime: alertEnd.toISOString(),
              timeZone: 'Europe/Madrid',
            },
            reminders: {
              useDefault: false,
              overrides: [{ method: 'popup', minutes: 0 }],
            },
          },
        });
      } catch (alertErr) {
        console.error('Error creando alerta de cancelación:', alertErr);
      }
    }

    await supabaseAdmin
      .from('appointments')
      .update({
        status: 'cancelled',
        cancelled_by: cancelledByBarber ? 'barber' : 'client',
        admin_seen: cancelledByBarber ? true : false,
      })
      .eq('id', id);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo cancelar la cita.' }, { status: 500 });
  }
}

// Reprogramar cita por el barbero (cualquier día y hora) O marcar cancelación como vista
export async function PATCH(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabaseAdmin.auth.getUser(token);
    if (!userData?.user || !isAdminEmail(userData.user.email)) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const body = await request.json();
    const { appointmentId, action, newDate, newTime } = body;

    if (!appointmentId) {
      return NextResponse.json({ error: 'Falta appointmentId.' }, { status: 400 });
    }

    if (action === 'reschedule') {
      if (!newDate || !newTime) {
        return NextResponse.json(
          { error: 'Selecciona la nueva fecha y hora.' },
          { status: 400 }
        );
      }

      const { data: appt, error: fetchErr } = await supabaseAdmin
        .from('appointments')
        .select('*, services(name, price, duration_minutes)')
        .eq('id', appointmentId)
        .single();

      if (fetchErr || !appt) {
        return NextResponse.json({ error: 'Cita no encontrada.' }, { status: 404 });
      }

      const offset = getMadridOffset(newDate);
      const startIso = `${newDate}T${newTime}:00${offset}`;
      const newStartDate = new Date(startIso);
      const duration = appt.services?.duration_minutes || 45;
      const newEndDate = new Date(newStartDate.getTime() + duration * 60000);

      const { data: conflict } = await supabaseAdmin
        .from('appointments')
        .select('id')
        .eq('status', 'confirmed')
        .eq('start_time', newStartDate.toISOString())
        .neq('id', appointmentId);

      if (conflict && conflict.length > 0) {
        return NextResponse.json(
          { error: 'Ya tienes otra cita confirmada exactamente a esa hora.' },
          { status: 409 }
        );
      }

      let googleEventId = appt.google_event_id;
      try {
        const calendar = getCalendarClient();
        if (googleEventId) {
          await calendar.events.patch({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            eventId: googleEventId,
            requestBody: {
              summary: `${appt.services?.name || 'Barbería'} - ${appt.client_name} (${appt.client_phone || ''})`,
              start: {
                dateTime: newStartDate.toISOString(),
                timeZone: 'Europe/Madrid',
              },
              end: {
                dateTime: newEndDate.toISOString(),
                timeZone: 'Europe/Madrid',
              },
            },
          });
        } else {
          const created = await calendar.events.insert({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            requestBody: {
              summary: `${appt.services?.name || 'Barbería'} - ${appt.client_name} (${appt.client_phone || ''})`,
              start: {
                dateTime: newStartDate.toISOString(),
                timeZone: 'Europe/Madrid',
              },
              end: {
                dateTime: newEndDate.toISOString(),
                timeZone: 'Europe/Madrid',
              },
            },
          });
          googleEventId = created.data.id || null;
        }
      } catch (calErr) {
        console.error('Error actualizando Google Calendar:', calErr);
      }

      const { data: updated, error: updateErr } = await supabaseAdmin
        .from('appointments')
        .update({
          previous_start_time: appt.start_time,
          start_time: newStartDate.toISOString(),
          end_time: newEndDate.toISOString(),
          google_event_id: googleEventId,
          rescheduled_by_barber: true,
          reminder_sent: false,
        })
        .eq('id', appointmentId)
        .select('*, services(name, price, duration_minutes)')
        .single();

      if (updateErr) {
        return NextResponse.json(
          { error: 'No se pudo actualizar la cita en la base de datos.' },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true, appointment: updated });
    }

    await supabaseAdmin
      .from('appointments')
      .update({ admin_seen: true })
      .eq('id', appointmentId);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Error al actualizar la cita.' }, { status: 500 });
  }
}
