import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function formatUtc(iso) {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function buildVEvent(appt, nowStr) {
  const serviceName = appt.services?.name || 'Corte de Barbería';
  const startStr = formatUtc(appt.start_time);
  const endStr = appt.end_time
    ? formatUtc(appt.end_time)
    : formatUtc(new Date(new Date(appt.start_time).getTime() + 45 * 60000).toISOString());

  return [
    'BEGIN:VEVENT',
    `UID:cita-${appt.id}@sergiobarber`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${escapeIcsText(`Cita en SERGIO BARBER - ${serviceName}`)}`,
    `DESCRIPTION:${escapeIcsText(
      'Reserva confirmada en SERGIO BARBER. Si necesitas cancelar o cambiar tu cita, entra en la web o escríbenos por WhatsApp.'
    )}`,
    `LOCATION:${escapeIcsText('Alcalá la Real, Jaén (23680)')}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText('Recordatorio: mañana tienes cita en SERGIO BARBER')}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const appointmentId = searchParams.get('id');
    const userId = searchParams.get('userId');
    const nowStr = formatUtc(new Date().toISOString());

    let eventsLines = [];

    if (appointmentId) {
      const { data: appt } = await supabaseAdmin
        .from('appointments')
        .select('*, services(name)')
        .eq('id', appointmentId)
        .single();

      if (appt) {
        eventsLines = buildVEvent(appt, nowStr);
      }
    } else if (userId) {
      const { data: appts } = await supabaseAdmin
        .from('appointments')
        .select('*, services(name)')
        .eq('user_id', userId)
        .eq('status', 'confirmed')
        .order('start_time', { ascending: true });

      (appts || []).forEach((appt) => {
        eventsLines.push(...buildVEvent(appt, nowStr));
      });
    }

    const calendarLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sergio Barber//Reservas//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Citas SERGIO BARBER',
      'X-WR-TIMEZONE:Europe/Madrid',
      'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
      'X-PUBLISHED-TTL:PT1H',
      ...eventsLines,
      'END:VCALENDAR',
    ];

    const body = calendarLines.join('\r\n');

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="cita-barberia.ics"',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch {
    return new NextResponse('Error generando calendario', { status: 500 });
  }
}
