import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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

// Leer horario activo (público para clientes y barbero)
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('barber_settings')
      .select('*')
      .eq('id', 'default')
      .single();

    if (error || !data) {
      return NextResponse.json({
        weekly_schedule: DEFAULT_WEEKLY_SCHEDULE,
        date_overrides: [],
      });
    }

    return NextResponse.json({
      weekly_schedule: data.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE,
      date_overrides: Array.isArray(data.date_overrides) ? data.date_overrides : [],
    });
  } catch {
    return NextResponse.json({
      weekly_schedule: DEFAULT_WEEKLY_SCHEDULE,
      date_overrides: [],
    });
  }
}

// Guardar cambios de horario y días extra (solo barbero)
export async function POST(request) {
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
    const weekly_schedule = body.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE;
    const date_overrides = Array.isArray(body.date_overrides) ? body.date_overrides : [];

    const { error } = await supabaseAdmin.from('barber_settings').upsert({
      id: 'default',
      weekly_schedule,
      date_overrides,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json({ error: 'No se pudo guardar el horario.' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Error interno guardando horarios.' }, { status: 500 });
  }
}
