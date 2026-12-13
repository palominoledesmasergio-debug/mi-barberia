import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function getTomorrowRangeMadrid() {
  const now = new Date();
  const madridNow = new Date(
    now.toLocaleString('en-US', { timeZone: 'Europe/Madrid' })
  );
  madridNow.setDate(madridNow.getDate() + 1);

  const yyyy = madridNow.getFullYear();
  const mm = String(madridNow.getMonth() + 1).padStart(2, '0');
  const dd = String(madridNow.getDate()).padStart(2, '0');
  const tomorrowStr = `${yyyy}-${mm}-${dd}`;

  const probe = new Date(`${tomorrowStr}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid',
    timeZoneName: 'shortOffset',
  }).formatToParts(probe);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT+1';
  const match = tzPart.match(/GMT([+-]\d+)/);
  const hours = match ? parseInt(match[1], 10) : 1;
  const sign = hours >= 0 ? '+' : '-';
  const abs = String(Math.abs(hours)).padStart(2, '0');
  const offset = `${sign}${abs}:00`;

  return {
    tomorrowStr,
    startIso: `${tomorrowStr}T00:00:00${offset}`,
    endIso: `${tomorrowStr}T23:59:59${offset}`,
  };
}

function formatWhatsAppPhone(rawPhone) {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length === 9) return `34${digits}`;
  return digits;
}

// Consulta las citas de mañana (para el Cron diario o el Panel del Barbero)
export async function GET(request) {
  try {
    const { startIso, endIso, tomorrowStr } = getTomorrowRangeMadrid();

    const { data: appointments, error } = await supabaseAdmin
      .from('appointments')
      .select('*, services(name, price)')
      .eq('status', 'confirmed')
      .gte('start_time', startIso)
      .lte('start_time', endIso)
      .order('start_time', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Si tienes configurada la API oficial de WhatsApp Cloud (Meta), envía los mensajes automáticamente
    const waToken = process.env.WHATSAPP_TOKEN;
    const waPhoneId = process.env.WHATSAPP_PHONE_ID;
    const waTemplate = process.env.WHATSAPP_TEMPLATE_NAME || 'recordatorio_cita';

    let autoSentCount = 0;

    if (waToken && waPhoneId) {
      for (const appt of appointments || []) {
        if (appt.reminder_sent || !appt.client_phone) continue;

        const timeLabel = new Date(appt.start_time).toLocaleTimeString('es-ES', {
          timeZone: 'Europe/Madrid',
          hour: '2-digit',
          minute: '2-digit',
        });

        const toPhone = formatWhatsAppPhone(appt.client_phone);

        const res = await fetch(
          `https://graph.facebook.com/v21.0/${waPhoneId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: toPhone,
              type: 'template',
              template: {
                name: waTemplate,
                language: { code: 'es' },
                components: [
                  {
                    type: 'body',
                    parameters: [
                      { type: 'text', text: appt.client_name || 'Cliente' },
                      { type: 'text', text: timeLabel },
                    ],
                  },
                ],
              },
            }),
          }
        );

        if (res.ok) {
          autoSentCount += 1;
          await supabaseAdmin
            .from('appointments')
            .update({ reminder_sent: true })
            .eq('id', appt.id);
        }
      }
    }

    return NextResponse.json({
      tomorrow: tomorrowStr,
      appointments: appointments || [],
      autoSentCount,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error consultando recordatorios.' }, { status: 500 });
  }
}

// Marca un recordatorio como enviado cuando pulsas el botón en el Panel de Barbero
export async function POST(request) {
  try {
    const { appointmentId } = await request.json();
    if (!appointmentId) {
      return NextResponse.json({ error: 'Falta appointmentId' }, { status: 400 });
    }

    await supabaseAdmin
      .from('appointments')
      .update({ reminder_sent: true })
      .eq('id', appointmentId);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo actualizar.' }, { status: 500 });
  }
}
