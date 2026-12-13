'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

// =========================================================================
// EDITA AQUÍ TUS DATOS DE CONTACTO, CORREO DE ADMIN Y FOTOS
// =========================================================================
const BARBER_CONFIG = {
  brandName: 'SERGIO BARBER',
  city: 'Alcalá la Real, Jaén',
  address: 'Alcalá la Real, Jaén (23680)',
  email: 'sergiobarber1207@gmail.com',
  // Pon aquí tu correo Gmail con el que inicias sesión para ver tu Panel de Barbero:
  adminEmails: ['palominoledesmasergio@gmail.com'],
  phoneDisplay: '+34 644 720 925', // Cambia por tu teléfono real
  whatsappNumber: '34644720925',   // Tu teléfono con 34 delante, sin espacios ni +
  instagramHandle: 'sergioo_baarber',
  instagramUrl: 'https://instagram.com/sergioo_baarber',
  photos: {
    hero: '/images/hero.jpg',
    heroFallback:
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1800&q=80',
    showcase: '/images/local.jpg',
    showcaseFallback:
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1000&q=80',
    gallery: [
      {
        title: 'Corte Clásico & Textura',
        subtitle: '10,00 € · 45 MIN',
        src: '/images/corte-1.jpg',
        fallback:
          'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Corte + Perfilado de Barba',
        subtitle: '13,00 € · 45 MIN',
        src: '/images/corte-2.jpg',
        fallback:
          'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Degradado Skin Fade',
        subtitle: '10,00 € · 45 MIN',
        src: '/images/corte-3.jpg',
        fallback:
          'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Nuestro Salón',
        subtitle: 'ALCALÁ LA REAL',
        src: '/images/corte-4.jpg',
        fallback:
          'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },
};

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const FRIDAY_SLOTS = ['16:15', '17:00', '17:45', '18:30', '19:15'];
const SATURDAY_SLOTS = ['10:00', '10:45', '11:30', '12:15', '13:00'];

function getUpcomingOpenDays() {
  const days = [];
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);

  while (days.length < 8) {
    const dow = cursor.getDay();
    if (dow === 5 || dow === 6) {
      const yyyy = cursor.getFullYear();
      const mm = String(cursor.getMonth() + 1).padStart(2, '0');
      const dd = String(cursor.getDate()).padStart(2, '0');
      const isoDate = `${yyyy}-${mm}-${dd}`;
      const label = cursor.toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      });
      days.push({
        isoDate,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        hoursLabel: dow === 5 ? '16:15 – 20:00' : '10:00 – 13:45',
        slots: dow === 5 ? FRIDAY_SLOTS : SATURDAY_SLOTS,
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function buildGoogleCalendarUrl({ serviceName, startTime, endTime }) {
  const formatUtc = (iso) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const startStr = formatUtc(startTime);
  const endStr = endTime
    ? formatUtc(endTime)
    : formatUtc(new Date(new Date(startTime).getTime() + 45 * 60000).toISOString());

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cita en ${BARBER_CONFIG.brandName} · ${serviceName}`,
    dates: `${startStr}/${endStr}`,
    details: `Reserva confirmada en ${BARBER_CONFIG.brandName}. Si necesitas cancelar tu cita, entra en la web o escríbenos por WhatsApp.`,
    location: BARBER_CONFIG.address,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// Genera y abre el evento .ics compatible con Apple Calendar (iPhone / Mac)
function downloadAppleCalendarEvent({ appointmentId, serviceName, startTime, endTime }) {
  const formatUtc = (iso) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const nowStr = formatUtc(new Date().toISOString());
  const startStr = formatUtc(startTime);
  const endStr = endTime
    ? formatUtc(endTime)
    : formatUtc(new Date(new Date(startTime).getTime() + 45 * 60000).toISOString());

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sergio Barber//Reservas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:cita-${appointmentId || Date.now()}@sergiobarber`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:Cita en ${BARBER_CONFIG.brandName} - ${serviceName}`,
    `DESCRIPTION:Reserva confirmada en ${BARBER_CONFIG.brandName}. Si necesitas cancelar tu cita, entra en la web o escríbenos por WhatsApp.`,
    `LOCATION:${BARBER_CONFIG.address}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Recordatorio: mañana tienes cita en ${BARBER_CONFIG.brandName}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'cita-barberia.ics');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatWaPhone(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length === 9 ? `34${digits}` : digits;
}

function isTomorrowMadrid(isoString) {
  const nowMadrid = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' })
  );
  nowMadrid.setDate(nowMadrid.getDate() + 1);
  const tomorrowKey = nowMadrid.toDateString();

  const apptMadrid = new Date(
    new Date(isoString).toLocaleString('en-US', { timeZone: 'Europe/Madrid' })
  );
  return apptMadrid.toDateString() === tomorrowKey;
}

function SmartPhoto({ src, fallback, alt, className, style }) {
  const [imgSrc, setImgSrc] = useState(src);
  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      style={style}
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback);
      }}
    />
  );
}

export default function BarberShopPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [openDays] = useState(() => getUpcomingOpenDays());
  const [selectedDay, setSelectedDay] = useState(() => getUpcomingOpenDays()[0]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [userAppointments, setUserAppointments] = useState([]);

  // Estados exclusivos del Panel de Barbero
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);
  const [adminUpcoming, setAdminUpcoming] = useState([]);
  const [adminClientCancelled, setAdminClientCancelled] = useState([]);
  const [barberCancelledToNotify, setBarberCancelledToNotify] = useState([]);

  const [loadingBooking, setLoadingBooking] = useState(false);
  const [feedback, setFeedback] = useState({
    type: '',
    text: '',
    calendarUrl: '',
    appointmentData: null,
  });

  const isAdmin =
    serverVerifiedAdmin ||
    Boolean(
      session?.user?.email &&
        BARBER_CONFIG.adminEmails
          .map((e) => e.toLowerCase())
          .includes(session.user.email.toLowerCase())
    );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        loadUserAppointments(data.session.user.id);
        loadAdminDashboard(data.session.access_token);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        loadUserAppointments(newSession.user.id);
        loadAdminDashboard(newSession.access_token);
      } else {
        setUserAppointments([]);
        setServerVerifiedAdmin(false);
        setAdminUpcoming([]);
        setAdminClientCancelled([]);
      }
    });

    supabase
      .from('services')
      .select('*')
      .eq('active', true)
      .order('price', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setServices(data);
          setSelectedServiceId(data[0].id);
        }
      });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedDay) return;
    setSelectedTime('');
    refreshBookedSlots(selectedDay.isoDate);
  }, [selectedDay]);

  function refreshBookedSlots(dateIso) {
    fetch(`/api/book?date=${dateIso}`)
      .then((res) => res.json())
      .then((data) => {
        setBookedSlots(data.bookedSlots || []);
      })
      .catch(() => setBookedSlots([]));
  }

  async function loadUserAppointments(userId) {
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from('appointments')
      .select('*, services(name, price)')
      .eq('user_id', userId)
      .gte('start_time', nowIso)
      .order('start_time', { ascending: true });

    const visibleList = (data || []).filter(
      (item) =>
        item.status === 'confirmed' ||
        (item.status === 'cancelled' && item.cancelled_by === 'barber')
    );
    setUserAppointments(visibleList);
  }

  async function loadAdminDashboard(accessToken) {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/book?admin=true', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.isAdmin) {
          setServerVerifiedAdmin(true);
          setAdminUpcoming(data.upcoming || []);
          setAdminClientCancelled(data.clientCancelled || []);
        }
      }
    } catch {
      // No es admin
    }
  }

  async function handleBarberRemindClient(appt) {
    const dateObj = new Date(appt.start_time);
    const dayText = dateObj.toLocaleDateString('es-ES', {
      timeZone: 'Europe/Madrid',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const timeText = dateObj.toLocaleTimeString('es-ES', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
    });

    const whenPhrase = isTomorrowMadrid(appt.start_time)
      ? `mañana (${dayText})`
      : `el próximo ${dayText}`;

    const msg = `Hola ${appt.client_name}, te recuerdo tu cita ${whenPhrase} a las ${timeText} en ${BARBER_CONFIG.brandName} (${appt.services?.name || 'Barbería'}). ¡Nos vemos!`;
    const waUrl = `https://wa.me/${formatWaPhone(appt.client_phone)}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentId: appt.id }),
    });

    if (session) {
      loadAdminDashboard(session.access_token);
    }
  }

  async function handleBarberCancelClient(appt) {
    if (!session) return;
    const confirmed = window.confirm(
      `¿Seguro que quieres cancelar la cita de ${appt.client_name}? El hueco quedará libre en la web.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/book?id=${appt.id}&by=barber`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (res.ok) {
        setBarberCancelledToNotify((prev) => [appt, ...prev]);
        loadAdminDashboard(session.access_token);
        loadUserAppointments(session.user.id);
        if (selectedDay) refreshBookedSlots(selectedDay.isoDate);
      }
    } catch {
      // Silencio
    }
  }

  function handleNotifyClientOfBarberCancellation(appt) {
    const dateObj = new Date(appt.start_time);
    const dayText = dateObj.toLocaleDateString('es-ES', {
      timeZone: 'Europe/Madrid',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const timeText = dateObj.toLocaleTimeString('es-ES', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
    });

    const msg = `Hola ${appt.client_name}, perdona las molestias pero por un imprevisto tengo que cancelar tu cita del ${dayText} a las ${timeText} en ${BARBER_CONFIG.brandName}. Escríbeme por aquí y te busco otro hueco.`;
    const waUrl = `https://wa.me/${formatWaPhone(appt.client_phone)}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  async function handleDismissClientCancellation(appointmentId) {
    if (!session) return;
    try {
      const res = await fetch('/api/book', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ appointmentId }),
      });
      if (res.ok) {
        setAdminClientCancelled((prev) => prev.filter((item) => item.id !== appointmentId));
      }
    } catch {
      // Silencio
    }
  }

  async function handleGoogleLogin() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
    setUserAppointments([]);
    setServerVerifiedAdmin(false);
    setAdminUpcoming([]);
    setAdminClientCancelled([]);
  }

  const digitsCount = clientPhone.replace(/\D/g, '').length;
  const isPhoneValid = digitsCount >= 9;

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '', calendarUrl: '', appointmentData: null });

    if (!session) {
      setFeedback({
        type: 'error',
        text: 'Inicia sesión con Google antes de reservar.',
        calendarUrl: '',
        appointmentData: null,
      });
      return;
    }
    if (!selectedServiceId || !selectedDay || !selectedTime) {
      setFeedback({
        type: 'error',
        text: 'Selecciona servicio, día y hora libre.',
        calendarUrl: '',
        appointmentData: null,
      });
      return;
    }
    if (!isPhoneValid) {
      setFeedback({
        type: 'error',
        text: 'El número de teléfono es obligatorio (mínimo 9 dígitos).',
        calendarUrl: '',
        appointmentData: null,
      });
      return;
    }

    setLoadingBooking(true);
    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          serviceId: selectedServiceId,
          date: selectedDay.isoDate,
          time: selectedTime,
          clientPhone: clientPhone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Error al confirmar la cita.',
          calendarUrl: '',
          appointmentData: null,
        });
      } else {
        const chosenService = services.find((s) => s.id === selectedServiceId);
        const apptPayload = data.appointment
          ? {
              appointmentId: data.appointment.id,
              serviceName: chosenService?.name || 'Barbería',
              startTime: data.appointment.start_time,
              endTime: data.appointment.end_time,
            }
          : null;

        const calendarUrl = apptPayload ? buildGoogleCalendarUrl(apptPayload) : '';

        setFeedback({
          type: 'success',
          text: `Cita confirmada para el ${selectedDay.label} a las ${selectedTime}.`,
          calendarUrl,
          appointmentData: apptPayload,
        });
        setBookedSlots((prev) => [...prev, selectedTime]);
        setSelectedTime('');
        loadUserAppointments(session.user.id);
        loadAdminDashboard(session.access_token);
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Error de conexión al reservar.',
        calendarUrl: '',
        appointmentData: null,
      });
    } finally {
      setLoadingBooking(false);
    }
  }

  async function handleCancelOwnAppointment(id) {
    if (!session) return;
    try {
      const res = await fetch(`/api/book?id=${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (res.ok) {
        loadUserAppointments(session.user.id);
        loadAdminDashboard(session.access_token);
        if (selectedDay) refreshBookedSlots(selectedDay.isoDate);
      }
    } catch {
      // Silencio
    }
  }

  return (
    <div>
      {/* 1. TOP NAVIGATION (#000000, height 80px) */}
      <header className="top-nav">
        <div className="container-heritage top-nav-inner">
          <a href="#" className="font-brand" style={{ fontSize: '28px', textDecoration: 'none' }}>
            {BARBER_CONFIG.brandName}
          </a>

          <nav className="nav-links-desktop">
            <a href="#servicios" className="nav-link">
              Servicios
            </a>
            <a href="#galeria" className="nav-link">
              Galería
            </a>
            <a href="#reservar" className="nav-link">
              {isAdmin ? 'Panel Barbero' : 'Reservar Cita'}
            </a>
            <a href="#contacto" className="nav-link">
              Ubicación
            </a>
          </nav>

          <div className="nav-cta-desktop">
            <a href="#reservar" className="btn-primary" style={{ padding: '12px 24px' }}>
              {isAdmin ? 'Gestionar Citas' : 'Pedir Cita'}
            </a>
          </div>

          <button
            type="button"
            aria-label="Abrir menú"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <svg width="24" height="18" viewBox="0 0 24 18" fill="none">
              <line x1="0" y1="1.5" x2="24" y2="1.5" stroke="#FFFFFF" strokeWidth="2.2" />
              <line x1="0" y1="9" x2="24" y2="9" stroke="#FFFFFF" strokeWidth="2.2" />
              <line x1="0" y1="16.5" x2="24" y2="16.5" stroke="#FFFFFF" strokeWidth="2.2" />
            </svg>
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            style={{
              backgroundColor: '#000000',
              borderTop: '1px solid #2A2A2A',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              textAlign: 'center',
            }}
          >
            <a href="#servicios" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              Servicios
            </a>
            <a href="#galeria" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              Galería
            </a>
            <a href="#reservar" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              {isAdmin ? 'Panel Barbero' : 'Reservar Cita'}
            </a>
            <a href="#contacto" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              Ubicación
            </a>
            <a href="#reservar" className="btn-primary" onClick={() => setMobileMenuOpen(false)}>
              {isAdmin ? 'Gestionar Citas' : 'Pedir Cita'}
            </a>
          </div>
        )}
      </header>

      {/* 2. FULL-BLEED HERO */}
      <section
        style={{
          position: 'relative',
          minHeight: '560px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          overflow: 'hidden',
          backgroundColor: '#000000',
        }}
      >
        <SmartPhoto
          src={BARBER_CONFIG.photos.hero}
          fallback={BARBER_CONFIG.photos.heroFallback}
          alt="Interior de la barbería"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 0,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.68) 100%)',
            zIndex: 1,
          }}
        />

        <div
          className="container-heritage"
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <p
            className="font-heading"
            style={{
              fontSize: '14px',
              fontWeight: 600,
              lineHeight: 1.4,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#FFFFFF',
              marginBottom: '12px',
            }}
          >
            {BARBER_CONFIG.city} · Viernes y Sábados
          </p>
          <h1
            className="font-heading"
            style={{
              fontSize: 'clamp(36px, 5vw, 56px)',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
              color: '#FFFFFF',
              maxWidth: '720px',
              marginBottom: '28px',
            }}
          >
            El Arte Clásico del Corte Masculino
          </h1>
          <a href="#reservar" className="btn-primary">
            Reservar Mi Cita
          </a>
        </div>
      </section>

      {/* 3. ASYMMETRIC FEATURE SHOWCASE (#141414) */}
      <section id="servicios" className="section-charcoal">
        <div className="container-heritage">
          <div className="section-header-center">
            <h2 className="section-h2">Precisión, estilo y tradición</h2>
            <p className="section-subtitle">
              Cada servicio está pensado al detalle para ofrecerte un acabado limpio,
              personalizado y sin esperas gracias a nuestro sistema de cita previa.
            </p>
          </div>

          <div className="showcase-grid">
            <SmartPhoto
              src={BARBER_CONFIG.photos.showcase}
              fallback={BARBER_CONFIG.photos.showcaseFallback}
              alt="Herramientas y sillón de barbería"
              className="showcase-photo"
            />

            <div className="tiles-subgrid">
              <div className="feature-tile">
                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="6" cy="6" r="3" />
                  <circle cx="6" cy="18" r="3" />
                  <line x1="20" y1="4" x2="8.12" y2="15.88" />
                  <line x1="14.47" y1="14.48" x2="20" y2="20" />
                  <line x1="8.12" y1="8.12" x2="12" y2="12" />
                </svg>
                <h3>Cortes &amp; Degradados</h3>
              </div>

              <div className="feature-tile">
                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 17l10-10a2.828 2.828 0 1 1 4 4L8 21H4v-4z" />
                  <line x1="13" y1="8" x2="17" y2="12" />
                </svg>
                <h3>Arreglo de Barba</h3>
              </div>

              <div className="feature-tile">
                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <polyline points="9 16 11 18 15 14" />
                </svg>
                <h3>Cita Online Sin Esperas</h3>
              </div>

              <div className="feature-tile">
                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15 15" />
                </svg>
                <h3>45 Minutos Dedicados</h3>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. MEDIA CATALOG GRID (#141414) */}
      <section
        id="galeria"
        className="section-charcoal"
        style={{ borderTop: '1px solid #2A2A2A' }}
      >
        <div className="container-heritage">
          <div className="section-header-center">
            <h2 className="section-h2">Galería del salón y estilos</h2>
            <p className="section-subtitle">
              Echa un vistazo a nuestros cortes y al espacio donde trabajamos cada fin de semana.
            </p>
          </div>

          <div className="catalog-grid">
            {BARBER_CONFIG.photos.gallery.map((item, idx) => (
              <div key={idx} className="catalog-card">
                <SmartPhoto
                  src={item.src}
                  fallback={item.fallback}
                  alt={item.title}
                  className="catalog-thumb"
                />
                <h3>{item.title}</h3>
                <p className="catalog-price">{item.subtitle}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. SISTEMA DE RESERVAS Y PANEL DE BARBERO (#141414) */}
      <section
        id="reservar"
        className="section-charcoal"
        style={{ borderTop: '1px solid #2A2A2A' }}
      >
        <div className="container-heritage">
          <div className="section-header-center">
            <h2 className="section-h2">
              {isAdmin ? 'Panel de Gestión & Reservas' : 'Reserva tu cita online'}
            </h2>
            <p className="section-subtitle">
              Viernes de 16:15 a 20:00 · Sábados de 10:00 a 13:45. Elige tu servicio,
              indica tu número de teléfono y guarda la cita en tu calendario de Google o Apple.
            </p>
          </div>

          <div className="booking-box">
            {!session ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <p
                  style={{
                    color: '#CCCCCC',
                    marginBottom: '24px',
                    maxWidth: '460px',
                    marginLeft: 'auto',
                    marginRight: 'auto',
                  }}
                >
                  Identifícate con tu cuenta de Google en un clic para elegir hora y
                  gestionar tus citas pendientes.
                </p>
                <button type="button" onClick={handleGoogleLogin} className="btn-primary">
                  Continuar con Google
                </button>
              </div>
            ) : (
              <div>
                {/* Cabecera de usuario conectado */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    paddingBottom: '20px',
                    marginBottom: '28px',
                    borderBottom: '1px solid #2A2A2A',
                  }}
                >
                  <div>
                    <span style={{ color: '#8E8E8E', fontSize: '13px' }}>Conectado como </span>
                    <strong style={{ color: '#FFFFFF' }}>{session.user.email}</strong>
                    {isAdmin && (
                      <span
                        style={{
                          marginLeft: '10px',
                          backgroundColor: '#B8A36E',
                          color: '#FFFFFF',
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                        }}
                      >
                        Barbero
                      </span>
                    )}
                  </div>
                  <button type="button" onClick={handleLogout} className="btn-outline">
                    Cerrar Sesión
                  </button>
                </div>

                {/* PANEL EXCLUSIVO DEL BARBERO */}
                {isAdmin && (
                  <div
                    style={{
                      backgroundColor: '#141414',
                      border: '1px solid #B8A36E',
                      padding: '24px',
                      marginBottom: '36px',
                    }}
                  >
                    {/* 1. AVISOS DE CLIENTES QUE HAN CANCELADO SU CITA */}
                    {adminClientCancelled.length > 0 && (
                      <div
                        style={{
                          backgroundColor: '#2A1215',
                          border: '1px solid #8B2635',
                          padding: '18px',
                          marginBottom: '24px',
                        }}
                      >
                        <span
                          className="booking-step-label"
                          style={{ color: '#FFFFFF', marginBottom: '12px' }}
                        >
                          Aviso: Clientes que han cancelado su cita ({adminClientCancelled.length})
                        </span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {adminClientCancelled.map((appt) => {
                            const dObj = new Date(appt.start_time);
                            const dStr = dObj.toLocaleDateString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                            });
                            const tStr = dObj.toLocaleTimeString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                            const waMsg = `Hola ${appt.client_name}, he visto que has cancelado tu cita del ${dStr} a las ${tStr} en ${BARBER_CONFIG.brandName}. Si quieres reubicarla otro día, dime por aquí.`;
                            return (
                              <div
                                key={appt.id}
                                style={{
                                  backgroundColor: '#141414',
                                  border: '1px solid #8B2635',
                                  padding: '14px 16px',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '12px',
                                }}
                              >
                                <div>
                                  <strong style={{ color: '#FFFFFF' }}>
                                    {appt.client_name} · {dStr} a las {tStr}
                                  </strong>
                                  <div style={{ fontSize: '13px', color: '#CCCCCC' }}>
                                    {appt.services?.name} · Tel: {appt.client_phone}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                  <a
                                    href={`https://wa.me/${formatWaPhone(
                                      appt.client_phone
                                    )}?text=${encodeURIComponent(waMsg)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-primary"
                                    style={{ padding: '10px 14px' }}
                                  >
                                    Escribir WhatsApp
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => handleDismissClientCancellation(appt.id)}
                                    className="btn-outline"
                                    style={{ padding: '10px 14px' }}
                                  >
                                    Entendido
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 2. AVISO PENDIENTE TRAS CANCELAR TÚ A UN CLIENTE */}
                    {barberCancelledToNotify.length > 0 && (
                      <div
                        style={{
                          backgroundColor: '#1E1E1E',
                          border: '1px solid #B8A36E',
                          padding: '18px',
                          marginBottom: '24px',
                        }}
                      >
                        <span className="booking-step-label" style={{ marginBottom: '10px' }}>
                          Cita cancelada · Avisa al cliente por WhatsApp para que se entere
                        </span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {barberCancelledToNotify.map((appt) => {
                            const dObj = new Date(appt.start_time);
                            const dStr = dObj.toLocaleDateString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                            });
                            const tStr = dObj.toLocaleTimeString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                            return (
                              <div
                                key={appt.id}
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '10px',
                                }}
                              >
                                <span style={{ color: '#FFFFFF', fontSize: '14px' }}>
                                  <strong>{appt.client_name}</strong> ({dStr} · {tStr}) · Tel:{' '}
                                  {appt.client_phone}
                                </span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleNotifyClientOfBarberCancellation(appt)}
                                    className="btn-primary"
                                    style={{ padding: '10px 16px' }}
                                  >
                                    Avisar por WhatsApp
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBarberCancelledToNotify((prev) =>
                                        prev.filter((item) => item.id !== appt.id)
                                      )
                                    }
                                    className="btn-outline"
                                    style={{ padding: '10px 14px' }}
                                  >
                                    Cerrar
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 3. LISTA COMPLETA DE CLIENTES RESERVADOS */}
                    <span className="booking-step-label" style={{ marginBottom: '14px' }}>
                      Agenda de Clientes Reservados ({adminUpcoming.length})
                    </span>

                    {adminUpcoming.length === 0 ? (
                      <p style={{ color: '#8E8E8E', fontSize: '14px' }}>
                        Aún no hay citas futuras reservadas.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {adminUpcoming.map((appt) => {
                          const dateObj = new Date(appt.start_time);
                          const dayLabel = dateObj.toLocaleDateString('es-ES', {
                            timeZone: 'Europe/Madrid',
                            weekday: 'long',
                            day: 'numeric',
                            month: 'short',
                          });
                          const timeLabel = dateObj.toLocaleTimeString('es-ES', {
                            timeZone: 'Europe/Madrid',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          const tomorrowBadge = isTomorrowMadrid(appt.start_time);

                          return (
                            <div
                              key={appt.id}
                              style={{
                                backgroundColor: '#1E1E1E',
                                border: tomorrowBadge
                                  ? '1px solid #B8A36E'
                                  : '1px solid #2A2A2A',
                                padding: '16px',
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '14px',
                              }}
                            >
                              <div>
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    gap: '8px',
                                    marginBottom: '4px',
                                  }}
                                >
                                  <strong style={{ color: '#FFFFFF', fontSize: '16px' }}>
                                    {dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)} ·{' '}
                                    {timeLabel}
                                  </strong>
                                  {tomorrowBadge && (
                                    <span
                                      style={{
                                        backgroundColor: '#B8A36E',
                                        color: '#FFFFFF',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        textTransform: 'uppercase',
                                      }}
                                    >
                                      Mañana
                                    </span>
                                  )}
                                  {appt.reminder_sent && (
                                    <span
                                      style={{
                                        border: '1px solid #B8A36E',
                                        color: '#B8A36E',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        textTransform: 'uppercase',
                                      }}
                                    >
                                      Recordado
                                    </span>
                                  )}
                                </div>
                                <div style={{ color: '#CCCCCC', fontSize: '14px' }}>
                                  <strong>{appt.client_name}</strong> ·{' '}
                                  {appt.services?.name || 'Servicio'} · Tel:{' '}
                                  <span style={{ color: '#B8A36E', fontWeight: 700 }}>
                                    {appt.client_phone}
                                  </span>
                                </div>
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => handleBarberRemindClient(appt)}
                                  className="btn-primary"
                                  style={{ padding: '12px 16px' }}
                                >
                                  {appt.reminder_sent ? 'Volver a Recordar' : 'Recordar por WhatsApp'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBarberCancelClient(appt)}
                                  className="btn-outline"
                                  style={{
                                    padding: '12px 16px',
                                    borderColor: '#8B2635',
                                    color: '#FFFFFF',
                                  }}
                                >
                                  Cancelar Cita
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Mensajes de confirmación o error + Botones Google Calendar y Apple Calendar */}
                {feedback.text && (
                  <div
                    style={{
                      padding: '20px',
                      marginBottom: '24px',
                      backgroundColor: feedback.type === 'success' ? '#1E1E1E' : '#2A1215',
                      border:
                        feedback.type === 'success'
                          ? '1px solid #B8A36E'
                          : '1px solid #8B2635',
                      color: '#FFFFFF',
                      textAlign: 'center',
                    }}
                  >
                    <p style={{ fontWeight: 700, marginBottom: feedback.calendarUrl ? '16px' : '0' }}>
                      {feedback.text}
                    </p>
                    {feedback.calendarUrl && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          gap: '12px',
                        }}
                      >
                        <a
                          href={feedback.calendarUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-primary"
                        >
                          Google Calendar
                        </a>
                        {feedback.appointmentData && (
                          <button
                            type="button"
                            onClick={() => downloadAppleCalendarEvent(feedback.appointmentData)}
                            className="btn-outline"
                            style={{ padding: '16px 28px' }}
                          >
                            Apple Calendar (iPhone)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleConfirmBooking}>
                  <span className="booking-step-label">1. Elige tu servicio</span>
                  <div className="option-grid-2">
                    {services.map((srv) => {
                      const active = selectedServiceId === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => setSelectedServiceId(srv.id)}
                          className={`select-tile ${active ? 'active' : ''}`}
                        >
                          <div style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>
                            {srv.name}
                          </div>
                          <div
                            style={{
                              fontSize: '13px',
                              fontWeight: 700,
                              color: active ? '#FFFFFF' : '#B8A36E',
                            }}
                          >
                            {Number(srv.price).toFixed(2).replace('.', ',')} € ·{' '}
                            {srv.duration_minutes} MIN
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <span className="booking-step-label">2. Elige día (Viernes o Sábado)</span>
                  <div className="option-grid-4">
                    {openDays.map((day) => {
                      const active = selectedDay?.isoDate === day.isoDate;
                      return (
                        <button
                          key={day.isoDate}
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          className={`select-tile ${active ? 'active' : ''}`}
                        >
                          <div style={{ fontSize: '14px', fontWeight: 700 }}>{day.label}</div>
                          <div
                            style={{
                              fontSize: '12px',
                              marginTop: '4px',
                              color: active ? '#FFFFFF' : '#8E8E8E',
                            }}
                          >
                            {day.hoursLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <span className="booking-step-label">3. Elige hora libre</span>
                  <div className="option-grid-5">
                    {selectedDay?.slots.map((slot) => {
                      const isBooked = bookedSlots.includes(slot);
                      const active = selectedTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setSelectedTime(slot)}
                          className={`select-tile ${active ? 'active' : ''}`}
                        >
                          <div style={{ fontSize: '15px', fontWeight: 700 }}>{slot}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ marginBottom: '28px' }}>
                    <label htmlFor="clientPhone" className="booking-step-label">
                      4. Tu número de teléfono (Obligatorio para aviso por WhatsApp) *
                    </label>
                    <input
                      id="clientPhone"
                      type="tel"
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="Ej: 612 345 678"
                      className="heritage-input"
                    />
                    {!isPhoneValid && (
                      <p style={{ color: '#B8A36E', fontSize: '13px', marginTop: '8px' }}>
                        Introduce un teléfono móvil válido (9 dígitos) para poder confirmar tu cita.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loadingBooking || !selectedTime || !isPhoneValid}
                    className="btn-primary"
                    style={{ width: '100%' }}
                  >
                    {loadingBooking
                      ? 'Confirmando reserva...'
                      : !selectedTime
                      ? 'Selecciona una hora arriba'
                      : !isPhoneValid
                      ? 'Introduce tu teléfono para reservar'
                      : `Confirmar cita · ${selectedTime}`}
                  </button>
                </form>

                {/* MIS CITAS PENDIENTES */}
                <div
                  style={{
                    marginTop: '40px',
                    paddingTop: '28px',
                    borderTop: '1px solid #2A2A2A',
                  }}
                >
                  <span className="booking-step-label">Mis citas</span>
                  {userAppointments.length === 0 ? (
                    <p style={{ color: '#8E8E8E', fontSize: '14px' }}>
                      No tienes ninguna cita pendiente ahora mismo.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {userAppointments.map((appt) => {
                        const dateObj = new Date(appt.start_time);
                        const formattedDate = dateObj.toLocaleDateString('es-ES', {
                          timeZone: 'Europe/Madrid',
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        });
                        const formattedTime = dateObj.toLocaleTimeString('es-ES', {
                          timeZone: 'Europe/Madrid',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        const wasCancelledByBarber =
                          appt.status === 'cancelled' && appt.cancelled_by === 'barber';
                        const apptCalendarPayload = {
                          appointmentId: appt.id,
                          serviceName: appt.services?.name || 'Barbería',
                          startTime: appt.start_time,
                          endTime: appt.end_time,
                        };
                        const calLink = buildGoogleCalendarUrl(apptCalendarPayload);

                        return (
                          <div
                            key={appt.id}
                            style={{
                              backgroundColor: wasCancelledByBarber ? '#2A1215' : '#1E1E1E',
                              border: wasCancelledByBarber
                                ? '1px solid #8B2635'
                                : '1px solid #2A2A2A',
                              padding: '16px 20px',
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '12px',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, color: '#FFFFFF' }}>
                                {appt.services?.name || 'Servicio'} · {formattedTime}
                                {wasCancelledByBarber && (
                                  <span
                                    style={{
                                      marginLeft: '10px',
                                      backgroundColor: '#8B2635',
                                      color: '#FFFFFF',
                                      fontSize: '11px',
                                      padding: '2px 8px',
                                      textTransform: 'uppercase',
                                    }}
                                  >
                                    Cancelada por la barbería
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '13px', color: '#CCCCCC' }}>
                                {formattedDate} · Tel: {appt.client_phone}
                              </div>
                              {wasCancelledByBarber && (
                                <div style={{ fontSize: '13px', color: '#FFFFFF', marginTop: '6px' }}>
                                  Lo sentimos, esta cita ha sido cancelada por el barbero. Puedes
                                  reservar otro hueco arriba o escribirnos por WhatsApp.
                                </div>
                              )}
                            </div>

                            {wasCancelledByBarber ? (
                              <a
                                href={`https://wa.me/${BARBER_CONFIG.whatsappNumber}?text=${encodeURIComponent(
                                  `Hola Sergio, he visto que se canceló mi cita del ${formattedDate} a las ${formattedTime}. ¿Qué otro hueco tienes libre?`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-primary"
                                style={{ padding: '12px 18px' }}
                              >
                                Hablar por WhatsApp
                              </a>
                            ) : (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                <a
                                  href={calLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-primary"
                                  style={{ padding: '12px 16px' }}
                                >
                                  Google Calendar
                                </a>
                                <button
                                  type="button"
                                  onClick={() => downloadAppleCalendarEvent(apptCalendarPayload)}
                                  className="btn-outline"
                                  style={{ padding: '12px 16px' }}
                                >
                                  Apple Calendar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelOwnAppointment(appt.id)}
                                  className="btn-outline"
                                  style={{ padding: '12px 16px', borderColor: '#8B2635' }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. BRAND INFO & DIRECT CONTACT FOOTER (#000000) */}
      <footer id="contacto" className="section-black" style={{ borderTop: '1px solid #2A2A2A' }}>
        <div className="container-heritage">
          <div className="footer-stack">
            <div style={{ display: 'inline-block', margin: '0 auto' }}>
              <div
                style={{
                  borderTop: '1px solid #B8A36E',
                  borderBottom: '1px solid #B8A36E',
                  padding: '14px 28px',
                }}
              >
                <div
                  className="font-heading"
                  style={{
                    fontSize: '11px',
                    letterSpacing: '0.22em',
                    textTransform: 'uppercase',
                    color: '#B8A36E',
                    marginBottom: '6px',
                  }}
                >
                  Barbería Tradicional &amp; Moderna
                </div>
                <div className="font-brand" style={{ fontSize: '32px', lineHeight: 1.1 }}>
                  {BARBER_CONFIG.brandName}
                </div>
                <div
                  className="font-heading"
                  style={{
                    fontSize: '11px',
                    letterSpacing: '0.22em',
                    textTransform: 'uppercase',
                    color: '#B8A36E',
                    marginTop: '6px',
                  }}
                >
                  {BARBER_CONFIG.city}
                </div>
              </div>
            </div>

            <p style={{ color: '#CCCCCC', marginTop: '24px' }}>
              Cortes clásicos, degradados limpios y arreglo de barba con atención
              personalizada en cada cita.
            </p>

            <div className="schedule-grid">
              <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#FFFFFF' }}>
                Lunes - Jueves
              </span>
              <span style={{ color: '#CCCCCC' }}>Cerrado</span>

              <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#FFFFFF' }}>
                Viernes
              </span>
              <span style={{ color: '#CCCCCC' }}>16:15 – 20:00</span>

              <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#FFFFFF' }}>
                Sábados
              </span>
              <span style={{ color: '#CCCCCC' }}>10:00 – 13:45</span>

              <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#FFFFFF' }}>
                Domingos
              </span>
              <span style={{ color: '#CCCCCC' }}>Cerrado</span>
            </div>

            <h2 className="section-h2" style={{ marginBottom: '12px' }}>
              Ubicación y Contacto
            </h2>
            <p style={{ color: '#FFFFFF', marginBottom: '8px' }}>{BARBER_CONFIG.address}</p>
            <p style={{ fontWeight: 700, color: '#B8A36E', marginBottom: '6px' }}>
              {BARBER_CONFIG.email}
            </p>
            <p style={{ fontWeight: 700, color: '#FFFFFF', marginBottom: '28px' }}>
              {BARBER_CONFIG.phoneDisplay}
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '24px',
                marginBottom: '48px',
              }}
            >
              <a
                href={BARBER_CONFIG.instagramUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                style={{ color: '#B8A36E' }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B8A36E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
            </div>

            <div
              style={{
                borderTop: '1px solid #2A2A2A',
                paddingTop: '44px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div
                className="whatsapp-circle"
                style={{
                  width: '56px',
                  height: '56px',
                  backgroundColor: '#25D366',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '18px',
                }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
              </div>
              <h2 className="section-h2" style={{ marginBottom: '10px' }}>
                ¿Tienes alguna duda?
              </h2>
              <p style={{ color: '#CCCCCC', marginBottom: '24px' }}>
                Escríbenos directamente por WhatsApp si necesitas consultar disponibilidad
                o hacer cualquier pregunta antes de tu corte.
              </p>
              <a
                href={`https://wa.me/${BARBER_CONFIG.whatsappNumber}?text=${encodeURIComponent(
                  'Hola Sergio, quería hacerte una consulta sobre una cita en la barbería.'
                )}`}
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ width: '100%' }}
              >
                Escribir por WhatsApp
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
