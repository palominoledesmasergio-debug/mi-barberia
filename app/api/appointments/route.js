import { NextResponse } from 'next/server';
import {
  SLOT_DURATION_MINUTES,
  getDaySlots,
  madridToUtc,
  getSupabaseAdmin,
  getGoogleCalendar,
} from '../../../lib/schedule';

export const dynamic = 'force-dynamic';

async function getUserFromRequest(request, supabase) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.replace('Bearer ', '').trim();
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

// Listar citas pendientes del cliente (y todas si entra el barbero)
export async function GET(request) {
  const supabase = getSupabaseAdmin();
  const user = await getUserFromRequest(request, supabase);
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const nowIso = new Date().toISOString();

  const { data: myAppointments } = await supabase
    .from('appointments')
    .select('*, services(name, price, duration_minutes)')
    .eq('user_id', user.id)
    .eq('status', 'confirmed')
    .gte('end_time', nowIso)
    .order('start_time', { ascending: true });

  const isBarber =
    user.email?.toLowerCase() === process.env.GOOGLE_CALENDAR_ID?.toLowerCase();

  let allAppointments = [];
  if (isBarber) {
    const { data } = await supabase
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('status', 'confirmed')
      .gte('end_time', nowIso)
      .order('start_time', { ascending: true });
    allAppointments = data || [];
  }

  return NextResponse.json({
    appointments: myAppointments || [],
    isBarber,
    allAppointments,
  });
}

// Crear nueva reserva
export async function POST(request) {
  const supabase = getSupabaseAdmin();
  const user = await getUserFromRequest(request, supabase);
  if (!user) {
    return NextResponse.json({ error: 'Inicia sesión primero' }, { status: 401 });
  }

  const body = await request.json();
  const { serviceId, date, time, clientPhone } = body;

  const validSlots = getDaySlots(date);
  if (!validSlots.includes(time)) {
    return NextResponse.json({ error: 'Horario no válido' }, { status: 400 });
  }

  const { data: service } = await supabase
    .from('services')
    .select('*')
    .eq('id', serviceId)
    .single();

  if (!service) {
    return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
  }

  const slotStart = madridToUtc(date, time);
  const slotEnd = new Date(slotStart.getTime() + SLOT_DURATION_MINUTES * 60 * 1000);

  // Verificar que nadie reservó ese hueco hace un segundo
  const { data: conflicts } = await supabase
    .from('appointments')
    .select('id')
    .eq('status', 'confirmed')
    .lt('start_time', slotEnd.toISOString())
    .gt('end_time', slotStart.toISOString());

  if (conflicts && conflicts.length > 0) {
    return NextResponse.json(
      { error: 'Ese hueco acaba de ocuparse. Elige otro.' },
      { status: 409 }
    );
  }

  const clientName =
    user.user_metadata?.full_name || user.email.split('@')[0];

  // Guardar evento en tu Google Calendar
  let googleEventId = null;
  try {
    const calendar = getGoogleCalendar();
    const createdEvent = await calendar.events.insert({
      calendarId: process.env.GOOGLE_CALENDAR_ID,
      requestBody: {
        summary: `✂️ ${service.name} - ${clientName}`,
        description: `Cliente: ${clientName}\nEmail: ${user.email}\nTeléfono / IG: ${clientPhone || 'No indicado'}\nServicio: ${service.name} (${service.price} €)`,
        start: {
          dateTime: slotStart.toISOString(),
          timeZone: 'Europe/Madrid',
        },
        end: {
          dateTime: slotEnd.toISOString(),
          timeZone: 'Europe/Madrid',
        },
      },
    });
    googleEventId = createdEvent.data.id;
  } catch (err) {
    console.error('Error creando evento en Google Calendar:', err.message);
  }

  // Guardar cita en Supabase
  const { data: inserted, error: insertError } = await supabase
    .from('appointments')
    .insert({
      user_id: user.id,
      client_name: clientName,
      client_email: user.email,
      client_phone: clientPhone || '',
      service_id: service.id,
      start_time: slotStart.toISOString(),
      end_time: slotEnd.toISOString(),
      google_event_id: googleEventId,
      status: 'confirmed',
    })
    .select('*, services(name, price, duration_minutes)')
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({ appointment: inserted });
}

// Cancelar cita existente
export async function DELETE(request) {
  const supabase = getSupabaseAdmin();
  const user = await getUserFromRequest(request, supabase);
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  const { data: appt } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', id)
    .single();

  if (!appt) {
    return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 });
  }

  const isBarber =
    user.email?.toLowerCase() === process.env.GOOGLE_CALENDAR_ID?.toLowerCase();

  if (appt.user_id !== user.id && !isBarber) {
    return NextResponse.json({ error: 'No tienes permiso' }, { status: 403 });
  }

  if (appt.google_event_id) {
    try {
      const calendar = getGoogleCalendar();
      await calendar.events.delete({
        calendarId: process.env.GOOGLE_CALENDAR_ID,
        eventId: appt.google_event_id,
      });
    } catch (err) {
      console.error('Error borrando de Google Calendar:', err.message);
    }
  }

  await supabase
    .from('appointments')
    .update({ status: 'cancelled' })
    .eq('id', id);

  return NextResponse.json({ ok: true });
}
