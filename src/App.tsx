import React, { useState, useEffect, useCallback, useRef } from 'react';
import { EventItem, Booking, Language } from './types';
import { SiteConfig } from './types/siteConfig';
import { INITIAL_EVENTS } from './data/events';
import { DEFAULT_SITE_CONFIG } from './data/defaultSiteConfig';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { EventGrid } from './components/EventGrid';
import { BookingModal } from './components/BookingModal';
import { LookupPage } from './components/LookupPage';
import { AdminPage } from './components/AdminPage';
import { ScannerPage } from './components/ScannerPage';
import { DeveloperPage } from './components/DeveloperPage';
import { TicketPassModal } from './components/TicketPassModal';
import { MyBookingsDrawer } from './components/MyBookingsDrawer';
import { EventDetailModal } from './components/EventDetailModal';
import { Footer } from './components/Footer';
import { ClickRippleLayer } from './components/MotionEffects';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MaintenanceView } from './components/MaintenanceView';
import { ChristmasPhotoWallPage } from './components/ChristmasPhotoWallPage';
import { ChristmasWallBanner } from './components/ChristmasWallBanner';
import { ChristmasPromoModal } from './components/ChristmasPromoModal';
import { NewYearCountdownBanner, NEW_YEAR_TARGET_MS } from './components/NewYearCountdownBanner';
import { NewYearCelebrationOverlay } from './components/NewYearCelebrationOverlay';
import { cancelBookingInDb, getTotalBookingsCountInDb } from './services/bookingsDb';
import { subscribeToSiteConfig } from './services/siteConfigDb';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('tazkarti_lang');
    return (saved as Language) || 'ar';
  });

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [hasLoadedSiteConfig, setHasLoadedSiteConfig] = useState<boolean>(false);
  const [totalBookingsCount, setTotalBookingsCount] = useState<number>(0);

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

  const checkIsDevRoute = () => {
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    const hash = window.location.hash.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return (
      pathname === '/dev' ||
      pathname === '/developer' ||
      pathname.endsWith('/dev') ||
      pathname.endsWith('/developer') ||
      hash === '#dev' ||
      hash === '#/dev' ||
      hash.startsWith('#dev/') ||
      hash.startsWith('#/dev/') ||
      params.get('page') === 'dev'
    );
  };

  const checkIsChristmasWallRoute = () => {
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    const hash = window.location.hash.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return (
      pathname === '/christmas-wall' ||
      pathname.endsWith('/christmas-wall') ||
      hash === '#christmas-wall' ||
      hash === '#/christmas-wall' ||
      params.get('page') === 'christmas-wall'
    );
  };

  const getInitialTicketCode = () => {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('ticket') || params.get('code') || '').trim();
    return /^[0-9]{4}$/.test(raw) ? raw : '';
  };

  const initialTicketCode = getInitialTicketCode();
  const initialIsAdmin = checkIsAdminRoute();
  const initialIsScanner = checkIsScannerRoute();
  const initialIsDev = checkIsDevRoute();
  const initialIsChristmasWall = checkIsChristmasWallRoute();

  const [activeBookingEvent, setActiveBookingEvent] = useState<EventItem | null>(null);
  const [isLookupOpen, setIsLookupOpen] = useState<boolean>(
    Boolean(initialTicketCode) &&
      !initialIsAdmin &&
      !initialIsScanner &&
      !initialIsDev &&
      !initialIsChristmasWall
  );
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(initialIsAdmin);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(initialIsScanner);
  const [isDevOpen, setIsDevOpen] = useState<boolean>(initialIsDev);
  const [isChristmasWallOpen, setIsChristmasWallOpen] = useState<boolean>(initialIsChristmasWall);
  const [lookupInitialCode, setLookupInitialCode] = useState(initialTicketCode);
  const [activeDetailEvent, setActiveDetailEvent] = useState<EventItem | null>(null);
  const [activeTicketPass, setActiveTicketPass] = useState<Booking | null>(null);
  const [isMyBookingsOpen, setIsMyBookingsOpen] = useState(false);
  const isPublicLanding =
    !initialIsAdmin &&
    !initialIsScanner &&
    !initialIsDev &&
    !initialIsChristmasWall &&
    !initialTicketCode;

  const [showChristmasPromo, setShowChristmasPromo] = useState<boolean>(false);
  const [showNewYearCelebration, setShowNewYearCelebration] = useState<boolean>(false);
  const showPromoAfterIntroRef = useRef<boolean>(false);
  const hasTriggeredAutoCelebrationRef = useRef<boolean>(false);
  const didRunInitialEntranceRef = useRef<boolean>(false);

  const handleCloseNewYearCelebration = useCallback(() => {
    setShowNewYearCelebration(false);
    if (showPromoAfterIntroRef.current) {
      showPromoAfterIntroRef.current = false;
      setShowChristmasPromo(true);
    }
  }, []);

  const handleTriggerNewYearCelebration = useCallback(
    (autoTriggered: boolean) => {
      if (!siteConfig.festive.newYearCelebrationEnabled) return;
      if (autoTriggered) {
        if (hasTriggeredAutoCelebrationRef.current) return;
        hasTriggeredAutoCelebrationRef.current = true;
      } else {
        showPromoAfterIntroRef.current = false;
      }
      setShowChristmasPromo(false);
      setShowNewYearCelebration(true);
    },
    [siteConfig.festive.newYearCelebrationEnabled]
  );

  // Real-time subscription to global Developer SiteConfig
  useEffect(() => {
    const unsubscribe = subscribeToSiteConfig(
      (cfg) => {
        setSiteConfig(cfg);
        setHasLoadedSiteConfig(true);
      },
      () => {
        setHasLoadedSiteConfig(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Decide the initial entrance overlay once live Firestore config arrives
  useEffect(() => {
    if (!hasLoadedSiteConfig || didRunInitialEntranceRef.current) return;
    didRunInitialEntranceRef.current = true;
    if (!isPublicLanding) return;

    const festive = siteConfig.festive;
    const shouldCelebrateNow =
      festive.newYearCelebrationEnabled &&
      (festive.forceShowNewYearCelebration || Date.now() >= NEW_YEAR_TARGET_MS);

    if (shouldCelebrateNow) {
      hasTriggeredAutoCelebrationRef.current = true;
      showPromoAfterIntroRef.current = festive.showChristmasPromo;
      setShowNewYearCelebration(true);
      setShowChristmasPromo(false);
    } else if (festive.showChristmasPromo) {
      setShowChristmasPromo(true);
    }
  }, [hasLoadedSiteConfig, isPublicLanding, siteConfig.festive]);

  // Reflect live disable switches immediately
  useEffect(() => {
    if (!siteConfig.festive.newYearCelebrationEnabled && showNewYearCelebration) {
      showPromoAfterIntroRef.current = false;
      setShowNewYearCelebration(false);
    }
  }, [siteConfig.festive.newYearCelebrationEnabled, showNewYearCelebration]);

  useEffect(() => {
    if (!siteConfig.festive.showChristmasPromo && showChristmasPromo) {
      setShowChristmasPromo(false);
    }
  }, [siteConfig.festive.showChristmasPromo, showChristmasPromo]);

  // Trigger midnight celebration even if the countdown banner itself is hidden
  useEffect(() => {
    if (
      !hasLoadedSiteConfig ||
      !isPublicLanding ||
      siteConfig.festive.showNewYearCountdown ||
      !siteConfig.festive.newYearCelebrationEnabled ||
      hasTriggeredAutoCelebrationRef.current
    ) {
      return;
    }
    const msLeft = NEW_YEAR_TARGET_MS - Date.now();
    if (msLeft <= 0) {
      handleTriggerNewYearCelebration(true);
      return;
    }
    const timeoutId = window.setTimeout(() => {
      handleTriggerNewYearCelebration(true);
    }, Math.min(msLeft, 2_147_483_647));
    return () => window.clearTimeout(timeoutId);
  }, [
    hasLoadedSiteConfig,
    isPublicLanding,
    siteConfig.festive.showNewYearCountdown,
    siteConfig.festive.newYearCelebrationEnabled,
    handleTriggerNewYearCelebration,
  ]);

  // Check active registration count against maxCapacity when on public booking view
  useEffect(() => {
    if (!isAdminOpen && !isScannerOpen && !isDevOpen && siteConfig.site.maxCapacity > 0) {
      void getTotalBookingsCountInDb().then(setTotalBookingsCount);
    }
  }, [isAdminOpen, isScannerOpen, isDevOpen, siteConfig.site.maxCapacity, bookings.length]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('tazkarti_lang', lang);
  }, [lang]);

  useEffect(() => {
    const preset = siteConfig.theme?.preset || 'default';
    if (preset === 'default') {
      document.documentElement.removeAttribute('data-site-theme');
    } else {
      document.documentElement.setAttribute('data-site-theme', preset);
    }
  }, [siteConfig.theme?.preset]);

  useEffect(() => {
    localStorage.setItem('tazkarti_church_bookings', JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    const onRouteChange = () => {
      setIsAdminOpen(checkIsAdminRoute());
      setIsScannerOpen(checkIsScannerRoute());
      setIsDevOpen(checkIsDevRoute());
      setIsChristmasWallOpen(checkIsChristmasWallRoute());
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
    setTotalBookingsCount((c) => c + 1);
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
    if (!siteConfig.site.lookupEnabled) return;
    setActiveBookingEvent(null);
    setLookupInitialCode(code);
    setIsLookupOpen(true);
  };

  const handleOpenChristmasWall = () => {
    showPromoAfterIntroRef.current = false;
    setShowNewYearCelebration(false);
    setShowChristmasPromo(false);
    setActiveBookingEvent(null);
    setIsLookupOpen(false);
    setIsChristmasWallOpen(true);
    window.history.pushState(null, '', '/christmas-wall');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleCloseChristmasWall = () => {
    setIsChristmasWallOpen(false);
    const cleanedPath =
      window.location.pathname.replace(/\/christmas-wall\/?$/i, '') || '/';
    const params = new URLSearchParams(window.location.search);
    if (params.get('page') === 'christmas-wall') {
      params.delete('page');
    }
    const qs = params.toString();
    const cleanedHash = window.location.hash.toLowerCase().includes('christmas-wall')
      ? ''
      : window.location.hash;
    window.history.replaceState(
      null,
      '',
      `${cleanedPath}${qs ? `?${qs}` : ''}${cleanedHash}`
    );
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.bookingId === bookingId ? { ...b, status: 'cancelled' } : b))
    );
    void cancelBookingInDb(bookingId).catch(() => {});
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

  const isCapacityFull =
    siteConfig.site.maxCapacity > 0 && totalBookingsCount >= siteConfig.site.maxCapacity;
  const isBookingAllowed = siteConfig.site.isBookingOpen && !isCapacityFull;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col font-sans selection:bg-[#FACC15] selection:text-[#111113]">
        <ClickRippleLayer />

        {/* 1. Dedicated Developer Master Portal (/dev) */}
        {isDevOpen ? (
          <DeveloperPage
            event={mainEvent}
            siteConfig={siteConfig}
            lang={lang}
            onToggleLang={() => {
              setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
            }}
            onExitToSite={() => {
              setIsDevOpen(false);
              window.history.replaceState(null, '', '/');
            }}
          />
        ) : /* 2. Dedicated QR Scanner Page (/scanner) */
        isScannerOpen ? (
          <ScannerPage
            event={mainEvent}
            siteConfig={siteConfig}
            onGoToAdmin={() => {
              setIsScannerOpen(false);
              setIsAdminOpen(true);
              window.history.pushState(null, '', '/admin');
            }}
            lang={lang}
          />
        ) : /* 3. Admin Control Panel (/admin) */
        isAdminOpen ? (
          <AdminPage
            event={mainEvent}
            siteConfig={siteConfig}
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
        ) : /* 4. Christmas Photo Wall Page (/christmas-wall) */
        isChristmasWallOpen ? (
          <ChristmasPhotoWallPage
            lang={lang}
            siteConfig={siteConfig}
            onExitToSite={handleCloseChristmasWall}
          />
        ) : /* 5. Global Maintenance Mode Gate (Public Site Only) */
        siteConfig.site.isMaintenanceMode ? (
          <MaintenanceView
            event={mainEvent}
            siteConfig={siteConfig}
            lang={lang}
            onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          />
        ) : /* 6. Full-Page Booking Form */
        activeBookingEvent && isBookingAllowed ? (
          <BookingModal
            event={activeBookingEvent}
            isOpen={true}
            onClose={() => setActiveBookingEvent(null)}
            onBookingConfirmed={handleBookingConfirmed}
            onViewPass={(booking) => setActiveTicketPass(booking)}
            onOpenLookup={siteConfig.site.lookupEnabled ? handleOpenLookup : undefined}
            lang={lang}
            siteConfig={siteConfig}
          />
        ) : /* 7. Lookup Code Page */
        isLookupOpen && siteConfig.site.lookupEnabled ? (
          <LookupPage
            bookings={bookings}
            event={mainEvent}
            initialCode={lookupInitialCode}
            onUpdateBooking={handleUpdateBooking}
            onClose={() => {
              setIsLookupOpen(false);
              setLookupInitialCode('');
              const params = new URLSearchParams(window.location.search);
              if (params.has('ticket') || params.has('code')) {
                params.delete('ticket');
                params.delete('code');
                const qs = params.toString();
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
                );
              }
            }}
            lang={lang}
            siteConfig={siteConfig}
          />
        ) : (
          /* 8. Main Public Landing Page */
          <>
            <Header
              lang={lang}
              onToggleLang={() => {
                setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
              }}
              bookingsCount={bookings.filter((b) => b.status === 'confirmed').length}
              onOpenBookings={() => setIsMyBookingsOpen(true)}
              onBookNow={() => {
                if (isBookingAllowed) setActiveBookingEvent(mainEvent);
              }}
              onOpenLookup={() => handleOpenLookup('')}
              onOpenChristmasWall={handleOpenChristmasWall}
              onScrollToSection={handleScrollTo}
              lookupEnabled={siteConfig.site.lookupEnabled}
              isBookingAllowed={isBookingAllowed}
            />

            <div className="flex-1 flex flex-col">
              {siteConfig.festive.showNewYearCountdown && (
                <div className="bg-[#EFECE6] pt-2">
                  <NewYearCountdownBanner
                    lang={lang}
                    celebrationEnabled={siteConfig.festive.newYearCelebrationEnabled}
                    onTriggerCelebration={handleTriggerNewYearCelebration}
                  />
                </div>
              )}

              <HeroBanner
                onBookNow={() => {
                  if (isBookingAllowed) setActiveBookingEvent(mainEvent);
                }}
                onOpenLookup={() => handleOpenLookup('')}
                onViewDetails={() => setActiveDetailEvent(mainEvent)}
                lang={lang}
                siteConfig={siteConfig}
                isCapacityFull={isCapacityFull}
              />

              <EventGrid
                events={events}
                onBookEvent={(event) => {
                  if (isBookingAllowed) setActiveBookingEvent(event);
                }}
                onViewEventDetails={(event) => setActiveDetailEvent(event)}
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                lang={lang}
                siteConfig={siteConfig}
              />

              <ChristmasWallBanner
                lang={lang}
                onOpenChristmasWall={handleOpenChristmasWall}
              />
            </div>

            <Footer lang={lang} siteConfig={siteConfig} />

            <ChristmasPromoModal
              isOpen={showChristmasPromo && !showNewYearCelebration}
              lang={lang}
              onSkip={() => setShowChristmasPromo(false)}
              onGoToTree={handleOpenChristmasWall}
            />

            <NewYearCelebrationOverlay
              isOpen={showNewYearCelebration}
              lang={lang}
              onClose={handleCloseNewYearCelebration}
            />
          </>
        )}

        <TicketPassModal
          booking={activeTicketPass}
          isOpen={!!activeTicketPass}
          onClose={() => setActiveTicketPass(null)}
          lang={lang}
        />

        <EventDetailModal
          event={activeDetailEvent}
          isOpen={!!activeDetailEvent}
          onClose={() => setActiveDetailEvent(null)}
          onBookNow={(event) => {
            setActiveDetailEvent(null);
            if (isBookingAllowed) setActiveBookingEvent(event);
          }}
          lang={lang}
        />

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
