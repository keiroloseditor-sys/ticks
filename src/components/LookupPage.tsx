import React, { useState, useEffect } from 'react';
import { Booking, EventItem, Language } from '../types';
import {
  ArrowRight,
  ArrowLeft,
  Search,
  Check,
  Ticket,
  Pencil,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import { AnimatedTicketCard } from './AnimatedTicketCard';
import { buildBookingQRPayload } from './RealQRCode';
import { Footer } from './Footer';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import { getBookingByCode, updateBookingInDb } from '../services/bookingsDb';

interface LookupPageProps {
  bookings: Booking[];
  event: EventItem;
  initialCode?: string;
  onUpdateBooking: (updated: Booking) => void;
  onClose: () => void;
  lang: Language;
  siteConfig?: SiteConfig;
}

export const LookupPage: React.FC<LookupPageProps> = ({
  bookings,
  event,
  initialCode = '',
  onUpdateBooking,
  onClose,
  lang,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const isAr = lang === 'ar';
  const areaList = siteConfig.form.areas.length > 0 ? siteConfig.form.areas : DEFAULT_SITE_CONFIG.form.areas;
  const allowUserEdit = siteConfig.form.allowUserEditBooking;

  const [codeInput, setCodeInput] = useState(initialCode);
  const [matchedBooking, setMatchedBooking] = useState<Booking | null>(() => {
    if (!initialCode.trim()) return null;
    const normalized = initialCode.trim();
    return bookings.find((b) => b.bookingId === normalized) || null;
  });
  const [notFound, setNotFound] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'ticket' | 'edit'>('ticket');

  // Edit form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [isDeacon, setIsDeacon] = useState<boolean | null>(null);
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [age, setAge] = useState('');
  const [statusType, setStatusType] = useState<'student' | 'graduate' | null>(null);
  const [formError, setFormError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    if (matchedBooking) {
      setFullName(matchedBooking.attendee.fullName || '');
      setPhone(matchedBooking.attendee.phone || '');
      setSecondaryPhone(matchedBooking.attendee.secondaryPhone || '');
      setGender(matchedBooking.attendee.gender || null);
      setIsDeacon(
        matchedBooking.attendee.gender === 'male'
          ? Boolean(matchedBooking.attendee.isDeacon)
          : null
      );
      setArea(matchedBooking.attendee.area || '');
      setAddress(matchedBooking.attendee.address || '');
      setAge(matchedBooking.attendee.age || '');
      setStatusType(matchedBooking.attendee.statusType || null);
      setFormError('');
    }
  }, [matchedBooking]);

  const handleSearch = async (rawCode?: string) => {
    const query = (rawCode ?? codeInput).trim();
    setNotFound(false);
    setSearchError('');
    setSavedFlag(false);
    if (!query) {
      setMatchedBooking(null);
      return;
    }

    if (!/^[0-9]{4}$/.test(query)) {
      setMatchedBooking(null);
      setSearchError(
        isAr
          ? 'كود التعريف لازم يكون 4 أرقام إنجليزي.'
          : 'The lookup code must be 4 English digits.'
      );
      return;
    }

    setIsSearching(true);
    try {
      const remoteFound = await getBookingByCode(query, event);
      if (remoteFound) {
        setMatchedBooking(remoteFound);
        setCodeInput(remoteFound.bookingId);
        setActiveTab('ticket');
        onUpdateBooking(remoteFound);
        return;
      }

      setMatchedBooking(null);
      setNotFound(true);
    } catch {
      const localFound = bookings.find((b) => b.bookingId === query) || null;
      if (localFound) {
        setMatchedBooking(localFound);
        setActiveTab('ticket');
      } else {
        setSearchError(
          isAr
            ? 'تعذّر الاتصال بقاعدة البيانات دلوقتي، حاول تاني بعد شوية.'
            : 'Could not reach the database right now. Please try again shortly.'
        );
      }
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (initialCode.trim() && /^[0-9]{4}$/.test(initialCode.trim())) {
      void handleSearch(initialCode.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSearch();
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedBooking) return;
    setFormError('');
    setSavedFlag(false);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2 || cleanPhone.length < 8) {
      setFormError(
        isAr
          ? 'يرجى كتابة الاسم بالكامل ورقم الموبايل بشكل صحيح.'
          : 'Please enter a valid full name and mobile number.'
      );
      return;
    }

    if (gender === 'male' && isDeacon === null) {
      setFormError(
        isAr
          ? 'يرجى تحديد إذا كنت شماس أم لا.'
          : 'Please indicate whether you are a deacon.'
      );
      return;
    }

    if (cleanAddress && cleanAddress.length < 2) {
      setFormError(isAr ? 'يرجى كتابة العنوان بشكل صحيح.' : 'Please enter a valid address.');
      return;
    }

    if (age.trim()) {
      const parsedAge = Number(age.trim());
      if (!Number.isFinite(parsedAge) || parsedAge < 10 || parsedAge > 99) {
        setFormError(isAr ? 'يرجى كتابة سن صحيح.' : 'Please enter a valid age.');
        return;
      }
    }

    const updated: Booking = {
      ...matchedBooking,
      attendee: {
        ...matchedBooking.attendee,
        fullName: cleanName.slice(0, 120),
        phone: cleanPhone.slice(0, 25),
        secondaryPhone: secondaryPhone.trim().slice(0, 25) || undefined,
        gender: gender || undefined,
        isDeacon: gender === 'male' ? Boolean(isDeacon) : false,
        area: area.trim() || undefined,
        address: cleanAddress.slice(0, 240) || undefined,
        age: age.trim() || undefined,
        statusType: statusType || undefined,
      },
    };
    updated.qrCodeValue = buildBookingQRPayload(updated);

    setIsSaving(true);
    try {
      await updateBookingInDb(updated);
      setMatchedBooking(updated);
      onUpdateBooking(updated);
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 3000);
    } catch {
      setFormError(
        isAr
          ? 'تعذّر حفظ التعديلات في قاعدة البيانات، تأكد من الاتصال وحاول تاني.'
          : 'Could not save changes to the database. Please check your connection and try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="anim-fade-up min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col w-full"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Full-Width Intro Section (no sticky top bar) */}
      <section className="bg-[#EFECE6] border-b-2 border-[#111113] pt-5 sm:pt-8 pb-7 sm:pb-10 px-4 sm:px-8">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={onClose}
              className="btn-brutal inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white border-2 border-[#111113] text-[#111113] text-xs sm:text-sm font-black shadow-brutal-sm hover:bg-[#FACC15] transition-colors cursor-pointer"
            >
              {isAr ? (
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
              )}
              <span>{isAr ? 'الرجوع للقائمة الرئيسية' : 'Back to Home'}</span>
            </button>
          </div>

          <div className="text-center space-y-3">
            <h1 className="text-2xl sm:text-4xl font-black text-[#111113] leading-tight">
              {isAr ? (
                <>
                  خانة{' '}
                  <span className="relative inline-block isolate">
                    <span className="relative z-10">كود التعريف</span>
                    <span
                      aria-hidden="true"
                      className="anim-highlighter absolute inset-x-[-0.1em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                    />
                  </span>
                </>
              ) : (
                <>
                  Booking{' '}
                  <span className="relative inline-block isolate">
                    <span className="relative z-10">Lookup Code</span>
                    <span
                      aria-hidden="true"
                      className="anim-highlighter absolute inset-x-[-0.1em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                    />
                  </span>
                </>
              )}
            </h1>
            <p className="text-xs sm:text-base font-bold text-[#111113]/75 max-w-xl mx-auto">
              {isAr
                ? 'اكتب الكود اللي جالك بعد الحجز عشان تشوف تذكرتك والـ QR أو تعدّل بياناتك.'
                : 'Enter the code you received after booking to view your QR pass or edit your details.'}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
        {/* Code Search Card */}
        <form
          onSubmit={handleSubmitSearch}
          className="bg-white border-2 border-[#111113] rounded-2xl p-5 sm:p-7 shadow-brutal-md space-y-4"
        >
          <label className="text-xs sm:text-sm font-black text-[#111113] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#CA8A04]" />
            <span>{isAr ? 'اكتب كود التعريف بتاعك' : 'Enter your lookup code'}</span>
          </label>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={codeInput}
              onChange={(e) => {
                const digitsOnly = e.target.value
                  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                  .replace(/\D/g, '')
                  .slice(0, 4);
                setCodeInput(digitsOnly);
                if (notFound) setNotFound(false);
              }}
              placeholder="1234"
              dir="ltr"
              className="flex-1 px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] font-mono text-lg sm:text-xl font-black tracking-[0.25em] text-center focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="btn-editorial px-6 py-3.5 rounded-xl text-sm sm:text-base font-black flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isSearching ? (
                <>
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>{isAr ? 'جاري البحث...' : 'Searching...'}</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 stroke-[2.5]" />
                  <span>{isAr ? 'بحث' : 'Find Booking'}</span>
                </>
              )}
            </button>
          </div>

          {searchError && (
            <div className="anim-shake flex items-center gap-2 p-3 rounded-xl bg-rose-50 border-2 border-rose-500 text-rose-700 text-xs sm:text-sm font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{searchError}</span>
            </div>
          )}

          {notFound && (
            <div className="anim-shake flex items-center gap-2 p-3 rounded-xl bg-rose-50 border-2 border-rose-500 text-rose-700 text-xs sm:text-sm font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'مفيش حجز مسجّل بالكود ده في قاعدة البيانات، اتأكد من الكود وحاول تاني.'
                  : 'No booking found with this code in the database. Please double-check and try again.'}
              </span>
            </div>
          )}
        </form>

        {/* Found Booking View */}
        {matchedBooking && (
          <div className="anim-step-in space-y-6">
            {allowUserEdit && (
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#EFECE6] border-2 border-[#111113] rounded-2xl max-w-md mx-auto shadow-brutal-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('ticket')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    activeTab === 'ticket'
                      ? 'bg-[#111113] text-[#FACC15] shadow-sm'
                      : 'text-[#111113]/75 hover:text-[#111113]'
                  }`}
                >
                  <Ticket className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تذكرتي والـ QR' : 'Ticket & QR'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    activeTab === 'edit'
                      ? 'bg-[#FACC15] text-[#111113] border border-[#111113]'
                      : 'text-[#111113]/75 hover:text-[#111113]'
                  }`}
                >
                  <Pencil className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تعديل البيانات' : 'Edit Details'}</span>
                </button>
              </div>
            )}

            {activeTab === 'ticket' ? (
              <AnimatedTicketCard booking={matchedBooking} lang={lang} />
            ) : (
              <form
                onSubmit={handleSaveChanges}
                className="anim-step-in bg-white border-2 border-[#111113] rounded-2xl p-5 sm:p-7 shadow-brutal-md space-y-5"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#111113]/10">
                  <h2 className="text-base sm:text-lg font-black text-[#111113]">
                    {isAr ? 'تعديل بيانات الحجز' : 'Edit Reservation Details'}
                  </h2>
                  <span className="font-mono text-xs font-black text-[#CA8A04] tabular-nums">
                    {matchedBooking.bookingId}
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'الاسم بالكامل' : 'Full Name'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                        {isAr ? 'رقم الموبايل' : 'Mobile Number'} *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                        {isAr
                          ? 'رقم موبايل آخر / واتساب (اختياري)'
                          : 'Alt Mobile / WhatsApp (Optional)'}
                      </label>
                      <input
                        type="tel"
                        value={secondaryPhone}
                        onChange={(e) => setSecondaryPhone(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'النوع' : 'Gender'}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setGender('male')}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          gender === 'male'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {gender === 'male' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'ولد' : 'Male'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGender('female');
                          setIsDeacon(null);
                        }}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          gender === 'female'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {gender === 'female' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'بنت' : 'Female'}</span>
                      </button>
                    </div>
                  </div>

                  {gender === 'male' && (
                    <div className="anim-step-in p-4 rounded-xl bg-[#EFECE6]/70 border-2 border-[#111113]">
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-2">
                        {isAr ? 'هل أنت شماس؟' : 'Are you a Deacon?'} *
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setIsDeacon(true)}
                          className={`py-2.5 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            isDeacon === true
                              ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                              : 'bg-white text-[#111113]/80 hover:bg-[#F8F7F4]'
                          }`}
                        >
                          {isDeacon === true && <Check className="w-4 h-4 stroke-[3]" />}
                          <span>{isAr ? 'نعم، شماس' : 'Yes, Deacon'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsDeacon(false)}
                          className={`py-2.5 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            isDeacon === false
                              ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                              : 'bg-white text-[#111113]/80 hover:bg-[#F8F7F4]'
                          }`}
                        >
                          {isDeacon === false && <Check className="w-4 h-4 stroke-[3]" />}
                          <span>{isAr ? 'لا' : 'No'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Area Selection */}
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'المنطقة' : 'Area'}
                    </label>
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                      {areaList.map((option, idx) => {
                        const isSelected = area === option.value;
                        const isLastOdd = idx === areaList.length - 1 && areaList.length % 2 === 1;
                        return (
                          <button
                            key={`${option.value}-${idx}`}
                            type="button"
                            onClick={() => setArea(option.value)}
                            aria-pressed={isSelected}
                            className={`py-3 px-3 sm:px-4 rounded-xl border-2 border-[#111113] text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 text-center leading-snug ${
                              isLastOdd ? 'col-span-2' : ''
                            } ${
                              isSelected
                                ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                                : 'bg-[#F8F7F4] text-[#111113]/85 hover:bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4 shrink-0 stroke-[3]" />}
                            <span>{isAr ? option.labelAr : option.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1">
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                        {isAr ? 'السن' : 'Age'}
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={99}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                        {isAr ? 'العنوان بالتفصيل' : 'Address'}
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'طالب جامعي أم خريج؟' : 'Student or Graduate?'}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setStatusType('student')}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          statusType === 'student'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {statusType === 'student' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'طالب جامعي' : 'Student'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusType('graduate')}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          statusType === 'graduate'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {statusType === 'graduate' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'خريج' : 'Graduate'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {formError && (
                  <p className="anim-shake text-sm font-bold text-rose-600 text-center bg-rose-50 border-2 border-rose-500 rounded-xl py-2.5 px-4">
                    {formError}
                  </p>
                )}

                {savedFlag && (
                  <div className="anim-step-in flex items-center justify-center gap-2 p-3 rounded-xl bg-[#FACC15]/30 border-2 border-[#111113] text-[#111113] text-sm font-black">
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {isAr
                        ? 'تم حفظ تعديلاتك وتحديث بيانات التذكرة والـ QR.'
                        : 'Your changes have been saved and QR pass updated.'}
                    </span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="btn-editorial flex-1 py-3.5 px-6 rounded-xl text-sm sm:text-base font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? (
                      <>
                        <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        <span>{isAr ? 'جاري الحفظ...' : 'Saving...'}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5 stroke-[2.5]" />
                        <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ticket')}
                    className="btn-brutal py-3.5 px-5 rounded-xl bg-white border-2 border-[#111113] text-[#111113] text-sm font-black shadow-brutal-sm hover:bg-[#EFECE6] cursor-pointer"
                  >
                    {isAr ? 'عرض التذكرة' : 'View Ticket'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>

      <Footer lang={lang} siteConfig={siteConfig} />
    </div>
  );
};
