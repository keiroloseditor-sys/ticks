import { AreaOption } from '../data/areas';

export type SiteThemePreset = 'default' | 'royal' | 'emerald' | 'crimson' | 'midnight';

export interface ProgramSegmentConfig {
  id: string;
  number: string;
  titleAr: string;
  titleEn: string;
  kickerAr: string;
  kickerEn: string;
  descAr: string;
  descEn: string;
  visualType: 'blacklight' | 'sketch' | 'spiritual';
}

export interface SiteConfig {
  site: {
    isMaintenanceMode: boolean;
    maintenanceTitleAr: string;
    maintenanceTitleEn: string;
    maintenanceMessageAr: string;
    maintenanceMessageEn: string;
    isBookingOpen: boolean;
    bookingClosedTitleAr: string;
    bookingClosedTitleEn: string;
    bookingClosedMessageAr: string;
    bookingClosedMessageEn: string;
    maxCapacity: number; // 0 = unlimited
    lookupEnabled: boolean;
    churchNameAr: string;
    churchNameEn: string;
    heroTitleAr: string;
    heroTitleEn: string;
    heroSubtitleAr: string;
    heroSubtitleEn: string;
    welcomeTitleAr: string;
    welcomeHighlightAr: string;
    welcomeDescAr: string;
    welcomeTitleEn: string;
    welcomeHighlightEn: string;
    welcomeDescEn: string;
    statusBadgeAr: string;
    statusBadgeEn: string;
    eventDateAr: string;
    eventDateEn: string;
    eventDateNumeric: string;
    eventTimeAr: string;
    eventTimeEn: string;
    doorsTimeAr: string;
    doorsTimeEn: string;
    venueShortAr: string;
    venueShortEn: string;
    venueFullAr: string;
    venueFullEn: string;
    admissionLabelAr: string;
    admissionLabelEn: string;
    admissionValueAr: string;
    admissionValueEn: string;
    showCountdown: boolean;
    countdownLabelAr: string;
    countdownLabelEn: string;
    countdownTargetIso: string;
    showAttentionNotice: boolean;
    attentionTagAr: string;
    attentionTagEn: string;
    attentionTitleAr: string;
    attentionTitleEn: string;
    attentionDescAr: string;
    attentionDescEn: string;
    copyrightTextAr: string;
    copyrightTextEn: string;
    developerCreditNameAr: string;
    developerCreditNameEn: string;
    developerCreditUrl: string;
  };
  form: {
    areas: AreaOption[];
    showSecondaryPhone: boolean;
    showDeaconQuestion: boolean;
    showAgeField: boolean;
    minAge: number;
    maxAge: number;
    showAddressField: boolean;
    showStatusTypeField: boolean;
    allowUserEditBooking: boolean;
    allowUserCancelBooking: boolean;
  };
  program: {
    showProgramSection: boolean;
    sectionKickerAr: string;
    sectionKickerEn: string;
    sectionTitleAr: string;
    sectionTitleEn: string;
    segments: ProgramSegmentConfig[];
  };
  adminControl: {
    enabled: boolean;
    disabledMessageAr: string;
    disabledMessageEn: string;
    panelTitleAr: string;
    panelTitleEn: string;
    panelSubtitleAr: string;
    panelSubtitleEn: string;
    showListTab: boolean;
    showEventDayTab: boolean;
    allowEdit: boolean;
    allowDelete: boolean;
    allowCheckIn: boolean;
    eventDayBadgeAr: string;
    eventDayBadgeEn: string;
    eventDayHeadlineAr: string;
    eventDayHeadlineEn: string;
    eventDaySubtextAr: string;
    eventDaySubtextEn: string;
  };
  scannerControl: {
    enabled: boolean;
    disabledMessageAr: string;
    disabledMessageEn: string;
    scannerTitleAr: string;
    scannerTitleEn: string;
    allowManualCode: boolean;
    allowUndo: boolean;
    celebrateConfetti: boolean;
  };
  security: {
    devPassword: string;
    adminPassword: string;
    scannerPassword: string;
  };
  theme: {
    preset: SiteThemePreset;
    showHeaderLangSwitch: boolean;
  };
  festive: {
    showNewYearCountdown: boolean;
    newYearCelebrationEnabled: boolean;
    forceShowNewYearCelebration: boolean;
    showChristmasPromo: boolean;
  };
  updatedAt?: string;
}
