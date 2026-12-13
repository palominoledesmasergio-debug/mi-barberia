import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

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

// Consultar horas ya ocupadas en una fecha
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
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

// Crear nueva reserva con teléfono obligatorio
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

    // Validación estricta de teléfono obligatorio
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

    // Buscar servicio en Supabase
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

    // Comprobar que la hora no se haya ocupado hace un segundo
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

    // Guardar en Google Calendar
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

    // Guardar en Supabase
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

// Cancelar cita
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
    if (!id) {
      return NextResponse.json({ error: 'ID de cita requerido.' }, { status: 400 });
    }

    const { data: appt } = await supabaseAdmin
      .from('appointments')
      .select('*')
      .eq('id', id)
      .eq('user_id', userData.user.id)
      .single();

    if (!appt) {
      return NextResponse.json({ error: 'Cita no encontrada.' }, { status: 404 });
    }

    if (appt.google_event_id) {
      try {
        const calendar = getCalendarClient();
        await calendar.events.delete({
          calendarId: process.env.GOOGLE_CALENDAR_ID,
          eventId: appt.google_event_id,
        });
      } catch (e) {
        console.error('Error borrando evento de Calendar:', e);
      }
    }

    await supabaseAdmin
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', id);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo cancelar la cita.' }, { status: 500 });
  }
}
