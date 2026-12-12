'use client';

import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function getUpcomingWorkDays() {
  const days = [];
  const cursor = new Date();
  for (let i = 0; i < 45 && days.length < 8; i++) {
    const d = new Date(cursor);
    d.setDate(cursor.getDate() + i);
    const dow = d.getDay();
    if (dow === 5 || dow === 6) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const iso = `${year}-${month}-${day}`;
      const label = d.toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      });
      days.push({
        iso,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        hours: dow === 5 ? '16:15 – 20:00' : '10:00 – 13:45',
      });
    }
  }
  return days;
}

function formatApptDateTime(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString('es-ES', {
    timeZone: 'Europe/Madrid',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const startHour = start.toLocaleTimeString('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
  });
  const endHour = end.toLocaleTimeString('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
  });
  return {
    dateLabel: datePart.charAt(0).toUpperCase() + datePart.slice(1),
    timeLabel: `${startHour} - ${endHour}`,
  };
}

function getGoogleCalendarLink(appt) {
  const toGCal = (iso) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const title = encodeURIComponent(
    `Cita Barbería: ${appt.services?.name || 'Corte'}`
  );
  const details = encodeURIComponent('Reserva confirmada en la barbería.');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${toGCal(
    appt.start_time
  )}/${toGCal(appt.end_time)}&details=${details}`;
}

function downloadIcsFile(appt) {
  const toIcs = (iso) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    `DTSTART:${toIcs(appt.start_time)}`,
    `DTEND:${toIcs(appt.end_time)}`,
    `SUMMARY:Cita Barbería - ${appt.services?.name || 'Corte'}`,
    'DESCRIPTION:Reserva confirmada en la barbería',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cita-barberia.ics';
  a.click();
  URL.revokeObjectURL(url);
}

export default function HomePage() {
  const workDays = useMemo(() => getUpcomingWorkDays(), []);
  const [session, setSession] = useState(null);
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(workDays[0]?.iso || '');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const [myAppointments, setMyAppointments] = useState([]);
  const [isBarber, setIsBarber] = useState(false);
  const [allAppointments, setAllAppointments] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_e, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    supabase
      .from('services')
      .select('*')
      .eq('active', true)
      .order('price', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setServices(data);
          setSelectedService(data[0].id);
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    setLoadingSlots(true);
    setSelectedTime('');
    fetch(`/api/availability?date=${selectedDate}`)
      .then((res) => res.json())
      .then((data) => {
        setAvailableSlots(data.slots || []);
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedDate]);

  const loadAppointments = async (currentSession) => {
    if (!currentSession) {
      setMyAppointments([]);
      setIsBarber(false);
      setAllAppointments([]);
      return;
    }
    const res = await fetch('/api/appointments', {
      headers: {
        Authorization: `Bearer ${currentSession.access_token}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      setMyAppointments(data.appointments || []);
      setIsBarber(Boolean(data.isBarber));
      setAllAppointments(data.allAppointments || []);
    }
  };

  useEffect(() => {
    loadAppointments(session);
  }, [session]);

  const handleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!session) return handleLogin();
    if (!selectedService || !selectedDate || !selectedTime) return;

    setSubmitting(true);
    setMessage(null);

    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        serviceId: selectedService,
        date: selectedDate,
        time: selectedTime,
        clientPhone,
      }),
    });

    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setMessage({ type: 'error', text: data.error || 'Error al reservar' });
      return;
    }

    setMessage({
      type: 'success',
      text: '¡Cita confirmada! Ya está guardada en la agenda. Puedes añadirla a tu calendario abajo.',
    });
    setSelectedTime('');
    await loadAppointments(session);

    const availRes = await fetch(`/api/availability?date=${selectedDate}`);
    const availData = await availRes.json();
    setAvailableSlots(availData.slots || []);
  };

  const handleCancel = async (id) => {
    if (!confirm('¿Seguro que quieres cancelar esta cita?')) return;
    const res = await fetch(`/api/appointments?id=${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    if (res.ok) {
      setMessage({ type: 'success', text: 'Cita cancelada y hueco liberado.' });
      await loadAppointments(session);
      const availRes = await fetch(`/api/availability?date=${selectedDate}`);
      const availData = await availRes.json();
      setAvailableSlots(availData.slots || []);
    }
  };

  return (
    <main className="container">
      <header className="header">
        <div className="brand">
          <h1>✂️ Barbería</h1>
          <p>Viernes 16:15–20:00 · Sábados 10:00–13:45</p>
        </div>
        {session ? (
          <button onClick={handleLogout} className="btn btn-outline">
            Salir ({session.user.email.split('@')[0]})
          </button>
        ) : (
          <button onClick={handleLogin} className="btn btn-google">
            Entrar con Google
          </button>
        )}
      </header>

      {message && (
        <div
          className={`alert ${
            message.type === 'success' ? 'alert-success' : 'alert-error'
          }`}
        >
          {message.text}
        </div>
      )}

      {!session ? (
        <section className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
          <h2>Reserva tu cita en 30 segundos</h2>
          <p style={{ color: '#a1a1aa', marginBottom: '20px' }}>
            Inicia sesión con tu cuenta de Google para ver los huecos libres, pedir cita y gestionar tus reservas pendientes.
          </p>
          <button onClick={handleLogin} className="btn btn-google">
            Continuar con Google
          </button>
        </section>
      ) : (
        <>
          <form onSubmit={handleBook} className="card">
            <h2>1. Elige tu servicio</h2>
            <div className="grid-options">
              {services.map((srv) => (
                <button
                  type="button"
                  key={srv.id}
                  onClick={() => setSelectedService(srv.id)}
                  className={`option-btn ${
                    selectedService === srv.id ? 'selected' : ''
                  }`}
                >
                  <span className="option-title">{srv.name}</span>
                  <span className="option-sub">
                    {srv.price} € · 45 min
                  </span>
                </button>
              ))}
            </div>

            <h2>2. Elige día (Viernes o Sábado)</h2>
            <div className="grid-options">
              {workDays.map((day) => (
                <button
                  type="button"
                  key={day.iso}
                  onClick={() => setSelectedDate(day.iso)}
                  className={`option-btn ${
                    selectedDate === day.iso ? 'selected' : ''
                  }`}
                >
                  <span className="option-title">{day.label}</span>
                  <span className="option-sub">{day.hours}</span>
                </button>
              ))}
            </div>

            <h2>3. Elige hora libre</h2>
            {loadingSlots ? (
              <p style={{ color: '#a1a1aa', marginBottom: '16px' }}>
                Comprobando huecos disponibles...
              </p>
            ) : availableSlots.length === 0 ? (
              <p style={{ color: '#f87171', marginBottom: '16px' }}>
                No quedan huecos libres para este día. Prueba otro viernes o sábado.
              </p>
            ) : (
              <div className="slots-grid">
                {availableSlots.map((slot) => (
                  <button
                    type="button"
                    key={slot}
                    onClick={() => setSelectedTime(slot)}
                    className={`slot-btn ${
                      selectedTime === slot ? 'selected' : ''
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}

            <h2>4. Tu teléfono o Instagram (opcional)</h2>
            <input
              type="text"
              className="input"
              placeholder="Ej: 612 345 678 o @tu_usuario"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
            />

            <button
              type="submit"
              disabled={!selectedTime || submitting}
              className="btn btn-primary"
            >
              {submitting
                ? 'Reservando...'
                : selectedTime
                ? `Confirmar cita a las ${selectedTime}`
                : 'Selecciona una hora arriba'}
            </button>
          </form>

          <section className="card">
            <h2>Mis citas pendientes</h2>
            {myAppointments.length === 0 ? (
              <p style={{ color: '#a1a1aa' }}>
                No tienes ninguna cita pendiente ahora mismo.
              </p>
            ) : (
              myAppointments.map((appt) => {
                const { dateLabel, timeLabel } = formatApptDateTime(
                  appt.start_time,
                  appt.end_time
                );
                return (
                  <div key={appt.id} className="appt-item">
                    <strong>{appt.services?.name}</strong> ({appt.services?.price} €)
                    <div style={{ color: '#fbbf24', fontSize: '0.92rem', marginTop: '4px' }}>
                      {dateLabel} · {timeLabel}
                    </div>
                    <div className="appt-actions">
                      <a
                        href={getGoogleCalendarLink(appt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline"
                      >
                        + Google Calendar
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(appt)}
                        className="btn btn-outline"
                      >
                        + Calendario iPhone (.ics)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(appt.id)}
                        className="btn btn-danger"
                      >
                        Cancelar cita
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>

          {isBarber && (
            <section className="card" style={{ borderColor: '#fbbf24' }}>
              <h2>Agenda del Barbero (Todas las reservas)</h2>
              {allAppointments.length === 0 ? (
                <p style={{ color: '#a1a1aa' }}>No hay citas futuras reservadas.</p>
              ) : (
                allAppointments.map((appt) => {
                  const { dateLabel, timeLabel } = formatApptDateTime(
                    appt.start_time,
                    appt.end_time
                  );
                  return (
                    <div key={appt.id} className="appt-item">
                      <strong>{appt.client_name}</strong> — {appt.services?.name}
                      <div style={{ color: '#fbbf24', fontSize: '0.9rem', marginTop: '2px' }}>
                        {dateLabel} · {timeLabel}
                      </div>
                      <div style={{ color: '#a1a1aa', fontSize: '0.85rem', marginTop: '2px' }}>
                        Contacto: {appt.client_phone || appt.client_email}
                      </div>
                      <div className="appt-actions">
                        <button
                          type="button"
                          onClick={() => handleCancel(appt.id)}
                          className="btn btn-danger"
                        >
                          Anular cita
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
