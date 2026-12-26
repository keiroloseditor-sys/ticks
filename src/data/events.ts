import { EventItem, AddOn } from '../types';

export const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'church-eid-2027',
    title: 'حفلة العيد ٢٠٢٧ - اجتماع الشباب والخريجين',
    titleEn: 'Feast Celebration 2027 - Youth & Graduates Meeting',
    category: 'theatre',
    categoryLabelAr: 'حفلة العيد المبارك',
    categoryLabelEn: 'Feast Celebration',
    image: '/src/assets/images/nativity_holy_family_1798246355621.jpg',
    venue: 'مسرح كنيسة الملاك روفائيل بالعشرين فيصل',
    venueEn: 'Archangel Raphael Church Theatre, El-Eshreen Faisal',
    city: 'مسرح الكنيسة',
    cityEn: 'Church Theatre',
    date: 'الخميس ١٤ يناير ٢٠٢٧ (14/1/2027)',
    time: '06:30 مساءً (فتح الأبواب 06:00)',
    price: 0,
    currency: 'ج.م',
    rating: 5.0,
    reviewsCount: 154,
    availableTickets: 240,
    totalCapacity: 350,
    description: 'سهرة احتفالية مبهجة تجمع شباب وخريجي الكنيسة في ليلة عيد مليئة بالفرح والشركة، تتضمن كورال وترانيم العيد، سكتش مسرحي كوميدي هادف يقدمه فريق مسرح الخريجين، ألعاب ومسابقات تفاعلية مع جوائز وهدايا تذكارية للجميع، ووجبة محبة خفيفة.',
    descriptionEn: 'A joyful celebration gathering church graduates in an evening of praise and fellowship, featuring choir carols, an inspirational comedy play, interactive games, commemorative gifts, and agape refreshments.',
    artistOrOrganizer: 'اجتماع الشباب والخريجين - كنيسة الملاك روفائيل بالعشرين فيصل',
    artistOrOrganizerEn: 'Youth & Graduates Meeting - Archangel Raphael Church, El-Eshreen Faisal',
    seatLayoutType: 'theatre',
    gate: 'بوابة المسرح الرئيسية (الدور الأرضي)',
    zone: 'صالة مسرح الكنيسة الرئيسية',
    featuresAr: [
      'حجز مؤكد فوري بتذكرة إلكترونية رسمية مع باركود ورمز QR',
      'سكتش مسرحي كوميدي وفقرات ترانيم مبهجة',
      'سحب على هدايا العيد التذكارية لكل الحاضرين',
      'وجبة محبة خفيفة ومشروبات ضيافة مشمولة بالتذكرة',
      'ركن خاص للتصوير التذكاري (Photo Booth) مع الخريجين'
    ],
    featuresEn: [
      'Instant digital boarding pass with QR barcode verification',
      'Live choir carols and original inspirational comedy play',
      'Feast raffle and commemorative souvenir gifts for everyone',
      'Complimentary agape refreshments and drinks',
      'Dedicated graduates photo booth for memorial pictures'
    ],
    tiers: [
      {
        id: 'tier-front',
        nameAr: 'الصفوف الأمامية المميزة (صفوف A - B)',
        nameEn: 'Front Rows (Rows A - B)',
        price: 0,
        color: '#FACC15',
        perksAr: ['أقرب رؤية للمسرح والفقرات', 'أولوية في المسابقات والهدايا'],
        perksEn: ['Closest view to stage & cast', 'Priority in stage games & gifts'],
        available: 30,
      },
      {
        id: 'tier-main',
        nameAr: 'مقاعد الصالة الرئيسية (صفوف C - D)',
        nameEn: 'Main Auditorium (Rows C - D)',
        price: 0,
        color: '#10b981',
        perksAr: ['موقع وسطي مريح ورؤية صوتية وبصرية ممتازة'],
        perksEn: ['Central auditorium seating with great acoustics'],
        available: 90,
      },
      {
        id: 'tier-balcony',
        nameAr: 'مقاعد البلكون والمرتفعات (صفوف E - F)',
        nameEn: 'Balcony Tier (Rows E - F)',
        price: 0,
        color: '#6366f1',
        perksAr: ['إطلالة بانورامية واسعة على كامل المسرح'],
        perksEn: ['Elevated panoramic overview of stage and hall'],
        available: 120,
      },
    ],
  },
];

export const AVAILABLE_ADDONS: AddOn[] = [
  {
    id: 'addon-gift',
    titleAr: 'الهدية التذكارية الخاصة لاجتماع الخريجين (أجندة وقلم محفور)',
    titleEn: 'Commemorative Engraved Keepsake Box',
    price: 0,
    iconName: 'Sparkles',
  },
  {
    id: 'addon-photo',
    titleAr: 'صورة تذكارية فورية مطبوعة بإطار الحفلة الرسمي',
    titleEn: 'Instant Framed Feast Portrait Photo',
    price: 0,
    iconName: 'Camera',
  },
  {
    id: 'addon-meal',
    titleAr: 'وجبة عشاء المحبة الخاصة الإضافية',
    titleEn: 'Special Agape Meal Box',
    price: 0,
    iconName: 'Coffee',
  },
];

export const PROMO_CODES: Record<string, number> = {
  EID2027: 0.20,
  GRADUATES: 0.15,
  LOVE: 0.10,
};
