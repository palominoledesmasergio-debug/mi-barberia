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
  const extraAdmins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return (
    normalized === 'sergioo.barber@gmail.com' ||
    normalized === ownerEmail ||
    extraAdmins.includes(normalized)
  );
}

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('barber_settings')
      .select('weekly_schedule, date_overrides')
      .limit(1)
      .maybeSingle();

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

export async function POST(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user || !isAdminEmail(userData.user.email)) {
      return NextResponse.json(
        { error: 'Acceso denegado: tu cuenta no tiene permisos de barbero.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const weekly_schedule = body.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE;
    const date_overrides = Array.isArray(body.date_overrides) ? body.date_overrides : [];

    // Guardamos usando id = 'default'
    let { error } = await supabaseAdmin.from('barber_settings').upsert(
      {
        id: 'default',
        weekly_schedule,
        date_overrides,
      },
      { onConflict: 'id' }
    );

    // Si la tabla en Supabase se creó con id numérico en vez de texto, usamos id = 1
    if (error && error.code === '22P02') {
      const retry = await supabaseAdmin.from('barber_settings').upsert(
        {
          id: 1,
          weekly_schedule,
          date_overrides,
        },
        { onConflict: 'id' }
      );
      error = retry.error;
    }

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json(
          {
            error:
              'Falta crear la tabla barber_settings en Supabase. Ejecuta el SQL de 5 líneas en SQL Editor.',
          },
          { status: 500 }
        );
      }
      return NextResponse.json(
        { error: `Error de Supabase al guardar: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: `Error interno: ${err?.message || 'desconocido'}` },
      { status: 500 }
    );
  }
}
