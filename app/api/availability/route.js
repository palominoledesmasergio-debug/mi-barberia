import { NextResponse } from 'next/server';
import {
  SLOT_DURATION_MINUTES,
  getDaySlots,
  madridToUtc,
  getSupabaseAdmin,
  getGoogleCalendar,
} from '../../../lib/schedule';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ slots: [] });
  }

  const baseSlots = getDaySlots(date);
  if (baseSlots.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  const dayStart = madridToUtc(date, '00:00');
  const dayEnd = madridToUtc(date, '23:59');
  const busyRanges = [];

  // 1. Comprobar citas confirmadas en Supabase
  const supabase = getSupabaseAdmin();
  const { data: dbAppointments } = await supabase
    .from('appointments')
    .select('start_time, end_time')
    .eq('status', 'confirmed')
    .lt('start_time', dayEnd.toISOString())
    .gt('end_time', dayStart.toISOString());

  if (dbAppointments) {
    for (const appt of dbAppointments) {
      busyRanges.push({
        start: new Date(appt.start_time).getTime(),
        end: new Date(appt.end_time).getTime(),
      });
    }
  }

  // 2. Comprobar bloqueos o eventos personales en tu Google Calendar
  try {
    const calendar = getGoogleCalendar();
    const eventsRes = await calendar.events.list({
      calendarId: process.env.GOOGLE_CALENDAR_ID,
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      singleEvents: true,
    });

    for (const ev of eventsRes.data.items || []) {
      if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
      const evStart = ev.start?.dateTime
        ? new Date(ev.start.dateTime).getTime()
        : madridToUtc(ev.start.date, '00:00').getTime();
      const evEnd = ev.end?.dateTime
        ? new Date(ev.end.dateTime).getTime()
        : madridToUtc(ev.end.date, '00:00').getTime();

      busyRanges.push({ start: evStart, end: evEnd });
    }
  } catch (err) {
    console.error('Error leyendo Google Calendar:', err.message);
  }

  // 3. Filtrar horas pasadas y horas ocupadas
  const nowBuffer = Date.now() + 5 * 60 * 1000;
  const availableSlots = baseSlots.filter((timeStr) => {
    const slotStart = madridToUtc(date, timeStr).getTime();
    const slotEnd = slotStart + SLOT_DURATION_MINUTES * 60 * 1000;

    if (slotStart <= nowBuffer) return false;

    const isOccupied = busyRanges.some(
      (busy) => slotStart < busy.end && slotEnd > busy.start
    );
    return !isOccupied;
  });

  return NextResponse.json({ slots: availableSlots });
}
