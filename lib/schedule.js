import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';

export const SLOT_DURATION_MINUTES = 45;

// Horario: Viernes (5) de 16:15 a 20:00 | Sábado (6) de 10:00 a 13:45
export function getDaySlots(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();

  if (dayOfWeek === 5) {
    return ['16:15', '17:00', '17:45', '18:30', '19:15'];
  }
  if (dayOfWeek === 6) {
    return ['10:00', '10:45', '11:30', '12:15', '13:00'];
  }
  return [];
}

// Convierte una fecha y hora de España (Europe/Madrid) a objeto Date UTC exacto
export function madridToUtc(dateStr, timeStr) {
  const approxUtc = new Date(`${dateStr}T${timeStr}:00Z`);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(approxUtc).map((p) => [p.type, p.value])
  );
  const hour = parts.hour === '24' ? '00' : parts.hour;
  const madridAsUtc = Date.parse(
    `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}:${parts.second}Z`
  );
  const offsetMs = madridAsUtc - approxUtc.getTime();
  return new Date(approxUtc.getTime() - offsetMs);
}

export function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getGoogleCalendar() {
  const rawKey = process.env.GOOGLE_PRIVATE_KEY || '';
  const privateKey = rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_CLIENT_EMAIL,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/calendar'],
  });
  return google.calendar({ version: 'v3', auth });
}
