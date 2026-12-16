'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { TextGenerateEffect } from '../components/ui/text-generate-effect';

// =========================================================================
// CONFIGURACIÓN DE SERGIO BARBER
// =========================================================================
const BARBER_CONFIG = {
  brandName: 'SERGIO BARBER',
  city: 'Alcalá la Real, Jaén',
  address: 'C. Angustias, 5, 23680 Alcalá la Real, Jaén',
  email: 'sergiobarber1207@gmail.com',
  notificationEmail: 'sergiopalominoledeama@gmail.com',
  adminEmails: ['palominoledesmasergio@gmail.com'],
  phoneDisplay: '+34 644 720 925',
  whatsappNumber: '34644720925',
  instagramHandle: 'sergioo_baarber',
  instagramUrl: 'https://instagram.com/sergioo_baarber',
  photos: {
    hero: '/images/hero.jpg',
    heroFallback:
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1800&q=80',
  },
  gallery: [
    {
      id: 'corte-pelo',
      title: 'Corte de pelo',
      subtitle: 'Degradado y acabado a medida · 45 min',
      photos: [
        {
          src: '/images/corte-pelo-1.jpg',
          fallback:
            'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=900&q=80',
        },
        {
          src: '/images/corte-pelo-2.jpg',
          fallback:
            'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=900&q=80',
        },
        {
          src: '/images/corte-pelo-3.jpg',
          fallback:
            'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80',
        },
      ],
    },
    {
      id: 'corte-barba',
      title: 'Corte + Barba',
      subtitle: 'Corte completo y perfilado de barba · 45 min',
      photos: [
        {
          src: '/images/corte-barba-1.jpg',
          fallback:
            'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=900&q=80',
        },
        {
          src: '/images/corte-barba-2.jpg',
          fallback:
            'https://images.unsplash.com/photo-1534297635766-a262cdcb8ee4?auto=format&fit=crop&w=900&q=80',
        },
      ],
    },
  ],
};

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const DISMISSED_CANCELLATIONS_KEY = 'sergio_barber_dismissed_cancellations';

function getDismissedCancellationIds() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_CANCELLATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addDismissedCancellationId(appointmentId) {
  if (typeof window === 'undefined' || !appointmentId) return;
  try {
    const current = getDismissedCancellationIds();
    if (!current.includes(appointmentId)) {
      window.localStorage.setItem(
        DISMISSED_CANCELLATIONS_KEY,
        JSON.stringify([...current, appointmentId])
      );
    }
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

const DEFAULT_WEEKLY_SCHEDULE = {
  '1': { enabled: false, start: '16:15', end: '20:00', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '2': { enabled: false, start: '16:15', end: '20:00', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '3': { enabled: false, start: '16:15', end: '20:00', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '4': { enabled: false, start: '16:15', end: '20:00', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '5': { enabled: true, start: '16:15', end: '20:00', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '6': { enabled: true, start: '10:00', end: '13:45', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
  '0': { enabled: false, start: '10:00', end: '13:45', hasBreak: false, breakStart: '14:00', breakEnd: '16:15' },
};

const ORDERED_WEEK_DAYS = [
  { key: '1', name: 'Lunes' },
  { key: '2', name: 'Martes' },
  { key: '3', name: 'Miércoles' },
  { key: '4', name: 'Jueves' },
  { key: '5', name: 'Viernes' },
  { key: '6', name: 'Sábado' },
  { key: '0', name: 'Domingo' },
];

function timeToMinutes(hhmm) {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMins) {
  const h = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const m = String(totalMins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function generateSlots45Min(startStr, endStr, breakOpts = {}) {
  const start = timeToMinutes(startStr);
  const end = timeToMinutes(endStr);
  if (Number.isNaN(start) || Number.isNaN(end) || end - start < 45) return [];

  if (breakOpts?.hasBreak && breakOpts?.breakStart && breakOpts?.breakEnd) {
    const bStart = timeToMinutes(breakOpts.breakStart);
    const bEnd = timeToMinutes(breakOpts.breakEnd);
    if (
      Number.isNaN(bStart) ||
      Number.isNaN(bEnd) ||
      bStart <= start ||
      bEnd >= end ||
      bEnd <= bStart
    ) {
      return [];
    }

    const morningSlots = [];
    for (let cursor = start; cursor + 45 <= bStart; cursor += 45) {
      morningSlots.push(minutesToTime(cursor));
    }

    const afternoonSlots = [];
    for (let cursor = bEnd; cursor + 45 <= end; cursor += 45) {
      afternoonSlots.push(minutesToTime(cursor));
    }

    return [...morningSlots, ...afternoonSlots];
  }

  const slots = [];
  for (let cursor = start; cursor + 45 <= end; cursor += 45) {
    slots.push(minutesToTime(cursor));
  }
  return slots;
}

function formatScheduleRangeLabel(cfg) {
  if (!cfg) return '';
  if (cfg.hasBreak && cfg.breakStart && cfg.breakEnd) {
    return `${cfg.start}–${cfg.breakStart} y ${cfg.breakEnd}–${cfg.end}`;
  }
  return `${cfg.start} – ${cfg.end}`;
}

function getTodayIsoMadrid() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getCurrentMinutesMadrid() {
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  return timeToMinutes(hhmm);
}

function getMadridDateAndTime(isoString) {
  const dObj = new Date(isoString);
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dObj);
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(dObj);
  return { isoDate, hhmm };
}

function formatReadableIsoDate(isoDate) {
  const probe = new Date(`${isoDate}T12:00:00Z`);
  const label = probe.toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function buildUpcomingOpenDays(weeklySchedule, dateOverrides) {
  const days = [];
  const overridesMap = new Map();
  (dateOverrides || []).forEach((ov) => {
    if (ov && ov.date) overridesMap.set(ov.date, ov);
  });

  const todayIso = getTodayIsoMadrid();
  const cursor = new Date(`${todayIso}T12:00:00Z`);

  for (let i = 0; i < 30 && days.length < 12; i += 1) {
    const yyyy = cursor.getUTCFullYear();
    const mm = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getUTCDate()).padStart(2, '0');
    const isoDate = `${yyyy}-${mm}-${dd}`;
    const dowKey = String(cursor.getUTCDay());

    const override = overridesMap.get(isoDate);
    const rule = override
      ? {
          enabled: override.enabled !== false,
          start: override.start,
          end: override.end,
          hasBreak: Boolean(override.hasBreak),
          breakStart: override.breakStart || '14:00',
          breakEnd: override.breakEnd || '16:15',
          isExtra: true,
        }
      : {
          ...(weeklySchedule?.[dowKey] || { enabled: false, start: '16:15', end: '20:00' }),
          isExtra: false,
        };

    if (rule.enabled) {
      const slots = generateSlots45Min(rule.start, rule.end, {
        hasBreak: rule.hasBreak,
        breakStart: rule.breakStart,
        breakEnd: rule.breakEnd,
      });
      if (slots.length > 0) {
        const label = cursor.toLocaleDateString('es-ES', {
          timeZone: 'UTC',
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        });
        days.push({
          isoDate,
          label: label.charAt(0).toUpperCase() + label.slice(1),
          hoursLabel: formatScheduleRangeLabel(rule),
          slots,
          isExtra: rule.isExtra,
        });
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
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

function getAppleSingleIcsUrl(appointmentId) {
  return `/api/ics?id=${encodeURIComponent(appointmentId)}`;
}

function getAppleAutoSyncUrl(userId) {
  if (typeof window === 'undefined' || !userId) return '#';
  return `webcal://${window.location.host}/api/ics?userId=${encodeURIComponent(userId)}`;
}

function getBarberAppleWebcalUrl() {
  if (typeof window === 'undefined') return '#';
  return `webcal://${window.location.host}/api/ics?barber=true`;
}

function getBarberAppleHttpsUrl() {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/api/ics?barber=true`;
}

function formatWaPhone(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length === 9 ? `34${digits}` : digits;
}

function isTomorrowMadrid(isoString) {
  const todayIso = getTodayIsoMadrid();
  const probe = new Date(`${todayIso}T12:00:00Z`);
  probe.setUTCDate(probe.getUTCDate() + 1);
  const tomorrowIso = probe.toISOString().slice(0, 10);
  const { isoDate } = getMadridDateAndTime(isoString);
  return isoDate === tomorrowIso;
}

function isAppointmentStillActive(appt, nowMs) {
  if (!appt) return false;
  const endMs = appt.end_time
    ? new Date(appt.end_time).getTime()
    : new Date(appt.start_time).getTime() + 45 * 60000;
  return endMs > nowMs;
}

function normalizeText(str) {
  return (str || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function SmartPhoto({ src, fallback, alt, className, style, loading = 'eager' }) {
  const [imgSrc, setImgSrc] = useState(src);

  useEffect(() => {
    setImgSrc(src);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      decoding="async"
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback);
      }}
    />
  );
}

function GalleryCarouselCard({ item, onOpenLightbox }) {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const photos = item.photos || [];
  const total = photos.length;

  function goToSlide(targetIdx) {
    const el = trackRef.current;
    if (!el || total === 0) return;
    const wrapped = ((targetIdx % total) + total) % total;
    el.scrollTo({
      left: wrapped * el.clientWidth,
      behavior: 'smooth',
    });
    setActiveIndex(wrapped);
  }

  function handleTrackScroll() {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx >= 0 && idx < total && idx !== activeIndex) {
      setActiveIndex(idx);
    }
  }

  return (
    <div
      className="gallery-card-anim"
      style={{
        textAlign: 'center',
        backgroundColor: '#1A1A1A',
        border: '1px solid #2A2A2A',
        paddingBottom: '26px',
      }}
    >
      <div style={{ position: 'relative', backgroundColor: '#000000' }}>
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          style={{
            display: 'flex',
            overflowX: 'auto',
            scrollSnapType: 'x mandatory',
            scrollBehavior: 'smooth',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {photos.map((photo, idx) => (
            <div
              key={`${item.id}-${idx}`}
              onClick={() => onOpenLightbox(item, idx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onOpenLightbox(item, idx);
              }}
              style={{
                flex: '0 0 100%',
                width: '100%',
                scrollSnapAlign: 'start',
                cursor: 'pointer',
              }}
            >
              <SmartPhoto
                src={photo.src}
                fallback={photo.fallback}
                alt={`${item.title} ${idx + 1}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                style={{
                  width: '100%',
                  aspectRatio: '4 / 5',
                  maxHeight: '480px',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            </div>
          ))}
        </div>

        {total > 1 && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
              border: '1px solid #B8A36E',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              padding: '4px 10px',
              letterSpacing: '0.06em',
              pointerEvents: 'none',
            }}
          >
            {activeIndex + 1} / {total}
          </div>
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={(e) => {
                e.stopPropagation();
                goToSlide(activeIndex - 1);
              }}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '38px',
                height: '38px',
                backgroundColor: 'rgba(0, 0, 0, 0.68)',
                border: '1px solid #B8A36E',
                color: '#FFFFFF',
                fontSize: '20px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Siguiente foto"
              onClick={(e) => {
                e.stopPropagation();
                goToSlide(activeIndex + 1);
              }}
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '38px',
                height: '38px',
                backgroundColor: 'rgba(0, 0, 0, 0.68)',
                border: '1px solid #B8A36E',
                color: '#FFFFFF',
                fontSize: '20px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              ›
            </button>
          </>
        )}

        {total > 1 && (
          <div
            style={{
              position: 'absolute',
              bottom: '12px',
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            {photos.map((_, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={`dot-${item.id}-${idx}`}
                  type="button"
                  aria-label={`Ver foto ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToSlide(idx);
                  }}
                  style={{
                    width: isCurrent ? '22px' : '9px',
                    height: '9px',
                    backgroundColor: isCurrent ? '#B8A36E' : 'rgba(255, 255, 255, 0.55)',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    transition: 'width 0.2s ease',
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      <h3
        className="font-heading"
        style={{
          fontSize: '24px',
          fontWeight: 800,
          color: '#FFFFFF',
          marginTop: '22px',
          marginBottom: '6px',
          paddingLeft: '16px',
          paddingRight: '16px',
        }}
      >
        {item.title}
      </h3>
      <p
        style={{
          fontSize: '15px',
          fontWeight: 700,
          color: '#B8A36E',
          paddingLeft: '16px',
          paddingRight: '16px',
        }}
      >
        {item.subtitle}
      </p>
      {total > 1 && (
        <p
          style={{
            fontSize: '12px',
            color: '#8E8E8E',
            marginTop: '6px',
          }}
        >
          Desliza hacia los lados para ver {total} trabajos
        </p>
      )}
    </div>
  );
}

export default function BarberShopPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState(null);
  const cortesHeadingRef = useRef(null);
  const reservaHeadingRef = useRef(null);
  const [cortesUnderlined, setCortesUnderlined] = useState(false);
  const [reservaUnderlined, setReservaUnderlined] = useState(false);

  useEffect(() => {
    const targets = [
      { el: cortesHeadingRef.current, setVisible: setCortesUnderlined },
      { el: reservaHeadingRef.current, setVisible: setReservaUnderlined },
    ].filter((t) => Boolean(t.el));

    if (targets.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((t) => t.setVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const match = targets.find((t) => t.el === entry.target);
            if (match) {
              match.setVisible(true);
              observer.unobserve(entry.target);
            }
          }
        });
      },
      { threshold: 0.35 }
    );

    targets.forEach((t) => observer.observe(t.el));
    return () => observer.disconnect();
  }, []);
  const [session, setSession] = useState(null);
  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [weeklySchedule, setWeeklySchedule] = useState(DEFAULT_WEEKLY_SCHEDULE);
  const [dateOverrides, setDateOverrides] = useState([]);
  const [openDays, setOpenDays] = useState(() =>
    buildUpcomingOpenDays(DEFAULT_WEEKLY_SCHEDULE, [])
  );
  const [selectedDay, setSelectedDay] = useState(() =>
    buildUpcomingOpenDays(DEFAULT_WEEKLY_SCHEDULE, [])[0] || null
  );

  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [userAppointments, setUserAppointments] = useState([]);

  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);
  const [adminUpcoming, setAdminUpcoming] = useState([]);
  const [adminClientCancelled, setAdminClientCancelled] = useState([]);
  const [adminAllAppointments, setAdminAllAppointments] = useState([]);
  const [barberCancelledToNotify, setBarberCancelledToNotify] = useState([]);
  const [copiedFreeSlotsMsg, setCopiedFreeSlotsMsg] = useState(false);
  const [copiedAppleUrlMsg, setCopiedAppleUrlMsg] = useState(false);
  const [cancellingDayLoading, setCancellingDayLoading] = useState(false);
  const [remindingTomorrowLoading, setRemindingTomorrowLoading] = useState(false);
  const [remindTomorrowBanner, setRemindTomorrowBanner] = useState('');
  const [syncingCalendarLoading, setSyncingCalendarLoading] = useState(false);
  const [syncCalendarBanner, setSyncCalendarBanner] = useState('');

  // Buscador de clientes desde la lupa del menú
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [selectedClientKey, setSelectedClientKey] = useState('');

  const [reschedulingAppt, setReschedulingAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduledToNotify, setRescheduledToNotify] = useState([]);

  const [scheduleDropdownOpen, setScheduleDropdownOpen] = useState(false);
  const [appointmentsDropdownOpen, setAppointmentsDropdownOpen] = useState(false);
  const [extraDateInput, setExtraDateInput] = useState('');
  const [extraStartInput, setExtraStartInput] = useState('10:00');
  const [extraEndInput, setExtraEndInput] = useState('20:00');
  const [extraHasBreak, setExtraHasBreak] = useState(false);
  const [extraBreakStart, setExtraBreakStart] = useState('13:45');
  const [extraBreakEnd, setExtraBreakEnd] = useState('16:15');
  const [cancelDateInput, setCancelDateInput] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState('');

  const [loadingBooking, setLoadingBooking] = useState(false);
  const [feedback, setFeedback] = useState({
    type: '',
    text: '',
    warning: '',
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
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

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
        setAdminAllAppointments([]);
        setClientSearchOpen(false);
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

    fetch('/api/schedule')
      .then((res) => res.json())
      .then((data) => {
        const w = data.weekly_schedule || DEFAULT_WEEKLY_SCHEDULE;
        const todayIso = getTodayIsoMadrid();
        const o = (data.date_overrides || []).filter((item) => item.date >= todayIso);
        setWeeklySchedule(w);
        setDateOverrides(o);
        const computed = buildUpcomingOpenDays(w, o);
        setOpenDays(computed);
        setSelectedDay(computed[0] || null);
      })
      .catch(() => {});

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
      .gt('end_time', nowIso)
      .order('start_time', { ascending: true });

    const dismissedIds = getDismissedCancellationIds();
    const visibleList = (data || []).filter(
      (item) =>
        item.status === 'confirmed' ||
        (item.status === 'cancelled' &&
          item.cancelled_by === 'barber' &&
          !dismissedIds.includes(item.id))
    );
    setUserAppointments(visibleList);
  }

  async function handleDismissBarberCancellation(appointmentId) {
    addDismissedCancellationId(appointmentId);
    setUserAppointments((prev) => prev.filter((item) => item.id !== appointmentId));

    if (session?.user?.id) {
      try {
        await supabase
          .from('appointments')
          .update({ cancelled_by: 'barber_seen' })
          .eq('id', appointmentId)
          .eq('user_id', session.user.id);
      } catch {
        // Ignorar
      }
    }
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

    try {
      const { data: allRows } = await supabase
        .from('appointments')
        .select('*, services(name, price)')
        .order('start_time', { ascending: false });
      if (Array.isArray(allRows)) {
        setAdminAllAppointments(allRows);
      }
    } catch {
      // Si RLS limita la lectura directa, se usan las citas ya cargadas en el panel
    }
  }

  async function handleSyncMissingToGoogleCalendar() {
    if (!session) return;
    setSyncingCalendarLoading(true);
    setSyncCalendarBanner('');
    try {
      const res = await fetch('/api/book', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: 'sync_missing_calendar' }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'No se pudo sincronizar con Google Calendar.');
      } else {
        await loadAdminDashboard(session.access_token);
        if (data.errorDetail && data.syncedCount === 0) {
          setSyncCalendarBanner(`Error de Google Calendar: ${data.errorDetail}`);
        } else {
          setSyncCalendarBanner(
            `¡Sincronizado! Se han guardado ${data.syncedCount} cita(s) en tu Google Calendar.`
          );
        }
      }
    } catch {
      alert('Error de conexión al sincronizar Google Calendar.');
    } finally {
      setSyncingCalendarLoading(false);
    }
  }

  async function handleRemindAllTomorrowAutomatically() {
    if (!session) return;
    setRemindingTomorrowLoading(true);
    setRemindTomorrowBanner('');
    try {
      const res = await fetch('/api/book', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: 'remind_tomorrow_all' }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'No se pudieron enviar los recordatorios.');
      } else {
        await loadAdminDashboard(session.access_token);
        if (data.totalTomorrow === 0) {
          setRemindTomorrowBanner('No hay citas reservadas para mañana.');
        } else {
          setRemindTomorrowBanner(
            `¡Listo! Recordatorio automático enviado por correo a ${data.sentCount} de ${data.totalTomorrow} cliente(s) de mañana.`
          );
        }
      }
    } catch {
      alert('Error de conexión al enviar los recordatorios.');
    } finally {
      setRemindingTomorrowLoading(false);
    }
  }

  function openRescheduleEditor(appt) {
    const { isoDate, hhmm } = getMadridDateAndTime(appt.start_time);
    setReschedulingAppt(appt);
    setRescheduleDate(isoDate);
    setRescheduleTime(hhmm);
    if (typeof window !== 'undefined') {
      const el = document.getElementById('reschedule-editor');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function handleConfirmReschedule(e) {
    e.preventDefault();
    if (!session || !reschedulingAppt || !rescheduleDate || !rescheduleTime) return;

    setRescheduleLoading(true);
    try {
      const res = await fetch('/api/book', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'reschedule',
          appointmentId: reschedulingAppt.id,
          newDate: rescheduleDate,
          newTime: rescheduleTime,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'No se pudo cambiar la cita.');
      } else {
        if (data.appointment) {
          setRescheduledToNotify((prev) => [data.appointment, ...prev]);
        }
        setReschedulingAppt(null);
        loadAdminDashboard(session.access_token);
        loadUserAppointments(session.user.id);
        if (selectedDay) refreshBookedSlots(selectedDay.isoDate);
      }
    } catch {
      alert('Error de conexión al cambiar la cita.');
    } finally {
      setRescheduleLoading(false);
    }
  }

  function handleNotifyClientOfReschedule(appt) {
    const newDateObj = new Date(appt.start_time);
    const newDayText = newDateObj.toLocaleDateString('es-ES', {
      timeZone: 'Europe/Madrid',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const newTimeText = newDateObj.toLocaleTimeString('es-ES', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
    });

    const msg = `Hola ${appt.client_name}, he actualizado tu cita en ${BARBER_CONFIG.brandName} (${appt.services?.name || 'Barbería'}) al ${newDayText} a las ${newTimeText}. ¡Confírmame por aquí si te viene bien!`;
    const waUrl = `https://wa.me/${formatWaPhone(appt.client_phone)}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  function handleToggleWeekDay(dayKey) {
    setWeeklySchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        enabled: !prev[dayKey]?.enabled,
      },
    }));
  }

  function handleToggleWeekDayBreak(dayKey) {
    setWeeklySchedule((prev) => {
      const current = prev[dayKey] || { enabled: true, start: '10:00', end: '20:00' };
      return {
        ...prev,
        [dayKey]: {
          ...current,
          hasBreak: !current.hasBreak,
          breakStart: current.breakStart || '13:45',
          breakEnd: current.breakEnd || '16:15',
        },
      };
    });
  }

  function handleChangeWeekDayField(dayKey, field, value) {
    setWeeklySchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  }

  function handleAddExtraDay() {
    if (!extraDateInput || !extraStartInput || !extraEndInput) {
      alert('Selecciona fecha, hora de inicio y hora de fin para el día extra.');
      return;
    }

    if (extraHasBreak) {
      const s = timeToMinutes(extraStartInput);
      const e = timeToMinutes(extraEndInput);
      const bs = timeToMinutes(extraBreakStart);
      const be = timeToMinutes(extraBreakEnd);
      if (bs <= s || be >= e || be <= bs) {
        alert(
          'El descanso debe estar dentro de tu horario de trabajo (por ejemplo: trabajo de 10:00 a 20:00 y descanso de 13:45 a 16:15).'
        );
        return;
      }
    }

    const slots = generateSlots45Min(extraStartInput, extraEndInput, {
      hasBreak: extraHasBreak,
      breakStart: extraBreakStart,
      breakEnd: extraBreakEnd,
    });
    if (slots.length === 0) {
      alert('Con ese horario y descanso no cabe ninguna cita de 45 minutos. Revisa las horas.');
      return;
    }

    setDateOverrides((prev) => {
      const filtered = prev.filter((item) => item.date !== extraDateInput);
      return [
        ...filtered,
        {
          date: extraDateInput,
          enabled: true,
          start: extraStartInput,
          end: extraEndInput,
          hasBreak: extraHasBreak,
          breakStart: extraHasBreak ? extraBreakStart : '',
          breakEnd: extraHasBreak ? extraBreakEnd : '',
        },
      ].sort((a, b) => a.date.localeCompare(b.date));
    });
    setExtraDateInput('');
  }

  function handleAddCancelledDay() {
    if (!cancelDateInput) return;
    setDateOverrides((prev) => {
      const filtered = prev.filter((item) => item.date !== cancelDateInput);
      return [
        ...filtered,
        {
          date: cancelDateInput,
          enabled: false,
          start: '00:00',
          end: '00:00',
        },
      ].sort((a, b) => a.date.localeCompare(b.date));
    });
    setCancelDateInput('');
  }

  function handleRemoveOverride(dateStr) {
    setDateOverrides((prev) => prev.filter((item) => item.date !== dateStr));
  }

  async function persistScheduleToServer(nextWeekly, nextOverrides) {
    if (!session) return { ok: false, error: 'Sesión no iniciada.' };
    try {
      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          weekly_schedule: nextWeekly,
          date_overrides: nextOverrides,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const updatedOpenDays = buildUpcomingOpenDays(nextWeekly, nextOverrides);
        setOpenDays(updatedOpenDays);
        setSelectedDay((prevSelected) => {
          if (!prevSelected) return updatedOpenDays[0] || null;
          const stillExists = updatedOpenDays.find((d) => d.isoDate === prevSelected.isoDate);
          return stillExists || updatedOpenDays[0] || null;
        });
        return { ok: true };
      }
      return { ok: false, error: data.error || `Error HTTP ${res.status}` };
    } catch {
      return { ok: false, error: 'Error de red al conectar con el servidor.' };
    }
  }

  async function handleSaveScheduleSettings() {
    if (!session) return;

    for (const d of ORDERED_WEEK_DAYS) {
      const cfg = weeklySchedule[d.key];
      if (cfg?.enabled) {
        const slots = generateSlots45Min(cfg.start, cfg.end, {
          hasBreak: cfg.hasBreak,
          breakStart: cfg.breakStart,
          breakEnd: cfg.breakEnd,
        });
        if (slots.length === 0) {
          alert(
            `Revisa el horario del ${d.name}: asegúrate de que el descanso esté dentro del horario y quepa al menos una cita de 45 minutos.`
          );
          return;
        }
      }
    }

    setSavingSchedule(true);
    setScheduleSavedMsg('');
    const result = await persistScheduleToServer(weeklySchedule, dateOverrides);
    setSavingSchedule(false);
    if (result.ok) {
      setScheduleSavedMsg('Horarios, descansos y excepciones guardados al instante.');
      setTimeout(() => setScheduleSavedMsg(''), 4000);
    } else {
      alert(result.error || 'No se pudieron guardar los horarios.');
    }
  }

  async function handleQuickCancelSelectedDay() {
    if (!session || !selectedDay) return;

    const existingCount = activeAdminUpcoming.filter((appt) => {
      const { isoDate } = getMadridDateAndTime(appt.start_time);
      return isoDate === selectedDay.isoDate;
    }).length;

    const confirmText =
      existingCount > 0
        ? `El ${selectedDay.label} tiene ${existingCount} cita(s) ya reservada(s). Al cancelar este día, ningún cliente nuevo podrá reservar ese día (y podrás cambiar o cancelar abajo las citas ya existentes). ¿Cerrar este día de trabajo?`
        : `¿Seguro que quieres cancelar el ${selectedDay.label} como día de trabajo? Los clientes no podrán reservar ese día.`;

    if (!window.confirm(confirmText)) return;

    setCancellingDayLoading(true);
    const filtered = dateOverrides.filter((item) => item.date !== selectedDay.isoDate);
    const nextOverrides = [
      ...filtered,
      {
        date: selectedDay.isoDate,
        enabled: false,
        start: '00:00',
        end: '00:00',
      },
    ].sort((a, b) => a.date.localeCompare(b.date));

    const result = await persistScheduleToServer(weeklySchedule, nextOverrides);
    setCancellingDayLoading(false);

    if (result.ok) {
      setDateOverrides(nextOverrides);
    } else {
      alert(result.error || 'No se pudo cancelar el día.');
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
      `¿Seguro que quieres cancelar la cita de ${appt.client_name}? El hueco quedará libre en la web y se borrará de tu calendario.`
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
    setAdminAllAppointments([]);
    setClientSearchOpen(false);
  }

  const digitsCount = clientPhone.replace(/\D/g, '').length;
  const isPhoneValid = digitsCount >= 9;

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '', warning: '', calendarUrl: '', appointmentData: null });

    if (!session) {
      setFeedback({
        type: 'error',
        text: 'Inicia sesión con Google antes de reservar.',
        warning: '',
        calendarUrl: '',
        appointmentData: null,
      });
      return;
    }
    if (!selectedServiceId || !selectedDay || !selectedTime) {
      setFeedback({
        type: 'error',
        text: 'Selecciona servicio, día y hora libre.',
        warning: '',
        calendarUrl: '',
        appointmentData: null,
      });
      return;
    }
    if (!isPhoneValid) {
      setFeedback({
        type: 'error',
        text: 'El número de teléfono es obligatorio (mínimo 9 dígitos).',
        warning: '',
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
          warning: '',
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
        const warningText =
          data.barberNotified === false && data.barberNotificationError
            ? `Aviso email barbero: ${data.barberNotificationError}`
            : '';

        setFeedback({
          type: 'success',
          text: `Cita confirmada para el ${selectedDay.label} a las ${selectedTime}.`,
          warning: warningText,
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
        warning: '',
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

  const activeAdminUpcoming = adminUpcoming.filter((appt) =>
    isAppointmentStillActive(appt, nowMs)
  );
  const activeAdminClientCancelled = adminClientCancelled.filter((appt) =>
    isAppointmentStillActive(appt, nowMs)
  );
  const activeUserAppointments = userAppointments.filter((appt) =>
    isAppointmentStillActive(appt, nowMs)
  );

  // Agrupación de clientes para el buscador de la lupa
  const clientDirectory = (() => {
    const combinedMap = new Map();
    const sourceList = [
      ...adminAllAppointments,
      ...adminUpcoming,
      ...adminClientCancelled,
    ];

    sourceList.forEach((appt) => {
      if (!appt) return;
      const phoneKey = (appt.client_phone || '').replace(/\D/g, '');
      const emailKey = normalizeText(appt.client_email);
      const nameKey = normalizeText(appt.client_name);
      const key =
        appt.user_id ||
        emailKey ||
        phoneKey ||
        nameKey ||
        appt.id;

      const existing = combinedMap.get(key) || {
        key,
        name: appt.client_name || 'Cliente',
        phone: appt.client_phone || '',
        email: appt.client_email || '',
        appointmentsMap: new Map(),
      };

      if (!existing.name && appt.client_name) existing.name = appt.client_name;
      if (!existing.phone && appt.client_phone) existing.phone = appt.client_phone;
      if (!existing.email && appt.client_email) existing.email = appt.client_email;
      if (appt.id) {
        existing.appointmentsMap.set(appt.id, appt);
      }

      combinedMap.set(key, existing);
    });

    return Array.from(combinedMap.values())
      .map((entry) => {
        const allAppts = Array.from(entry.appointmentsMap.values()).sort(
          (a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
        );
        const upcomingAppts = allAppts
          .filter(
            (item) => item.status === 'confirmed' && isAppointmentStillActive(item, nowMs)
          )
          .sort(
            (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
          );
        const historyAppts = allAppts.filter(
          (item) => !(item.status === 'confirmed' && isAppointmentStillActive(item, nowMs))
        );

        return {
          key: entry.key,
          name: entry.name,
          phone: entry.phone,
          email: entry.email,
          upcomingAppts,
          historyAppts,
          totalCount: allAppts.length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  })();

  const filteredClients = clientDirectory.filter((c) => {
    const q = normalizeText(clientSearchQuery);
    if (!q) return true;
    const digitsQ = clientSearchQuery.replace(/\D/g, '');
    const phoneMatch = digitsQ
      ? (c.phone || '').replace(/\D/g, '').includes(digitsQ)
      : false;
    return (
      normalizeText(c.name).includes(q) ||
      normalizeText(c.email).includes(q) ||
      phoneMatch
    );
  });

  const activeSearchedClient =
    clientDirectory.find((c) => c.key === selectedClientKey) ||
    filteredClients[0] ||
    null;

  const todayIsoMadrid = getTodayIsoMadrid();
  const currentMinutesMadrid = getCurrentMinutesMadrid();

  const tomorrowAppointments = activeAdminUpcoming.filter((appt) =>
    isTomorrowMadrid(appt.start_time)
  );
  const pendingTomorrowAppointments = tomorrowAppointments.filter(
    (appt) => !appt.reminder_sent
  );
  const unsyncedCalendarAppointments = activeAdminUpcoming.filter(
    (appt) => !appt.google_event_id
  );

  const dayBookedHoursSet = new Set();
  if (selectedDay) {
    activeAdminUpcoming.forEach((appt) => {
      const { isoDate, hhmm } = getMadridDateAndTime(appt.start_time);
      if (isoDate === selectedDay.isoDate) {
        dayBookedHoursSet.add(hhmm);
      }
    });
  }

  const freeSlotsForSelectedDay = (selectedDay?.slots || []).filter((slot) => {
    const isBooked = bookedSlots.includes(slot) || dayBookedHoursSet.has(slot);
    const isPastToday =
      selectedDay?.isoDate === todayIsoMadrid &&
      timeToMinutes(slot) <= currentMinutesMadrid;
    return !isBooked && !isPastToday;
  });

  const previewExtraSlots = generateSlots45Min(extraStartInput, extraEndInput, {
    hasBreak: extraHasBreak,
    breakStart: extraBreakStart,
    breakEnd: extraBreakEnd,
  });

  function handleCopyFreeSlots() {
    if (!selectedDay) return;
    const text =
      freeSlotsForSelectedDay.length > 0
        ? `Huecos disponibles para el ${selectedDay.label} en ${BARBER_CONFIG.brandName}: ${freeSlotsForSelectedDay.join(', ')}`
        : `Para el ${selectedDay.label} ya están todos los huecos completos.`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedFreeSlotsMsg(true);
      setTimeout(() => setCopiedFreeSlotsMsg(false), 3000);
    }
  }

  function handleCopyBarberAppleCalendarUrl() {
    const url = getBarberAppleHttpsUrl();
    if (typeof navigator !== 'undefined' && navigator.clipboard && url) {
      navigator.clipboard.writeText(url);
      setCopiedAppleUrlMsg(true);
      setTimeout(() => setCopiedAppleUrlMsg(false), 3500);
    }
  }

  return (
    <div>
      {/* ANIMACIONES SUAVES DE LA WEB Y MODALES */}
      <style jsx global>{`
        @keyframes barberUnderlineDraw {
          from {
            transform: scaleX(0);
          }
          to {
            transform: scaleX(1);
          }
        }
        .reserva-underline-word {
          position: relative;
          display: inline-block;
        }

        .reserva-underline-word::after {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          bottom: -5px;
          height: 3.5px;
          background-color: #B8A36E;
          transform: scaleX(0);
          transform-origin: left center;
        }

        .reserva-underline-word.is-visible::after {
          animation: barberUnderlineDraw 2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .reserva-underline-word::after {
            animation: none !important;
            transform: scaleX(1) !important;
          }
        }
        .cortes-underline-word {
          position: relative;
          display: inline-block;
        }

        .cortes-underline-word::after {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          bottom: -5px;
          height: 3.5px;
          background-color: #B8A36E;
          transform: scaleX(0);
          transform-origin: left center;
        }

        .cortes-underline-word.is-visible::after {
          animation: barberUnderlineDraw 2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .cortes-underline-word::after {
            animation: none !important;
            transform: scaleX(1) !important;
          }
        }
        @keyframes barberHeartbeat {
          0%, 100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(184, 163, 110, 0.45);
          }
          50% {
            transform: scale(1.04);
            box-shadow: 0 0 0 10px rgba(184, 163, 110, 0);
          }
        }

        .barber-pulse-btn {
          animation: barberHeartbeat 2.2s ease-in-out infinite;
        }

        .barber-pulse-btn:hover {
          animation-play-state: paused;
          transform: translateY(-2px) scale(1.03);
        }

        @media (prefers-reduced-motion: reduce) {
          .barber-pulse-btn {
            animation: none !important;
          }
        }
        @keyframes barberFadeScale {
          from {
            opacity: 0;
            transform: translateY(10px) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes barberFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes barberSlideDown {
          from {
            opacity: 0;
            transform: translateY(-6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .barber-backdrop-anim {
          animation: barberFadeIn 0.18s ease-out forwards;
        }

        .barber-modal-anim {
          animation: barberFadeScale 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        .barber-slide-anim {
          animation: barberSlideDown 0.22s ease-out forwards;
        }

        .select-tile,
        .btn-primary,
        .btn-outline,
        .gallery-card-anim {
          transition:
            background-color 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease,
            transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 0.22s ease;
        }

        .select-tile:hover:not(:disabled),
        .btn-primary:hover:not(:disabled),
        .btn-outline:hover:not(:disabled) {
          transform: translateY(-2px);
        }

        .select-tile:active:not(:disabled),
        .btn-primary:active:not(:disabled),
        .btn-outline:active:not(:disabled) {
          transform: translateY(0) scale(0.98);
        }

        .gallery-card-anim:hover {
          transform: translateY(-3px);
          border-color: #B8A36E !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .barber-backdrop-anim,
          .barber-modal-anim,
          .barber-slide-anim,
          .select-tile,
          .btn-primary,
          .btn-outline,
          .gallery-card-anim {
            animation: none !important;
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* 1. TOP NAVIGATION (#000000, height 80px) */}
      <header className="top-nav">
        <div className="container-heritage top-nav-inner">
          <a href="#" className="font-brand" style={{ fontSize: '28px', textDecoration: 'none' }}>
            {BARBER_CONFIG.brandName}
          </a>

          <nav className="nav-links-desktop">
            <a href="#galeria" className="nav-link">
              Galería
            </a>
            <a href="#reservar" className="nav-link">
              {isAdmin ? 'Panel Barbero' : 'Reservar Cita'}
            </a>
            {!isAdmin && (
              <a href="#mis-citas" className="nav-link">
                Mis Citas
              </a>
            )}
            <a href="#contacto" className="nav-link">
              Ubicación
            </a>
          </nav>

          <div
            className="nav-cta-desktop"
            style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
          >
            {isAdmin && (
              <button
                type="button"
                aria-label="Buscar clientes"
                title="Buscar clientes"
                onClick={() => setClientSearchOpen(true)}
                className="btn-outline"
                style={{
                  padding: '11px 14px',
                  borderColor: '#B8A36E',
                  color: '#B8A36E',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#B8A36E"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            )}
            <a href="#reservar" className="btn-primary" style={{ padding: '12px 24px' }}>
              {isAdmin ? 'Gestionar Citas' : 'Pedir Cita'}
            </a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isAdmin && (
              <button
                type="button"
                aria-label="Buscar clientes"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setClientSearchOpen(true);
                }}
                className="mobile-menu-btn"
                style={{
                  borderColor: '#B8A36E',
                  padding: '8px 10px',
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#B8A36E"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            )}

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
        </div>

        {mobileMenuOpen && (
          <div
            className="barber-slide-anim"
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
            <a href="#galeria" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              Galería
            </a>
            <a href="#reservar" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              {isAdmin ? 'Panel Barbero' : 'Reservar Cita'}
            </a>
            {!isAdmin && (
              <a href="#mis-citas" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
                Mis Citas
              </a>
            )}
            <a href="#contacto" className="nav-link" onClick={() => setMobileMenuOpen(false)}>
              Ubicación
            </a>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setClientSearchOpen(true);
                }}
                className="btn-outline"
                style={{ borderColor: '#B8A36E', color: '#B8A36E' }}
              >
                Buscar Clientes (Lupa)
              </button>
            )}
            <a href="#reservar" className="btn-primary" onClick={() => setMobileMenuOpen(false)}>
              {isAdmin ? 'Gestionar Citas' : 'Pedir Cita'}
            </a>
          </div>
        )}
      </header>

      {/* MODAL BUSCADOR DE CLIENTES (CITAS PRÓXIMAS E HISTORIAL) */}
      {isAdmin && clientSearchOpen && (
        <div
          className="barber-backdrop-anim"
          onClick={() => setClientSearchOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.88)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto',
          }}
        >
          <div
            className="barber-modal-anim"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '88vh',
              overflowY: 'auto',
              backgroundColor: '#141414',
              border: '1px solid #B8A36E',
              padding: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                paddingBottom: '16px',
                marginBottom: '20px',
                borderBottom: '1px solid #2A2A2A',
              }}
            >
              <div>
                <span className="booking-step-label" style={{ marginBottom: '4px' }}>
                  Buscador de Clientes
                </span>
                <h3
                  className="font-heading"
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: '#FFFFFF',
                    textTransform: 'uppercase',
                  }}
                >
                  Citas Próximas e Historial
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setClientSearchOpen(false)}
                className="btn-outline"
                style={{ padding: '8px 14px' }}
              >
                Cerrar ✕
              </button>
            </div>

            <div style={{ marginBottom: '18px' }}>
              <input
                type="search"
                autoFocus
                value={clientSearchQuery}
                onChange={(e) => {
                  setClientSearchQuery(e.target.value);
                  setSelectedClientKey('');
                }}
                placeholder="Busca por nombre, teléfono o correo..."
                className="heritage-input"
              />
            </div>

            {filteredClients.length === 0 ? (
              <p style={{ color: '#8E8E8E', fontSize: '14px', padding: '12px 0' }}>
                No se ha encontrado ningún cliente con esa búsqueda.
              </p>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '22px',
                  }}
                >
                  {filteredClients.slice(0, 12).map((client) => {
                    const isSelected = activeSearchedClient?.key === client.key;
                    return (
                      <button
                        key={client.key}
                        type="button"
                        onClick={() => setSelectedClientKey(client.key)}
                        className={`select-tile ${isSelected ? 'active' : ''}`}
                        style={{ padding: '10px 14px', textAlign: 'left' }}
                      >
                        <div style={{ fontSize: '14px', fontWeight: 700 }}>{client.name}</div>
                        <div
                          style={{
                            fontSize: '12px',
                            color: isSelected ? '#FFFFFF' : '#B8A36E',
                            marginTop: '2px',
                          }}
                        >
                          {client.phone || client.email || `${client.totalCount} cita(s)`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeSearchedClient && (
                  <div
                    key={activeSearchedClient.key}
                    className="barber-slide-anim"
                    style={{
                      backgroundColor: '#1E1E1E',
                      border: '1px solid #2A2A2A',
                      padding: '20px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        paddingBottom: '16px',
                        marginBottom: '20px',
                        borderBottom: '1px solid #2A2A2A',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: '18px',
                            fontWeight: 800,
                            color: '#FFFFFF',
                          }}
                        >
                          {activeSearchedClient.name}
                        </div>
                        <div style={{ fontSize: '13px', color: '#CCCCCC', marginTop: '4px' }}>
                          {activeSearchedClient.phone ? `Tel: ${activeSearchedClient.phone}` : ''}
                          {activeSearchedClient.phone && activeSearchedClient.email ? ' · ' : ''}
                          {activeSearchedClient.email || ''}
                        </div>
                      </div>

                      {activeSearchedClient.phone && (
                        <a
                          href={`https://wa.me/${formatWaPhone(
                            activeSearchedClient.phone
                          )}?text=${encodeURIComponent(
                            `Hola ${activeSearchedClient.name}, te escribo de ${BARBER_CONFIG.brandName}.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-primary"
                          style={{ padding: '10px 16px' }}
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>

                    {/* CITAS PRÓXIMAS */}
                    <div style={{ marginBottom: '24px' }}>
                      <span
                        className="booking-step-label"
                        style={{ color: '#B8A36E', marginBottom: '12px' }}
                      >
                        Citas Próximas ({activeSearchedClient.upcomingAppts.length})
                      </span>

                      {activeSearchedClient.upcomingAppts.length === 0 ? (
                        <p style={{ color: '#8E8E8E', fontSize: '13px' }}>
                          No tiene citas próximas reservadas.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {activeSearchedClient.upcomingAppts.map((appt) => {
                            const dObj = new Date(appt.start_time);
                            const dStr = dObj.toLocaleDateString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              weekday: 'long',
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
                                key={`up-${appt.id}`}
                                style={{
                                  backgroundColor: '#141414',
                                  border: '1px solid #B8A36E',
                                  padding: '12px 14px',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '10px',
                                }}
                              >
                                <div>
                                  <strong style={{ color: '#FFFFFF', fontSize: '14px' }}>
                                    {dStr.charAt(0).toUpperCase() + dStr.slice(1)} · {tStr}
                                  </strong>
                                  <div style={{ fontSize: '13px', color: '#B8A36E', marginTop: '2px' }}>
                                    {appt.services?.name || 'Servicio'}
                                  </div>
                                </div>
                                <span
                                  style={{
                                    backgroundColor: '#B8A36E',
                                    color: '#FFFFFF',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Próxima
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* HISTORIAL DE CITAS */}
                    <div>
                      <span
                        className="booking-step-label"
                        style={{ color: '#CCCCCC', marginBottom: '12px' }}
                      >
                        Historial de Citas ({activeSearchedClient.historyAppts.length})
                      </span>

                      {activeSearchedClient.historyAppts.length === 0 ? (
                        <p style={{ color: '#8E8E8E', fontSize: '13px' }}>
                          Sin citas anteriores registradas en el historial.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {activeSearchedClient.historyAppts.map((appt) => {
                            const dObj = new Date(appt.start_time);
                            const dStr = dObj.toLocaleDateString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            });
                            const tStr = dObj.toLocaleTimeString('es-ES', {
                              timeZone: 'Europe/Madrid',
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                            const isCancelled = appt.status === 'cancelled';

                            return (
                              <div
                                key={`hist-${appt.id}`}
                                style={{
                                  backgroundColor: '#141414',
                                  border: isCancelled
                                    ? '1px solid #8B2635'
                                    : '1px solid #2A2A2A',
                                  padding: '12px 14px',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '10px',
                                }}
                              >
                                <div>
                                  <strong style={{ color: '#FFFFFF', fontSize: '14px' }}>
                                    {dStr.charAt(0).toUpperCase() + dStr.slice(1)} · {tStr}
                                  </strong>
                                  <div style={{ fontSize: '13px', color: '#CCCCCC', marginTop: '2px' }}>
                                    {appt.services?.name || 'Servicio'}
                                  </div>
                                </div>
                                <span
                                  style={{
                                    backgroundColor: isCancelled ? '#2A1215' : '#1E1E1E',
                                    border: isCancelled
                                      ? '1px solid #8B2635'
                                      : '1px solid #2A2A2A',
                                    color: isCancelled ? '#FF9AA2' : '#CCCCCC',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  {isCancelled ? 'Cancelada' : 'Completada / Pasada'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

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
          className="container-heritage barber-modal-anim"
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
            {BARBER_CONFIG.city} · Cita Previa Online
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
            <TextGenerateEffect words="El Arte Clásico del Corte Masculino" />
          </h1>
          <a href="#reservar" className="btn-primary barber-pulse-btn">
            Reservar Mi Cita
          </a>
        </div>
      </section>

      {/* 3. GALERÍA DE CORTES DESLIZABLE (#141414) */}
      <section id="galeria" className="section-charcoal">
        <div className="container-heritage">
          <div className="section-header-center">
            <h2 ref={cortesHeadingRef} className="section-h2">
              Galería de{' '}
              <span
                className={`cortes-underline-word ${
                  cortesUnderlined ? 'is-visible' : ''
                }`}
              >
                Cortes
              </span>
            </h2>
            <p className="section-subtitle">
              Desliza hacia los lados en cada estilo para ver varios cortes o pulsa una foto para ampliarla.
            </p>
          </div>

          <div className="option-grid-2" style={{ gap: '32px' }}>
            {BARBER_CONFIG.gallery.map((item) => (
              <GalleryCarouselCard
                key={item.id}
                item={item}
                onOpenLightbox={(galleryItem, idx) =>
                  setLightboxState({ item: galleryItem, index: idx })
                }
              />
            ))}
          </div>
        </div>
      </section>

      {/* VISOR AMPLIADO DE FOTO DE GALERÍA CON NAVEGACIÓN */}
      {lightboxState && (
        <div
          className="barber-backdrop-anim"
          onClick={() => setLightboxState(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          {(() => {
            const { item, index } = lightboxState;
            const total = item.photos.length;
            const currentPhoto = item.photos[index] || item.photos[0];
            return (
              <div
                className="barber-modal-anim"
                onClick={(e) => e.stopPropagation()}
                style={{
                  maxWidth: '540px',
                  width: '100%',
                  backgroundColor: '#141414',
                  border: '1px solid #B8A36E',
                  padding: '16px',
                  textAlign: 'center',
                }}
              >
                <div style={{ position: 'relative', backgroundColor: '#000000' }}>
                  <SmartPhoto
                    src={currentPhoto.src}
                    fallback={currentPhoto.fallback}
                    alt={`${item.title} ${index + 1}`}
                    style={{
                      width: '100%',
                      maxHeight: '70vh',
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto',
                    }}
                  />

                  {total > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Anterior"
                        onClick={() =>
                          setLightboxState({
                            item,
                            index: (index - 1 + total) % total,
                          })
                        }
                        style={{
                          position: 'absolute',
                          left: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '40px',
                          height: '40px',
                          backgroundColor: 'rgba(0, 0, 0, 0.75)',
                          border: '1px solid #B8A36E',
                          color: '#FFFFFF',
                          fontSize: '22px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        aria-label="Siguiente"
                        onClick={() =>
                          setLightboxState({
                            item,
                            index: (index + 1) % total,
                          })
                        }
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '40px',
                          height: '40px',
                          backgroundColor: 'rgba(0, 0, 0, 0.75)',
                          border: '1px solid #B8A36E',
                          color: '#FFFFFF',
                          fontSize: '22px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ›
                      </button>
                    </>
                  )}
                </div>

                <h3
                  className="font-heading"
                  style={{
                    fontSize: '22px',
                    fontWeight: 800,
                    color: '#FFFFFF',
                    marginTop: '16px',
                    marginBottom: '4px',
                  }}
                >
                  {item.title} ({index + 1}/{total})
                </h3>
                <p style={{ fontSize: '14px', fontWeight: 700, color: '#B8A36E', marginBottom: '16px' }}>
                  {item.subtitle}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <a
                    href="#reservar"
                    onClick={() => setLightboxState(null)}
                    className="btn-primary"
                    style={{ padding: '12px 20px' }}
                  >
                    Pedir Cita
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxState(null)}
                    className="btn-outline"
                    style={{ padding: '12px 20px' }}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. SISTEMA DE RESERVAS (CLIENTES) O PANEL DE GESTIÓN (BARBERO) */}
      <section
        id="reservar"
        className="section-charcoal"
        style={{ borderTop: '1px solid #2A2A2A' }}
      >
        <div className="container-heritage">
          <div className="section-header-center">
            <h2 ref={reservaHeadingRef} className="section-h2">
              {isAdmin ? (
                'Panel de Gestión del Barbero'
              ) : (
                <>
                  <span
                    className={`reserva-underline-word ${
                      reservaUnderlined ? 'is-visible' : ''
                    }`}
                  >
                    Reserva
                  </span>{' '}
                  tu cita{' '}
                  <span
                    className={`reserva-underline-word ${
                      reservaUnderlined ? 'is-visible' : ''
                    }`}
                  >
                    online
                  </span>
                </>
              )}
            </h2>
            <p className="section-subtitle">
              {isAdmin
                ? 'Consulta qué huecos quedan libres u ocupados, conecta tu Apple Calendar, envía recordatorios automáticos y gestiona tus citas.'
                : 'Sigue los 4 pasos para reservar tu hueco (45 min por cita). Más abajo tienes tu sección separada de Mis Citas.'}
            </p>
          </div>

          {!session ? (
            <div className="booking-box" style={{ textAlign: 'center', padding: '36px 24px' }}>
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
          ) : isAdmin ? (
            /* =====================================================================
               VISTA EXCLUSIVA DEL BARBERO
               ===================================================================== */
            <div className="booking-box">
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
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setClientSearchOpen(true)}
                    className="btn-outline"
                    style={{ borderColor: '#B8A36E', color: '#B8A36E' }}
                  >
                    🔍 Buscar Cliente
                  </button>
                  <button type="button" onClick={handleLogout} className="btn-outline">
                    Cerrar Sesión
                  </button>
                </div>
              </div>

              {/* SINCRONIZACIÓN AUTOMÁTICA CON APPLE CALENDAR Y GOOGLE CALENDAR */}
              <div
                style={{
                  backgroundColor: '#1E1E1E',
                  border: '1px solid #B8A36E',
                  padding: '20px',
                  marginBottom: '24px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px',
                  }}
                >
                  <div>
                    <span className="booking-step-label" style={{ marginBottom: '4px' }}>
                      Apple Calendar Automático (iPhone / Mac)
                    </span>
                    <p style={{ color: '#CCCCCC', fontSize: '13px' }}>
                      Suscríbete una sola vez para que todas tus reservas, cambios y cancelaciones
                      se sincronicen automáticamente en la app Calendario de tu iPhone.
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <a
                      href={getBarberAppleWebcalUrl()}
                      className="btn-primary"
                      style={{ padding: '12px 18px' }}
                    >
                      Conectar Apple Calendar (1 toque)
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyBarberAppleCalendarUrl}
                      className="btn-outline"
                      style={{
                        padding: '12px 16px',
                        borderColor: '#B8A36E',
                        color: '#B8A36E',
                      }}
                    >
                      {copiedAppleUrlMsg ? '¡Enlace copiado!' : 'Copiar enlace'}
                    </button>
                  </div>
                </div>

                {unsyncedCalendarAppointments.length > 0 && (
                  <div
                    style={{
                      marginTop: '14px',
                      paddingTop: '14px',
                      borderTop: '1px solid #2A2A2A',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <p style={{ color: '#CCCCCC', fontSize: '13px' }}>
                      Tienes <strong style={{ color: '#FFFFFF' }}>{unsyncedCalendarAppointments.length}</strong> cita(s) pendiente(s) de anotar en Google Calendar.
                    </p>
                    <button
                      type="button"
                      disabled={syncingCalendarLoading}
                      onClick={handleSyncMissingToGoogleCalendar}
                      className="btn-outline"
                      style={{
                        padding: '10px 16px',
                        borderColor: '#B8A36E',
                        color: '#B8A36E',
                      }}
                    >
                      {syncingCalendarLoading
                        ? 'Pasando a Google Calendar...'
                        : `Pasar ${unsyncedCalendarAppointments.length} a Google Calendar`}
                    </button>
                  </div>
                )}

                {syncCalendarBanner && (
                  <p
                    className="barber-slide-anim"
                    style={{
                      color: '#B8A36E',
                      fontWeight: 700,
                      fontSize: '13px',
                      marginTop: '12px',
                      paddingTop: '10px',
                      borderTop: '1px solid #2A2A2A',
                    }}
                  >
                    {syncCalendarBanner}
                  </p>
                )}
              </div>

              {/* RECORDATORIOS AUTOMÁTICOS DEL DÍA DE ANTES (MAÑANA) */}
              <div
                style={{
                  backgroundColor: '#1E1E1E',
                  border: '1px solid #B8A36E',
                  padding: '20px',
                  marginBottom: '28px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px',
                  }}
                >
                  <div>
                    <span className="booking-step-label" style={{ marginBottom: '4px' }}>
                      Recordatorios del Día de Antes (Mañana)
                    </span>
                    <p style={{ color: '#CCCCCC', fontSize: '13px' }}>
                      {tomorrowAppointments.length > 0
                        ? `Tienes ${tomorrowAppointments.length} cita(s) para mañana (${pendingTomorrowAppointments.length} pendiente(s) de recordar).`
                        : 'No hay citas reservadas para mañana.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={remindingTomorrowLoading || tomorrowAppointments.length === 0}
                    onClick={handleRemindAllTomorrowAutomatically}
                    className="btn-primary"
                    style={{ padding: '14px 20px' }}
                  >
                    {remindingTomorrowLoading
                      ? 'Enviando recordatorios...'
                      : tomorrowAppointments.length === 0
                      ? 'Recordar a Todos (0 citas mañana)'
                      : pendingTomorrowAppointments.length > 0
                      ? `Recordar a Todos Automáticamente (${pendingTomorrowAppointments.length})`
                      : `Volver a Recordar a Todos (${tomorrowAppointments.length})`}
                  </button>
                </div>

                {remindTomorrowBanner && (
                  <p
                    className="barber-slide-anim"
                    style={{
                      color: '#B8A36E',
                      fontWeight: 700,
                      fontSize: '13px',
                      marginTop: '14px',
                      paddingTop: '12px',
                      borderTop: '1px solid #2A2A2A',
                    }}
                  >
                    {remindTomorrowBanner}
                  </p>
                )}

                {tomorrowAppointments.length > 0 && (
                  <div
                    style={{
                      marginTop: '16px',
                      paddingTop: '14px',
                      borderTop: '1px solid #2A2A2A',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <span style={{ fontSize: '12px', color: '#8E8E8E' }}>
                      Clientes de mañana (aviso rápido por WhatsApp si lo prefieres):
                    </span>
                    {tomorrowAppointments.map((appt) => {
                      const tStr = new Date(appt.start_time).toLocaleTimeString('es-ES', {
                        timeZone: 'Europe/Madrid',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={`tmw-${appt.id}`}
                          style={{
                            backgroundColor: '#141414',
                            border: '1px solid #2A2A2A',
                            padding: '10px 14px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <div style={{ fontSize: '13px', color: '#FFFFFF' }}>
                            <strong style={{ color: '#B8A36E' }}>{tStr}</strong> ·{' '}
                            <strong>{appt.client_name}</strong> ({appt.services?.name || 'Servicio'})
                            {appt.reminder_sent && (
                              <span
                                style={{
                                  marginLeft: '8px',
                                  border: '1px solid #B8A36E',
                                  color: '#B8A36E',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  textTransform: 'uppercase',
                                }}
                              >
                                Recordado
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBarberRemindClient(appt)}
                            className="btn-outline"
                            style={{
                              padding: '8px 12px',
                              fontSize: '12px',
                              borderColor: '#B8A36E',
                              color: '#B8A36E',
                            }}
                          >
                            WhatsApp 1 toque
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {activeAdminClientCancelled.length > 0 && (
                <div
                  className="barber-slide-anim"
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
                    Aviso: Clientes que han cancelado su cita ({activeAdminClientCancelled.length})
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {activeAdminClientCancelled.map((appt) => {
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

              {rescheduledToNotify.length > 0 && (
                <div
                  className="barber-slide-anim"
                  style={{
                    backgroundColor: '#1E1E1E',
                    border: '1px solid #B8A36E',
                    padding: '18px',
                    marginBottom: '24px',
                  }}
                >
                  <span className="booking-step-label" style={{ marginBottom: '10px' }}>
                    Cita reprogramada · Avisa al cliente por WhatsApp del nuevo horario
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {rescheduledToNotify.map((appt) => {
                      const dObj = new Date(appt.start_time);
                      const dStr = dObj.toLocaleDateString('es-ES', {
                        timeZone: 'Europe/Madrid',
                        weekday: 'long',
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
                            <strong>{appt.client_name}</strong> movido al{' '}
                            <span style={{ color: '#B8A36E', fontWeight: 700 }}>
                              {dStr} · {tStr}
                            </span>{' '}
                            · Tel: {appt.client_phone}
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => handleNotifyClientOfReschedule(appt)}
                              className="btn-primary"
                              style={{ padding: '10px 16px' }}
                            >
                              Avisar por WhatsApp
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRescheduledToNotify((prev) =>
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

              {barberCancelledToNotify.length > 0 && (
                <div
                  className="barber-slide-anim"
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

              {/* DESPLEGABLE PARA CAMBIAR HORARIOS */}
              <div
                style={{
                  border: '1px solid #2A2A2A',
                  backgroundColor: '#1E1E1E',
                  marginBottom: '28px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setScheduleDropdownOpen(!scheduleDropdownOpen)}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: '#FFFFFF',
                    padding: '16px 18px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span
                    className="font-heading"
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#B8A36E',
                    }}
                  >
                    Configurar Horarios, Descansos, Días Extra o Cancelar Días
                  </span>
                  <span style={{ color: '#B8A36E', fontWeight: 700, fontSize: '16px' }}>
                    {scheduleDropdownOpen ? '▲ Cerrar' : '▼ Abrir'}
                  </span>
                </button>

                {scheduleDropdownOpen && (
                  <div
                    className="barber-slide-anim"
                    style={{
                      borderTop: '1px solid #2A2A2A',
                      padding: '20px 18px',
                      backgroundColor: '#141414',
                    }}
                  >
                    <p style={{ color: '#CCCCCC', fontSize: '13px', marginBottom: '18px' }}>
                      Activa cada día de trabajo, marca si tienes{' '}
                      <strong style={{ color: '#FFFFFF' }}>descanso a mediodía</strong> y la web
                      calculará automáticamente los huecos de{' '}
                      <strong style={{ color: '#FFFFFF' }}>45 minutos</strong> por la mañana y por
                      la tarde.
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        marginBottom: '24px',
                      }}
                    >
                      {ORDERED_WEEK_DAYS.map((dayObj) => {
                        const cfg = weeklySchedule[dayObj.key] || {
                          enabled: false,
                          start: '16:15',
                          end: '20:00',
                          hasBreak: false,
                          breakStart: '14:00',
                          breakEnd: '16:15',
                        };
                        const generated = cfg.enabled
                          ? generateSlots45Min(cfg.start, cfg.end, {
                              hasBreak: cfg.hasBreak,
                              breakStart: cfg.breakStart,
                              breakEnd: cfg.breakEnd,
                            })
                          : [];
                        return (
                          <div
                            key={dayObj.key}
                            style={{
                              backgroundColor: '#1E1E1E',
                              border: cfg.enabled
                                ? '1px solid #B8A36E'
                                : '1px solid #2A2A2A',
                              padding: '14px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '10px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                              }}
                            >
                              <label
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '10px',
                                  minWidth: '130px',
                                  cursor: 'pointer',
                                  fontWeight: 700,
                                  color: cfg.enabled ? '#FFFFFF' : '#8E8E8E',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={cfg.enabled}
                                  onChange={() => handleToggleWeekDay(dayObj.key)}
                                  style={{ accentColor: '#B8A36E', width: '16px', height: '16px' }}
                                />
                                {dayObj.name}
                              </label>

                              {cfg.enabled ? (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    gap: '10px',
                                  }}
                                >
                                  <span style={{ fontSize: '12px', color: '#8E8E8E' }}>
                                    Horario:
                                  </span>
                                  <input
                                    type="time"
                                    value={cfg.start}
                                    onChange={(e) =>
                                      handleChangeWeekDayField(dayObj.key, 'start', e.target.value)
                                    }
                                    className="heritage-input"
                                    style={{ width: 'auto', padding: '8px 10px' }}
                                  />
                                  <span style={{ color: '#8E8E8E' }}>a</span>
                                  <input
                                    type="time"
                                    value={cfg.end}
                                    onChange={(e) =>
                                      handleChangeWeekDayField(dayObj.key, 'end', e.target.value)
                                    }
                                    className="heritage-input"
                                    style={{ width: 'auto', padding: '8px 10px' }}
                                  />

                                  <label
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      cursor: 'pointer',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      color: cfg.hasBreak ? '#B8A36E' : '#CCCCCC',
                                      padding: '6px 10px',
                                      border: '1px solid #2A2A2A',
                                      backgroundColor: '#141414',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(cfg.hasBreak)}
                                      onChange={() => handleToggleWeekDayBreak(dayObj.key)}
                                      style={{ accentColor: '#B8A36E' }}
                                    />
                                    Descanso
                                  </label>
                                </div>
                              ) : (
                                <span style={{ fontSize: '13px', color: '#8E8E8E' }}>
                                  Cerrado
                                </span>
                              )}
                            </div>

                            {cfg.enabled && cfg.hasBreak && (
                              <div
                                className="barber-slide-anim"
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  gap: '10px',
                                  backgroundColor: '#141414',
                                  border: '1px solid #2A2A2A',
                                  padding: '10px 12px',
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    color: '#B8A36E',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Descanso (comida):
                                </span>
                                <span style={{ fontSize: '12px', color: '#8E8E8E' }}>De</span>
                                <input
                                  type="time"
                                  value={cfg.breakStart || '13:45'}
                                  onChange={(e) =>
                                    handleChangeWeekDayField(
                                      dayObj.key,
                                      'breakStart',
                                      e.target.value
                                    )
                                  }
                                  className="heritage-input"
                                  style={{ width: 'auto', padding: '6px 10px' }}
                                />
                                <span style={{ fontSize: '12px', color: '#8E8E8E' }}>a</span>
                                <input
                                  type="time"
                                  value={cfg.breakEnd || '16:15'}
                                  onChange={(e) =>
                                    handleChangeWeekDayField(
                                      dayObj.key,
                                      'breakEnd',
                                      e.target.value
                                    )
                                  }
                                  className="heritage-input"
                                  style={{ width: 'auto', padding: '6px 10px' }}
                                />
                              </div>
                            )}

                            {cfg.enabled && (
                              <div style={{ fontSize: '12px', color: '#B8A36E' }}>
                                {generated.length > 0
                                  ? `${generated.length} citas: ${generated.join(', ')}`
                                  : 'Horario o descanso no válido (revisa que el descanso esté dentro del horario).'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #2A2A2A',
                        paddingTop: '20px',
                        marginBottom: '20px',
                      }}
                    >
                      <span className="booking-step-label" style={{ marginBottom: '10px' }}>
                        Habilitar un día extra puntual (ej. un martes o jueves concreto)
                      </span>

                      <div
                        style={{
                          backgroundColor: '#1E1E1E',
                          border: '1px solid #2A2A2A',
                          padding: '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '14px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '10px',
                            alignItems: 'center',
                          }}
                        >
                          <input
                            type="date"
                            min={todayIsoMadrid}
                            value={extraDateInput}
                            onChange={(e) => setExtraDateInput(e.target.value)}
                            className="heritage-input"
                            style={{ width: 'auto', padding: '10px 12px' }}
                          />
                          <span style={{ fontSize: '13px', color: '#CCCCCC' }}>De</span>
                          <input
                            type="time"
                            value={extraStartInput}
                            onChange={(e) => setExtraStartInput(e.target.value)}
                            className="heritage-input"
                            style={{ width: 'auto', padding: '10px 12px' }}
                          />
                          <span style={{ fontSize: '13px', color: '#CCCCCC' }}>a</span>
                          <input
                            type="time"
                            value={extraEndInput}
                            onChange={(e) => setExtraEndInput(e.target.value)}
                            className="heritage-input"
                            style={{ width: 'auto', padding: '10px 12px' }}
                          />
                        </div>

                        <div
                          style={{
                            backgroundColor: '#141414',
                            border: extraHasBreak
                              ? '1px solid #B8A36E'
                              : '1px solid #2A2A2A',
                            padding: '14px',
                          }}
                        >
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              cursor: 'pointer',
                              fontWeight: 700,
                              fontSize: '13px',
                              color: extraHasBreak ? '#B8A36E' : '#FFFFFF',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={extraHasBreak}
                              onChange={(e) => setExtraHasBreak(e.target.checked)}
                              style={{ accentColor: '#B8A36E', width: '16px', height: '16px' }}
                            />
                            ¿Quieres poner un descanso en este día? (ej. para ir a comer)
                          </label>

                          {extraHasBreak && (
                            <div
                              className="barber-slide-anim"
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: '10px',
                                marginTop: '12px',
                                paddingTop: '12px',
                                borderTop: '1px solid #2A2A2A',
                              }}
                            >
                              <span style={{ fontSize: '13px', color: '#CCCCCC' }}>
                                Descanso de
                              </span>
                              <input
                                type="time"
                                value={extraBreakStart}
                                onChange={(e) => setExtraBreakStart(e.target.value)}
                                className="heritage-input"
                                style={{ width: 'auto', padding: '8px 12px' }}
                              />
                              <span style={{ fontSize: '13px', color: '#CCCCCC' }}>a</span>
                              <input
                                type="time"
                                value={extraBreakEnd}
                                onChange={(e) => setExtraBreakEnd(e.target.value)}
                                className="heritage-input"
                                style={{ width: 'auto', padding: '8px 12px' }}
                              />
                            </div>
                          )}

                          <div style={{ fontSize: '12px', color: '#B8A36E', marginTop: '10px' }}>
                            {previewExtraSlots.length > 0
                              ? `Vista previa (${previewExtraSlots.length} citas de 45 min): ${previewExtraSlots.join(', ')}`
                              : 'Con esas horas no cabe ninguna cita de 45 min (revisa inicio, fin o descanso).'}
                          </div>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={handleAddExtraDay}
                            className="btn-outline"
                            style={{
                              padding: '12px 18px',
                              borderColor: '#B8A36E',
                              color: '#B8A36E',
                            }}
                          >
                            + Añadir Día Extra
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #2A2A2A',
                        paddingTop: '20px',
                        marginBottom: '20px',
                      }}
                    >
                      <span
                        className="booking-step-label"
                        style={{ marginBottom: '6px', color: '#FFFFFF' }}
                      >
                        Cancelar / Cerrar un día de trabajo concreto (ej. un viernes o sábado que no peles)
                      </span>
                      <p style={{ color: '#8E8E8E', fontSize: '12px', marginBottom: '12px' }}>
                        Los clientes no podrán reservar en la fecha que marques como cancelada.
                      </p>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '10px',
                          alignItems: 'center',
                        }}
                      >
                        <input
                          type="date"
                          min={todayIsoMadrid}
                          value={cancelDateInput}
                          onChange={(e) => setCancelDateInput(e.target.value)}
                          className="heritage-input"
                          style={{ width: 'auto', padding: '10px 12px' }}
                        />
                        <button
                          type="button"
                          onClick={handleAddCancelledDay}
                          className="btn-outline"
                          style={{
                            padding: '11px 16px',
                            borderColor: '#8B2635',
                            backgroundColor: '#2A1215',
                            color: '#FFFFFF',
                          }}
                        >
                          ✕ Cancelar Día de Trabajo
                        </button>
                      </div>
                    </div>

                    {dateOverrides.length > 0 && (
                      <div
                        style={{
                          borderTop: '1px solid #2A2A2A',
                          paddingTop: '18px',
                          marginBottom: '20px',
                        }}
                      >
                        <span className="booking-step-label" style={{ marginBottom: '10px' }}>
                          Días especiales configurados ({dateOverrides.length})
                        </span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {dateOverrides.map((ov) => {
                            const isCancelledDay = ov.enabled === false;
                            const ovSlots = isCancelledDay
                              ? []
                              : generateSlots45Min(ov.start, ov.end, {
                                  hasBreak: ov.hasBreak,
                                  breakStart: ov.breakStart,
                                  breakEnd: ov.breakEnd,
                                });
                            return (
                              <div
                                key={ov.date}
                                style={{
                                  backgroundColor: isCancelledDay ? '#2A1215' : '#1E1E1E',
                                  border: isCancelledDay
                                    ? '1px solid #8B2635'
                                    : '1px solid #B8A36E',
                                  padding: '10px 14px',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '10px',
                                }}
                              >
                                <div style={{ fontSize: '13px', color: '#FFFFFF' }}>
                                  <strong>{formatReadableIsoDate(ov.date)}</strong> ({ov.date}){' '}
                                  {isCancelledDay ? (
                                    <span
                                      style={{
                                        marginLeft: '6px',
                                        backgroundColor: '#8B2635',
                                        color: '#FFFFFF',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        textTransform: 'uppercase',
                                      }}
                                    >
                                      Día Cancelado (Cerrado)
                                    </span>
                                  ) : (
                                    <span style={{ color: '#B8A36E' }}>
                                      · Día Extra: {formatScheduleRangeLabel(ov)}
                                      {ov.hasBreak && ov.breakStart && ov.breakEnd
                                        ? ` (Descanso ${ov.breakStart}–${ov.breakEnd})`
                                        : ''}{' '}
                                      · {ovSlots.length} citas: {ovSlots.join(', ')}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOverride(ov.date)}
                                  className="btn-outline"
                                  style={{ padding: '6px 12px' }}
                                >
                                  {isCancelledDay ? 'Reactivar día' : 'Quitar'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {scheduleSavedMsg && (
                      <p
                        className="barber-slide-anim"
                        style={{
                          color: '#B8A36E',
                          fontWeight: 700,
                          fontSize: '14px',
                          marginBottom: '14px',
                        }}
                      >
                        {scheduleSavedMsg}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={savingSchedule}
                      onClick={handleSaveScheduleSettings}
                      className="btn-primary"
                      style={{ width: '100%' }}
                    >
                      {savingSchedule ? 'Guardando cambios...' : 'Guardar Cambios de Horario'}
                    </button>
                  </div>
                )}
              </div>

              {/* VISOR DE HUECOS LIBRES Y OCUPADOS POR DÍA */}
              <div
                style={{
                  backgroundColor: '#141414',
                  border: '1px solid #2A2A2A',
                  padding: '20px',
                  marginBottom: '28px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div>
                    <span className="booking-step-label" style={{ marginBottom: '4px' }}>
                      Agenda por Día y Huecos Libres
                    </span>
                    <p style={{ color: '#8E8E8E', fontSize: '13px' }}>
                      Pulsa un día para ver rápidamente qué horas están libres y cuáles están ocupadas.
                    </p>
                  </div>
                  {selectedDay && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={handleCopyFreeSlots}
                        className="btn-outline"
                        style={{
                          padding: '10px 14px',
                          borderColor: '#B8A36E',
                          color: '#B8A36E',
                        }}
                      >
                        {copiedFreeSlotsMsg ? '¡Huecos copiados!' : 'Copiar huecos libres'}
                      </button>
                      <button
                        type="button"
                        disabled={cancellingDayLoading}
                        onClick={handleQuickCancelSelectedDay}
                        className="btn-outline"
                        style={{
                          padding: '10px 14px',
                          borderColor: '#8B2635',
                          backgroundColor: '#2A1215',
                          color: '#FFFFFF',
                        }}
                      >
                        {cancellingDayLoading ? 'Cancelando día...' : 'Cancelar este día'}
                      </button>
                    </div>
                  )}
                </div>

                {openDays.length === 0 ? (
                  <p style={{ color: '#8E8E8E', fontSize: '14px' }}>
                    No hay días abiertos próximos. Abre el desplegable de arriba para activar días o quitar cancelaciones.
                  </p>
                ) : (
                  <div className="option-grid-4" style={{ marginBottom: '20px' }}>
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
                )}

                {selectedDay && (
                  <div key={selectedDay.isoDate} className="barber-slide-anim">
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: freeSlotsForSelectedDay.length > 0 ? '#B8A36E' : '#8E8E8E',
                        marginBottom: '14px',
                      }}
                    >
                      {selectedDay.label}: {freeSlotsForSelectedDay.length} hueco(s) libre(s) de{' '}
                      {selectedDay.slots.length} totales
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {selectedDay.slots.map((slot) => {
                        const isBooked =
                          bookedSlots.includes(slot) || dayBookedHoursSet.has(slot);
                        const isPastToday =
                          selectedDay.isoDate === todayIsoMadrid &&
                          timeToMinutes(slot) <= currentMinutesMadrid;

                        return (
                          <div
                            key={slot}
                            style={{
                              backgroundColor: isBooked || isPastToday ? '#1A1A1A' : '#1E1E1E',
                              border: '1px solid #2A2A2A',
                              padding: '12px 16px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              opacity: isBooked || isPastToday ? 0.65 : 1,
                            }}
                          >
                            <span
                              style={{
                                fontSize: '16px',
                                fontWeight: 700,
                                color: isBooked || isPastToday ? '#8E8E8E' : '#FFFFFF',
                              }}
                            >
                              {slot}
                            </span>
                            <span
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                                color: isBooked || isPastToday ? '#8E8E8E' : '#B8A36E',
                              }}
                            >
                              {isBooked ? 'Ocupada' : isPastToday ? 'Hora pasada' : 'Libre'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {reschedulingAppt && (
                <form
                  id="reschedule-editor"
                  className="barber-slide-anim"
                  onSubmit={handleConfirmReschedule}
                  style={{
                    backgroundColor: '#1E1E1E',
                    border: '1px solid #B8A36E',
                    padding: '20px',
                    marginBottom: '28px',
                  }}
                >
                  <span className="booking-step-label" style={{ marginBottom: '8px' }}>
                    Cambiar cita de {reschedulingAppt.client_name} (Cualquier día y hora)
                  </span>
                  <p style={{ color: '#CCCCCC', fontSize: '13px', marginBottom: '14px' }}>
                    Puedes elegir cualquier fecha (por ejemplo un martes) y la hora exacta a la
                    que quieras atenderle, aunque esté fuera de tu horario habitual.
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '12px',
                      alignItems: 'center',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '12px',
                          color: '#8E8E8E',
                          marginBottom: '4px',
                        }}
                      >
                        Nueva fecha
                      </label>
                      <input
                        type="date"
                        required
                        min={todayIsoMadrid}
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="heritage-input"
                        style={{ width: 'auto', padding: '10px 14px' }}
                      />
                    </div>
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '12px',
                          color: '#8E8E8E',
                          marginBottom: '4px',
                        }}
                      >
                        Nueva hora
                      </label>
                      <input
                        type="time"
                        required
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="heritage-input"
                        style={{ width: 'auto', padding: '10px 14px' }}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <button
                      type="submit"
                      disabled={rescheduleLoading}
                      className="btn-primary"
                      style={{ padding: '12px 20px' }}
                    >
                      {rescheduleLoading ? 'Guardando cambio...' : 'Confirmar Nueva Fecha/Hora'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReschedulingAppt(null)}
                      className="btn-outline"
                      style={{ padding: '12px 18px' }}
                    >
                      Cancelar edición
                    </button>
                  </div>
                </form>
              )}

              {/* DESPLEGABLE DE TODAS LAS CITAS RESERVADAS */}
              <div
                style={{
                  border: '1px solid #2A2A2A',
                  backgroundColor: '#1E1E1E',
                }}
              >
                <button
                  type="button"
                  onClick={() => setAppointmentsDropdownOpen(!appointmentsDropdownOpen)}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: '#FFFFFF',
                    padding: '16px 18px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span
                    className="font-heading"
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#B8A36E',
                    }}
                  >
                    Todas las Citas Reservadas ({activeAdminUpcoming.length})
                  </span>
                  <span style={{ color: '#B8A36E', fontWeight: 700, fontSize: '16px' }}>
                    {appointmentsDropdownOpen ? '▲ Cerrar' : '▼ Abrir'}
                  </span>
                </button>

                {appointmentsDropdownOpen && (
                  <div
                    className="barber-slide-anim"
                    style={{
                      borderTop: '1px solid #2A2A2A',
                      padding: '20px 18px',
                      backgroundColor: '#141414',
                    }}
                  >
                    {activeAdminUpcoming.length === 0 ? (
                      <p style={{ color: '#8E8E8E', fontSize: '14px' }}>
                        Aún no hay citas futuras reservadas.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        {activeAdminUpcoming.map((appt) => {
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
                                  {appt.rescheduled_by_barber && (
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
                                      Reprogramada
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
                                  style={{ padding: '12px 14px' }}
                                >
                                  {appt.reminder_sent ? 'Volver a Recordar' : 'Recordar WhatsApp'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openRescheduleEditor(appt)}
                                  className="btn-outline"
                                  style={{ padding: '12px 14px' }}
                                >
                                  Cambiar Cita
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBarberCancelClient(appt)}
                                  className="btn-outline"
                                  style={{
                                    padding: '12px 14px',
                                    borderColor: '#8B2635',
                                    color: '#FFFFFF',
                                  }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* =====================================================================
               VISTA DE CLIENTES
               ===================================================================== */
            <div>
              <div className="booking-box">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    paddingBottom: '22px',
                    marginBottom: '32px',
                    borderBottom: '1px solid #2A2A2A',
                  }}
                >
                  <div>
                    <span style={{ color: '#8E8E8E', fontSize: '13px' }}>Conectado como </span>
                    <strong style={{ color: '#FFFFFF' }}>{session.user.email}</strong>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <a
                      href="#mis-citas"
                      className="btn-outline"
                      style={{
                        padding: '10px 16px',
                        borderColor: '#B8A36E',
                        color: '#B8A36E',
                      }}
                    >
                      Ver Mis Citas ({activeUserAppointments.length}) ↓
                    </a>
                    <button type="button" onClick={handleLogout} className="btn-outline">
                      Cerrar Sesión
                    </button>
                  </div>
                </div>

                {feedback.text && (
                  <div
                    className="barber-slide-anim"
                    style={{
                      padding: '22px',
                      marginBottom: '32px',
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
                    {feedback.warning && (
                      <p style={{ fontSize: '12px', color: '#FF8A8A', marginBottom: '14px' }}>
                        {feedback.warning}
                      </p>
                    )}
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
                          <a
                            href={getAppleSingleIcsUrl(feedback.appointmentData.appointmentId)}
                            className="btn-outline"
                            style={{ padding: '16px 24px' }}
                          >
                            Apple Calendar (1 toque)
                          </a>
                        )}
                        <a
                          href={getAppleAutoSyncUrl(session.user.id)}
                          className="btn-outline"
                          style={{
                            padding: '16px 24px',
                            borderColor: '#B8A36E',
                            color: '#B8A36E',
                          }}
                        >
                          Sincronizar Auto (iPhone)
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleConfirmBooking}>
                  <div style={{ marginBottom: '36px' }}>
                    <span className="booking-step-label" style={{ marginBottom: '14px' }}>
                      Paso 1 · Elige tu servicio
                    </span>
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
                  </div>

                  <div style={{ marginBottom: '36px' }}>
                    <span className="booking-step-label" style={{ marginBottom: '14px' }}>
                      Paso 2 · Elige día disponible
                    </span>
                    {openDays.length === 0 ? (
                      <p style={{ color: '#8E8E8E', fontSize: '14px' }}>
                        No hay días abiertos disponibles en este momento. Escríbenos por WhatsApp para consultar.
                      </p>
                    ) : (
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
                    )}
                  </div>

                  <div style={{ marginBottom: '36px' }}>
                    <span className="booking-step-label" style={{ marginBottom: '14px' }}>
                      Paso 3 · Elige hora libre
                    </span>
                    <div className="option-grid-5">
                      {selectedDay?.slots.map((slot) => {
                        const isBooked = bookedSlots.includes(slot);
                        const isPastToday =
                          selectedDay.isoDate === todayIsoMadrid &&
                          timeToMinutes(slot) <= currentMinutesMadrid;
                        const disabled = isBooked || isPastToday;
                        const active = selectedTime === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={disabled}
                            onClick={() => setSelectedTime(slot)}
                            className={`select-tile ${active ? 'active' : ''}`}
                          >
                            <div style={{ fontSize: '15px', fontWeight: 700 }}>{slot}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ marginBottom: '32px' }}>
                    <label
                      htmlFor="clientPhone"
                      className="booking-step-label"
                      style={{ marginBottom: '12px' }}
                    >
                      Paso 4 · Tu número de teléfono (Obligatorio para aviso por WhatsApp) *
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
                      <p style={{ color: '#B8A36E', fontSize: '13px', marginTop: '10px' }}>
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
              </div>

              <div
                id="mis-citas"
                className="booking-box"
                style={{
                  marginTop: '56px',
                  scrollMarginTop: '100px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px',
                    paddingBottom: '20px',
                    marginBottom: '24px',
                    borderBottom: '1px solid #2A2A2A',
                  }}
                >
                  <div>
                    <h3
                      className="font-heading"
                      style={{
                        fontSize: '22px',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: '#FFFFFF',
                        marginBottom: '6px',
                      }}
                    >
                      Mis Citas ({activeUserAppointments.length})
                    </h3>
                    <p style={{ color: '#8E8E8E', fontSize: '13px' }}>
                      Aquí tienes tus reservas confirmadas, avisos de cambio y botones para tu calendario.
                    </p>
                  </div>

                  <a
                    href={getAppleAutoSyncUrl(session.user.id)}
                    className="btn-outline"
                    style={{
                      padding: '10px 16px',
                      fontSize: '12px',
                      borderColor: '#B8A36E',
                      color: '#B8A36E',
                    }}
                  >
                    Sincronizar Auto con Apple Calendar
                  </a>
                </div>

                {activeUserAppointments.length === 0 ? (
                  <p style={{ color: '#8E8E8E', fontSize: '14px', padding: '12px 0' }}>
                    No tienes ninguna cita pendiente ahora mismo. Puedes reservar arriba en 1 minuto.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    {activeUserAppointments.map((appt) => {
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
                      const wasRescheduledByBarber =
                        appt.status === 'confirmed' && appt.rescheduled_by_barber;

                      let previousFormatted = '';
                      if (wasRescheduledByBarber && appt.previous_start_time) {
                        const prevObj = new Date(appt.previous_start_time);
                        const prevDay = prevObj.toLocaleDateString('es-ES', {
                          timeZone: 'Europe/Madrid',
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        });
                        const prevTime = prevObj.toLocaleTimeString('es-ES', {
                          timeZone: 'Europe/Madrid',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        previousFormatted = `${prevDay} a las ${prevTime}`;
                      }

                      const calLink = buildGoogleCalendarUrl({
                        serviceName: appt.services?.name || 'Barbería',
                        startTime: appt.start_time,
                        endTime: appt.end_time,
                      });

                      return (
                        <div
                          key={appt.id}
                          style={{
                            backgroundColor: wasCancelledByBarber ? '#2A1215' : '#1E1E1E',
                            border: wasCancelledByBarber
                              ? '1px solid #8B2635'
                              : wasRescheduledByBarber
                              ? '1px solid #B8A36E'
                              : '1px solid #2A2A2A',
                            padding: '20px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '16px',
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: '10px',
                                fontWeight: 700,
                                fontSize: '16px',
                                color: '#FFFFFF',
                              }}
                            >
                              <span>
                                {appt.services?.name || 'Servicio'} · {formattedTime}
                              </span>
                              {wasCancelledByBarber && (
                                <span
                                  style={{
                                    backgroundColor: '#8B2635',
                                    color: '#FFFFFF',
                                    fontSize: '11px',
                                    padding: '3px 8px',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Cancelada por la barbería
                                </span>
                              )}
                              {wasRescheduledByBarber && (
                                <span
                                  style={{
                                    backgroundColor: '#B8A36E',
                                    color: '#FFFFFF',
                                    fontSize: '11px',
                                    padding: '3px 8px',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Modificada por la barbería
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '14px', color: '#CCCCCC', marginTop: '6px' }}>
                              {formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1)} · Tel:{' '}
                              {appt.client_phone}
                            </div>
                            {wasRescheduledByBarber && (
                              <div style={{ fontSize: '13px', color: '#B8A36E', marginTop: '8px' }}>
                                Tu cita ha sido cambiada por el barbero
                                {previousFormatted ? ` (antes: ${previousFormatted})` : ''}.
                              </div>
                            )}
                            {wasCancelledByBarber && (
                              <div style={{ fontSize: '13px', color: '#FFFFFF', marginTop: '8px' }}>
                                Lo sentimos, esta cita ha sido cancelada por el barbero. Puedes
                                reservar otro hueco arriba o escribirnos por WhatsApp.
                              </div>
                            )}
                          </div>

                          {wasCancelledByBarber ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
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
                              <button
                                type="button"
                                onClick={() => handleDismissBarberCancellation(appt.id)}
                                className="btn-outline"
                                style={{ padding: '12px 18px' }}
                              >
                                Entendido
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                              <a
                                href={calLink}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-primary"
                                style={{ padding: '12px 16px' }}
                              >
                                Google Calendar
                              </a>
                              <a
                                href={getAppleSingleIcsUrl(appt.id)}
                                className="btn-outline"
                                style={{ padding: '12px 16px' }}
                              >
                                Apple Calendar
                              </a>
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
      </section>

      {/* 5. BRAND INFO & DIRECT CONTACT FOOTER (#000000) */}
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
              {ORDERED_WEEK_DAYS.map((d) => {
                const cfg = weeklySchedule[d.key] || { enabled: false };
                return (
                  <React.Fragment key={d.key}>
                    <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#FFFFFF' }}>
                      {d.name}
                    </span>
                    <span style={{ color: '#CCCCCC' }}>
                      {cfg.enabled ? formatScheduleRangeLabel(cfg) : 'Cerrado'}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>

            <h2 className="section-h2" style={{ marginBottom: '12px' }}>
              Ubicación y Contacto
            </h2>
            <p style={{ marginBottom: '16px' }}>
              <a
                href="https://www.google.com/maps/place/C.+Angustias,+5,+23680+Alcal%C3%A1+la+Real,+Ja%C3%A9n"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: '#1A1A1A',
                  border: '1px solid #2A2A2A',
                  padding: '12px 20px',
                  transition: 'border-color 0.2s ease, background-color 0.2s ease',
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = '#B8A36E';
                  e.currentTarget.style.backgroundColor = '#1E1E1E';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = '#2A2A2A';
                  e.currentTarget.style.backgroundColor = '#1A1A1A';
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#B8A36E"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span style={{ fontWeight: 600 }}>
                  C. Angustias, 5, 23680 Alcalá la Real, Jaén
                </span>
                <span style={{ color: '#B8A36E', fontSize: '12px', marginLeft: '4px' }}>
                  (Ver en Google Maps ↗)
                </span>
              </a>
            </p>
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
