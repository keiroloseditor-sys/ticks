import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { EventItem, Booking, Language } from '../types';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  User,
  Calendar,
  MapPin,
  Clock,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { Footer } from './Footer';
import { AnimatedTicketCard } from './AnimatedTicketCard';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import { createBookingInDb } from '../services/bookingsDb';

interface BookingModalProps {
  event: EventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBookingConfirmed: (booking: Booking) => void;
  onViewPass?: (booking: Booking) => void;
  onOpenLookup?: (code: string) => void;
  lang: Language;
  siteConfig?: SiteConfig;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  event,
  isOpen,
  onClose,
  onBookingConfirmed,
  onOpenLookup,
  lang,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const isAr = lang === 'ar';
  const cfgForm = siteConfig.form;
  const cfgSite = siteConfig.site;
  const areaList = cfgForm.areas.length > 0 ? cfgForm.areas : DEFAULT_SITE_CONFIG.form.areas;

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [isDeacon, setIsDeacon] = useState<boolean | null>(null);
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [age, setAge] = useState('');
  const [statusType, setStatusType] = useState<'student' | 'graduate' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (isOpen) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [isOpen]);

  if (!isOpen || !event) return null;

  const handleClose = () => {
    setConfirmedBooking(null);
    setErrorMsg('');
    onClose();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanArea = area.trim();
    const cleanAge = age.trim();

    if (
      !cleanName ||
      !cleanPhone ||
      !gender ||
      (gender === 'male' && cfgForm.showDeaconQuestion && isDeacon === null) ||
      !cleanArea ||
      (cfgForm.showAddressField && !cleanAddress) ||
      (cfgForm.showAgeField && !cleanAge) ||
      (cfgForm.showStatusTypeField && !statusType)
    ) {
      setErrorMsg(
        isAr
          ? 'يرجى استكمال جميع البيانات المطلوبة لإتمام الحجز'
          : 'Please complete all required fields to confirm'
      );
      return;
    }

    if (cleanName.length < 2 || cleanName.length > 120) {
      setErrorMsg(
        isAr ? 'يرجى كتابة الاسم بالكامل بشكل صحيح' : 'Please enter a valid full name'
      );
      return;
    }

    if (cleanPhone.length < 8 || cleanPhone.length > 25) {
      setErrorMsg(
        isAr ? 'يرجى كتابة رقم موبايل صحيح' : 'Please enter a valid mobile number'
      );
      return;
    }

    if (cfgForm.showAddressField && (cleanAddress.length < 2 || cleanAddress.length > 240)) {
      setErrorMsg(
        isAr ? 'يرجى كتابة العنوان بشكل صحيح' : 'Please enter a valid address'
      );
      return;
    }

    const parsedAge = cfgForm.showAgeField ? Number(cleanAge) : 20;
    if (
      cfgForm.showAgeField &&
      (!Number.isFinite(parsedAge) || parsedAge < cfgForm.minAge || parsedAge > cfgForm.maxAge)
    ) {
      setErrorMsg(
        isAr
          ? `يرجى كتابة سن صحيح (${cfgForm.minAge} - ${cfgForm.maxAge})`
          : `Please enter a valid age (${cfgForm.minAge} - ${cfgForm.maxAge})`
      );
      return;
    }

    setIsProcessing(true);

    try {
      const booking = await createBookingInDb(event, {
        fullName: cleanName,
        phone: cleanPhone,
        secondaryPhone: cfgForm.showSecondaryPhone ? secondaryPhone.trim() : '',
        gender,
        isDeacon: gender === 'male' && cfgForm.showDeaconQuestion ? Boolean(isDeacon) : false,
        area: cleanArea,
        address: cfgForm.showAddressField ? cleanAddress : 'غير محدد',
        age: String(parsedAge),
        statusType: cfgForm.showStatusTypeField && statusType ? statusType : 'student',
      });

      setConfirmedBooking(booking);
      onBookingConfirmed(booking);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      confetti({
        particleCount: 110,
        spread: 70,
        origin: { y: 0.5 },
        colors: ['#FACC15', '#111113', '#FBE165'],
      });
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذّر حفظ الحجز في قاعدة البيانات دلوقتي، تأكد من الاتصال بالإنترنت وحاول تاني.'
          : 'Could not save your booking to the database. Please check your connection and try again.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="anim-fade-up min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col w-full"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Full-Width Page Intro Header */}
      <section className="bg-[#EFECE6] border-b-2 border-[#111113] pt-5 sm:pt-8 pb-7 sm:pb-10 px-4 sm:px-8">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={handleClose}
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

          <div className="text-center space-y-4">
            <h1 className="text-2xl sm:text-4xl font-black text-[#111113] leading-tight">
            {isAr ? (
              <>
                استمارة حجز{' '}
                <span className="relative inline-block isolate">
                  <span className="relative z-10">حفلة العيد 2027</span>
                  <span
                    aria-hidden="true"
                    className="anim-highlighter absolute inset-x-[-0.1em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                  />
                </span>
              </>
            ) : (
              <>
                Reserve for{' '}
                <span className="relative inline-block isolate">
                  <span className="relative z-10">Feast 2027</span>
                  <span
                    aria-hidden="true"
                    className="anim-highlighter absolute inset-x-[-0.1em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                  />
                </span>
              </>
            )}
          </h1>

          <p className="text-xs sm:text-base font-bold text-[#111113]/75">
            {isAr
              ? `${cfgSite.heroSubtitleAr} · ${cfgSite.churchNameAr}`
              : `${cfgSite.heroSubtitleEn} · ${cfgSite.churchNameEn}`}
          </p>

          {/* Compact 3-Column Event Summary */}
          <div className="bg-white border-2 border-[#111113] rounded-2xl p-3.5 sm:p-4 shadow-brutal-sm grid grid-cols-3 gap-2 sm:gap-4 text-center">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-0 border-e border-[#111113]/12 sm:border-e-0">
              <Calendar className="w-4 h-4 shrink-0 text-[#CA8A04]" />
              <span className="text-[11px] sm:text-xs font-black text-[#111113] leading-tight">
                {isAr ? cfgSite.eventDateAr : cfgSite.eventDateEn}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-0 border-e border-[#111113]/12 sm:border-e-0">
              <Clock className="w-4 h-4 shrink-0 text-[#CA8A04]" />
              <span className="text-[11px] sm:text-xs font-black text-[#111113] leading-tight tabular-nums">
                {isAr ? cfgSite.eventTimeAr : cfgSite.eventTimeEn}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-0">
              <MapPin className="w-4 h-4 shrink-0 text-[#CA8A04]" />
              <span className="text-[11px] sm:text-xs font-black text-[#111113] leading-tight">
                {isAr ? cfgSite.venueShortAr : cfgSite.venueShortEn}
              </span>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Main Full-Page Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {!confirmedBooking ? (
          <form onSubmit={handleSubmit} className="anim-step-in space-y-6">
            {/* Attendee Details Card */}
            <div className="bg-white p-5 sm:p-7 rounded-2xl border-2 border-[#111113] shadow-brutal-md space-y-5">
              <h2 className="text-base sm:text-lg font-black text-[#111113] flex items-center gap-2.5 pb-3 border-b-2 border-[#111113]/10">
                <User className="w-5 h-5 text-[#CA8A04]" />
                <span>{isAr ? 'بيانات صاحب الحجز' : 'Guest Information'}</span>
              </h2>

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
                    placeholder={isAr ? 'مثال: مينا كيرلس يوسف' : 'e.g. Mina Kyrillos'}
                    className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors"
                  />
                </div>

                <div className={`grid grid-cols-1 ${cfgForm.showSecondaryPhone ? 'sm:grid-cols-2' : ''} gap-4`}>
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'رقم الموبايل' : 'Mobile Number'} *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={isAr ? '010 1234 5678' : '+20 10 1234 5678'}
                      className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                    />
                  </div>

                  {cfgForm.showSecondaryPhone && (
                    <div>
                      <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                        {isAr ? 'رقم موبايل آخر / واتساب (اختياري)' : 'Alt Mobile / WhatsApp (Optional)'}
                      </label>
                      <input
                        type="tel"
                        value={secondaryPhone}
                        onChange={(e) => setSecondaryPhone(e.target.value)}
                        placeholder={isAr ? '012 1234 5678' : '+20 12 1234 5678'}
                        className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                      />
                    </div>
                  )}
                </div>

                {/* Gender Selection */}
                <div>
                  <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                    {isAr ? 'النوع' : 'Gender'} *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setGender('male')}
                      aria-pressed={gender === 'male'}
                      className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm sm:text-base font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        gender === 'male'
                          ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm -translate-y-0.5'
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
                      aria-pressed={gender === 'female'}
                      className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm sm:text-base font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        gender === 'female'
                          ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm -translate-y-0.5'
                          : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                      }`}
                    >
                      {gender === 'female' && <Check className="w-4 h-4 stroke-[3]" />}
                      <span>{isAr ? 'بنت' : 'Female'}</span>
                    </button>
                  </div>
                </div>

                {/* Conditional Deacon Question for Male */}
                {gender === 'male' && cfgForm.showDeaconQuestion && (
                  <div className="anim-step-in p-4 rounded-xl bg-[#EFECE6]/70 border-2 border-[#111113]">
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-2">
                      {isAr ? 'هل أنت شماس؟' : 'Are you a Deacon?'} *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setIsDeacon(true)}
                        aria-pressed={isDeacon === true}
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
                        aria-pressed={isDeacon === false}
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
                    {isAr ? 'المنطقة' : 'Area / District'} *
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
                              ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm -translate-y-0.5'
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

                {(cfgForm.showAgeField || cfgForm.showAddressField) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {cfgForm.showAgeField && (
                      <div className={cfgForm.showAddressField ? 'sm:col-span-1' : 'sm:col-span-3'}>
                        <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                          {isAr ? 'السن' : 'Age'} *
                        </label>
                        <input
                          type="number"
                          required
                          min={cfgForm.minAge}
                          max={cfgForm.maxAge}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder={isAr ? 'مثال: 22' : 'e.g. 22'}
                          className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors tabular-nums"
                        />
                      </div>
                    )}

                    {cfgForm.showAddressField && (
                      <div className={cfgForm.showAgeField ? 'sm:col-span-2' : 'sm:col-span-3'}>
                        <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                          {isAr ? 'العنوان بالتفصيل' : 'Address'} *
                        </label>
                        <input
                          type="text"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder={isAr ? 'اسم الشارع ورقم العمارة والدور' : 'Street name, building & floor'}
                          className="w-full px-4 py-3.5 rounded-xl border-2 border-[#111113] bg-[#F8F7F4] text-[#111113] text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#FACC15] focus:bg-white transition-colors"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Student / Graduate Selection */}
                {cfgForm.showStatusTypeField && (
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-[#111113] mb-1.5">
                      {isAr ? 'طالب جامعي أم خريج؟' : 'University Student or Graduate?'} *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setStatusType('student')}
                        aria-pressed={statusType === 'student'}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm sm:text-base font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          statusType === 'student'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm -translate-y-0.5'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {statusType === 'student' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'طالب جامعي' : 'Student'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusType('graduate')}
                        aria-pressed={statusType === 'graduate'}
                        className={`py-3 px-4 rounded-xl border-2 border-[#111113] text-sm sm:text-base font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          statusType === 'graduate'
                            ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm -translate-y-0.5'
                            : 'bg-[#F8F7F4] text-[#111113]/80 hover:bg-white'
                        }`}
                      >
                        {statusType === 'graduate' && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>{isAr ? 'خريج' : 'Graduate'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Compact Matching Attention Notice */}
            <div className="flex items-stretch w-full bg-white border-2 border-[#111113] rounded-2xl overflow-hidden shadow-brutal-sm">
              <div className="w-12 sm:w-16 shrink-0 bg-[#FACC15] border-e-2 border-[#111113] flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-[#111113] stroke-[2.2]" aria-hidden="true" />
              </div>
              <p
                className={`flex-1 w-full px-4 sm:px-5 py-3.5 text-xs sm:text-sm font-black text-[#111113] flex items-center ${
                  isAr ? 'text-right' : 'text-left'
                }`}
              >
                {isAr
                  ? 'يرجى التأكد من صحة البيانات المُدخلة قبل تأكيد الحجز.'
                  : 'Please double-check all entered details before confirming.'}
              </p>
            </div>

            {errorMsg && (
              <p className="anim-shake text-sm font-bold text-rose-600 text-center bg-rose-50 border-2 border-rose-500 rounded-xl py-2.5 px-4">
                {errorMsg}
              </p>
            )}

            {/* Free Admission Row + Full-Width Confirm Action */}
            <div className="pt-2 space-y-4">
              <div className="flex items-baseline justify-between px-1">
                <span className="text-xs sm:text-sm font-bold text-[#111113]/65">
                  {isAr ? 'رسوم الدخول' : 'Admission'}
                </span>
                <span className="relative inline-block isolate text-lg sm:text-xl font-black text-[#111113]">
                  <span className="relative z-10">
                    {isAr ? 'دخول مجاني بالكامل' : 'Free Admission'}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[-0.08em] bottom-[0.06em] h-[0.3em] bg-[#FBE165] z-0"
                  />
                </span>
              </div>

              <button
                type="submit"
                disabled={isProcessing}
                className="btn-editorial w-full py-4 px-8 rounded-2xl text-base sm:text-lg font-black flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-brutal"
              >
                {isProcessing ? (
                  <>
                    <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>{isAr ? 'جاري تأكيد الحجز...' : 'Confirming...'}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-5 h-5 stroke-[2.5]" />
                    <span>
                      {isAr ? 'تأكيد الحجز الآن' : 'Confirm Reservation'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="btn-brutal w-full py-3 px-5 rounded-2xl bg-white border-2 border-[#111113] text-[#111113] text-sm sm:text-base font-black shadow-brutal-sm hover:bg-[#FACC15] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isAr ? (
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>{isAr ? 'الرجوع للقائمة الرئيسية' : 'Back to Home'}</span>
              </button>
            </div>
          </form>
        ) : (
          /* Full-Page Animated Confirmation & Real QR Ticket Card */
          <div className="space-y-6">
            <AnimatedTicketCard
              booking={confirmedBooking}
              lang={lang}
              showSuccessBanner={true}
            />

            <div className="max-w-md mx-auto flex flex-col gap-3">
              {onOpenLookup && (
                <button
                  type="button"
                  onClick={() => onOpenLookup(confirmedBooking.bookingId)}
                  className="btn-editorial w-full py-3.5 px-5 rounded-2xl text-sm sm:text-base font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {isAr ? 'فتح صفحة كود التعريف لتعديل البيانات' : 'Open Lookup Code Page'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="btn-brutal w-full py-3 px-5 rounded-2xl border-2 border-[#111113] bg-white text-[#111113] text-sm font-black shadow-brutal-sm hover:bg-[#FACC15] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isAr ? (
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>{isAr ? 'الرجوع للقائمة الرئيسية' : 'Back to Home'}</span>
              </button>
            </div>
          </div>
        )}
      </main>

      <Footer lang={lang} siteConfig={siteConfig} />
    </div>
  );
};
