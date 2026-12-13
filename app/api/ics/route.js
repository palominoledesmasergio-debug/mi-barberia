import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const BARBER_INFO = {
  brandName: 'SERGIO BARBER',
  address: 'Alcalá la Real, Jaén (23680)',
};

function getDbClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return createClient(url, serviceKey || anonKey);
}

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsUtc(isoString) {
  return new Date(isoString)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function buildIcsCalendar({ calendarName, appointments, isBarberFeed = false }) {
  const nowStamp = formatIcsUtc(new Date().toISOString());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SERGIO BARBER//Agenda Citas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Europe/Madrid',
    'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
    'X-PUBLISHED-TTL:PT15M',
  ];

  for (const appt of appointments) {
    const startUtc = formatIcsUtc(appt.start_time);
    const endIso =
      appt.end_time ||
      new Date(new Date(appt.start_time).getTime() + 45 * 60000).toISOString();
    const endUtc = formatIcsUtc(endIso);

    const serviceName = appt.services?.name || 'Barbería';
    const summary = isBarberFeed
      ? `${serviceName} · ${appt.client_name}`
      : `Cita en ${BARBER_INFO.brandName} · ${serviceName}`;

    const description = isBarberFeed
      ? `Cliente: ${appt.client_name}\nTeléfono: ${appt.client_phone || ''}\nServicio: ${serviceName}`
      : `Reserva confirmada en ${BARBER_INFO.brandName}. Servicio: ${serviceName}.`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:sergio-barber-${appt.id}@mi-barberia`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${startUtc}`,
      `DTEND:${endUtc}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `LOCATION:${escapeIcsText(BARBER_INFO.address)}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT60M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Recordatorio: ${summary}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const userId = searchParams.get('userId');
  const isBarber = searchParams.get('barber') === 'true';

  const dbClient = getDbClient();
  const nowIso = new Date().toISOString();

  if (id) {
    const { data: appt } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('id', id)
      .single();

    if (!appt) {
      return new NextResponse('Cita no encontrada', { status: 404 });
    }

    const icsBody = buildIcsCalendar({
      calendarName: BARBER_INFO.brandName,
      appointments: [appt],
      isBarberFeed: false,
    });

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="cita-sergio-barber.ics"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  if (isBarber) {
    const { data: appts } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('status', 'confirmed')
      .gt('end_time', nowIso)
      .order('start_time', { ascending: true });

    const icsBody = buildIcsCalendar({
      calendarName: `${BARBER_INFO.brandName} · Agenda`,
      appointments: appts || [],
      isBarberFeed: true,
    });

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  if (userId) {
    const { data: appts } = await dbClient
      .from('appointments')
      .select('*, services(name, price, duration_minutes)')
      .eq('user_id', userId)
      .eq('status', 'confirmed')
      .gt('end_time', nowIso)
      .order('start_time', { ascending: true });

    const icsBody = buildIcsCalendar({
      calendarName: `Mis Citas · ${BARBER_INFO.brandName}`,
      appointments: appts || [],
      isBarberFeed: false,
    });

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  return new NextResponse('Parámetros no válidos', { status: 400 });
}
