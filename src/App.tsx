import React, { useState, useEffect } from 'react';
import { EventItem, Booking, Language } from './types';
import { INITIAL_EVENTS } from './data/events';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { EventGrid } from './components/EventGrid';
import { BookingModal } from './components/BookingModal';
import { LookupPage } from './components/LookupPage';
import { AdminPage } from './components/AdminPage';
import { ScannerPage } from './components/ScannerPage';
import { TicketPassModal } from './components/TicketPassModal';
import { MyBookingsDrawer } from './components/MyBookingsDrawer';
import { EventDetailModal } from './components/EventDetailModal';
import { Footer } from './components/Footer';
import { ClickRippleLayer, ToastContainer, ToastItem } from './components/MotionEffects';
import { ErrorBoundary } from './components/ErrorBoundary';
import { cancelBookingInDb } from './services/bookingsDb';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('tazkarti_lang');
    return (saved as Language) || 'ar';
  });

  const [events] = useState<EventItem[]>(INITIAL_EVENTS);
  const mainEvent = events[0];

  const [bookings, setBookings] = useState<Booking[]>(() => {
    const saved = localStorage.getItem('tazkarti_church_bookings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(['church-eid-2027']);

  const checkIsAdminRoute = () => {
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    const hash = window.location.hash.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return (
      pathname === '/admin' ||
      pathname.endsWith('/admin') ||
      hash === '#admin' ||
      hash === '#/admin' ||
      hash.startsWith('#admin/') ||
      hash.startsWith('#/admin/') ||
      params.get('page') === 'admin'
    );
  };

  const checkIsScannerRoute = () => {
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    const hash = window.location.hash.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return (
      pathname === '/scanner' ||
      pathname.endsWith('/scanner') ||
      hash === '#scanner' ||
      hash === '#/scanner' ||
      hash.startsWith('#scanner/') ||
      hash.startsWith('#/scanner/') ||
      params.get('page') === 'scanner'
    );
  };

  const [activeBookingEvent, setActiveBookingEvent] = useState<EventItem | null>(null);
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => checkIsAdminRoute());
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(() => checkIsScannerRoute());
  const [lookupInitialCode, setLookupInitialCode] = useState('');
  const [activeDetailEvent, setActiveDetailEvent] = useState<EventItem | null>(null);
  const [activeTicketPass, setActiveTicketPass] = useState<Booking | null>(null);
  const [isMyBookingsOpen, setIsMyBookingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (message: string, type: ToastItem['type'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3300);
  };

  const dismissToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('tazkarti_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('tazkarti_church_bookings', JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    const onRouteChange = () => {
      setIsAdminOpen(checkIsAdminRoute());
      setIsScannerOpen(checkIsScannerRoute());
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  const handleToggleWishlist = (eventId: string) => {
    setWishlistIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  };

  const handleBookingConfirmed = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);
    pushToast(
      lang === 'ar'
        ? `تم تأكيد حجزك بنجاح! كود التعريف: ${newBooking.bookingId}`
        : `Booking confirmed! Code: ${newBooking.bookingId}`,
      'success'
    );
  };

  const handleUpdateBooking = (updated: Booking) => {
    setBookings((prev) => {
      const exists = prev.some((b) => b.bookingId === updated.bookingId);
      if (exists) {
        return prev.map((b) => (b.bookingId === updated.bookingId ? updated : b));
      }
      return [updated, ...prev];
    });
  };

  const handleOpenLookup = (code = '') => {
    setActiveBookingEvent(null);
    setLookupInitialCode(code);
    setIsLookupOpen(true);
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.bookingId === bookingId ? { ...b, status: 'cancelled' } : b))
    );
    void cancelBookingInDb(bookingId).catch(() => {});
    pushToast(
      lang === 'ar' ? `تم إلغاء الحجز رقم ${bookingId}` : `Booking ${bookingId} cancelled`,
      'warning'
    );
  };

  const handleScrollTo = (sectionId: string) => {
    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <ErrorBoundary>
    <div className="min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col font-sans selection:bg-[#FACC15] selection:text-[#111113]">
      {/* Global Click Ripple Layer */}
      <ClickRippleLayer />

      {/* Show Dedicated Scanner Page, Admin Panel, Full-Page Booking Flow, Lookup Code Page, OR Main Landing Page */}
      {isScannerOpen ? (
        <ScannerPage
          event={mainEvent}
          onGoToAdmin={() => {
            setIsScannerOpen(false);
            setIsAdminOpen(true);
            window.history.pushState(null, '', '/admin');
          }}
          lang={lang}
        />
      ) : isAdminOpen ? (
        <AdminPage
          event={mainEvent}
          onClose={() => {
            setIsAdminOpen(false);
            const cleanedPath =
              window.location.pathname.replace(/\/admin\/?$/i, '') || '/';
            const params = new URLSearchParams(window.location.search);
            if (params.get('page') === 'admin') {
              params.delete('page');
            }
            const qs = params.toString();
            const cleanedHash = window.location.hash.toLowerCase().includes('admin')
              ? ''
              : window.location.hash;
            window.history.replaceState(
              null,
              '',
              `${cleanedPath}${qs ? `?${qs}` : ''}${cleanedHash}`
            );
          }}
          lang={lang}
        />
      ) : activeBookingEvent ? (
        <BookingModal
          event={activeBookingEvent}
          isOpen={true}
          onClose={() => setActiveBookingEvent(null)}
          onBookingConfirmed={handleBookingConfirmed}
          onViewPass={(booking) => setActiveTicketPass(booking)}
          onOpenLookup={handleOpenLookup}
          lang={lang}
        />
      ) : isLookupOpen ? (
        <LookupPage
          bookings={bookings}
          event={mainEvent}
          initialCode={lookupInitialCode}
          onUpdateBooking={handleUpdateBooking}
          onClose={() => {
            setIsLookupOpen(false);
            setLookupInitialCode('');
          }}
          lang={lang}
        />
      ) : (
        <>
          {/* Header */}
          <Header
            lang={lang}
            onToggleLang={() => {
              setLang((prev) => {
                const next = prev === 'ar' ? 'en' : 'ar';
                pushToast(
                  next === 'ar' ? 'تم التبديل إلى اللغة العربية' : 'Switched to English',
                  'info'
                );
                return next;
              });
            }}
            bookingsCount={bookings.filter((b) => b.status === 'confirmed').length}
            onOpenBookings={() => setIsMyBookingsOpen(true)}
            onBookNow={() => setActiveBookingEvent(mainEvent)}
            onOpenLookup={() => handleOpenLookup('')}
            onScrollToSection={handleScrollTo}
          />

          {/* Main Single Event Body */}
          <div className="flex-1 flex flex-col">
            {/* Dedicated Hero Banner for the Feast Celebration */}
            <HeroBanner
              onBookNow={() => setActiveBookingEvent(mainEvent)}
              onOpenLookup={() => handleOpenLookup('')}
              onViewDetails={() => setActiveDetailEvent(mainEvent)}
              lang={lang}
            />

            {/* Dedicated Event Details, Program, and Seating Information */}
            <EventGrid
              events={events}
              onBookEvent={(event) => setActiveBookingEvent(event)}
              onViewEventDetails={(event) => setActiveDetailEvent(event)}
              wishlistIds={wishlistIds}
              onToggleWishlist={handleToggleWishlist}
              lang={lang}
            />
          </div>

          {/* Simple Light Footer */}
          <Footer lang={lang} />
        </>
      )}

      {/* Electronic Boarding Pass / E-Ticket Modal with St. Mark Church branding */}
      <TicketPassModal
        booking={activeTicketPass}
        isOpen={!!activeTicketPass}
        onClose={() => setActiveTicketPass(null)}
        lang={lang}
      />

      {/* Event Details Synopsis Modal */}
      <EventDetailModal
        event={activeDetailEvent}
        isOpen={!!activeDetailEvent}
        onClose={() => setActiveDetailEvent(null)}
        onBookNow={(event) => {
          setActiveDetailEvent(null);
          setActiveBookingEvent(event);
        }}
        lang={lang}
      />

      {/* My Bookings & Passes Drawer */}
      <MyBookingsDrawer
        isOpen={isMyBookingsOpen}
        onClose={() => setIsMyBookingsOpen(false)}
        bookings={bookings}
        onCancelBooking={handleCancelBooking}
        onViewTicket={(booking) => {
          setIsMyBookingsOpen(false);
          setActiveTicketPass(booking);
        }}
        lang={lang}
      />

    </div>
    </ErrorBoundary>
  );
}
