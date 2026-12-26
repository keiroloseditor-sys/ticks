import React from 'react';
import { DesignThemeId, Language } from '../types';
import { X, Check, Sparkles, Eye, ArrowLeft, ArrowRight } from 'lucide-react';

interface StyleOption {
  id: DesignThemeId;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  image: string;
  accentColor: string;
  badgeAr: string;
  badgeEn: string;
  vibeAr: string;
  vibeEn: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  {
    id: 'royal',
    titleAr: '1. الستايل الملكي الفاخر (Royal Velvet & Opera)',
    titleEn: '1. Royal Velvet & Opera VIP',
    subtitleAr: 'فخامة المسارح وقاعات كبار الشخصيات وحفلات الغالا',
    subtitleEn: 'High-end VIP opera gala & royal auditorium',
    descriptionAr: 'قالب كربوني داكن مع لمسات ذهبية شامبانيا، بطاقات ذهبية فاخرة، وتحديد مقاعد VIP مميز مثل أوبرا دبي وموسم الرياض.',
    descriptionEn: 'Deep obsidian backdrop with warm champagne gold accents, royal foil borders, and elite stage seating map.',
    image: '/src/assets/images/ui_style_royal_luxury_1798240433917.jpg',
    accentColor: '#f59e0b',
    badgeAr: 'الأكثر طلباً للفعاليات الراقية',
    badgeEn: 'Best for High-End Galas',
    vibeAr: 'أسود فحمي + ذهبي ملكي + خطوط عريضة',
    vibeEn: 'Charcoal + Royal Gold + Serif Accents',
  },
  {
    id: 'neon',
    titleAr: '2. الستايل النيوني الاحتفالي (Festival & Cyber)',
    titleEn: '2. Neon Cyber & Concert Festival',
    subtitleAr: 'طاقة الحفلات الموسيقية الصاخبة ومهرجانات الدي جي',
    subtitleEn: 'Electric mega-concerts, EDM & festival energy',
    descriptionAr: 'تصميم ينبض بالحيوية والشبابية مع توهجات بنفسجية ووردية نيون، جداول عروض الفرق، وبطاقات دخول للمسارح المفتوحة.',
    descriptionEn: 'Vibrant electric violet & fuchsia glow, bold festival schedule line-ups, and immersive stage energy.',
    image: '/src/assets/images/ui_style_festival_neon_1798240434138.jpg',
    accentColor: '#8b5cf6',
    badgeAr: 'أجواء المهرجانات العالمية',
    badgeEn: 'Festival & Concert Energy',
    vibeAr: 'كحلي ليلي + بنفسجي نيوني + أزرار متوهجة',
    vibeEn: 'Midnight Navy + Electric Violet + Glow Buttons',
  },
  {
    id: 'stadium',
    titleAr: '3. الستايل الرياضي الملعبي (Stadium & Matchday Pro)',
    titleEn: '3. Stadium Pro & Football Matchday',
    subtitleAr: 'حماس مباريات القمة والديربي والبطولات الكبرى',
    subtitleEn: 'Championship fixtures & packed arena grandstands',
    descriptionAr: 'ألوان النجيل الأخضر الرياضي المشرق تحت الأضواء الكاشفة، بطاقات المباريات والمواجهات، وخريطة دائرية لمدرجات الاستاد.',
    descriptionEn: 'Athletic pitch turf green accents, club fixture vs cards, and circular stadium bowl sector navigation.',
    image: '/src/assets/images/ui_style_stadium_sports_1798240436220.jpg',
    accentColor: '#10b981',
    badgeAr: 'مثالي للبطولات والمباريات',
    badgeEn: 'Engineered for Sports Matches',
    vibeAr: 'داكن ملعبي + أخضر نجيل الاستاد + تباين عالي',
    vibeEn: 'Pitch Dark + Stadium Turf Green + High Contrast',
  },
  {
    id: 'minimal',
    titleAr: '4. الستايل المينيمال العصري (Nordic Minimal & Cinema)',
    titleEn: '4. Nordic Minimal Cinema & Arts',
    subtitleAr: 'تصميم نقي، هادئ ومريح للعين مع شبكة بوسترات واضحة',
    subtitleEn: 'Clean architectural layout & boutique cinema gallery',
    descriptionAr: 'قالب سحابي ناصع وعصري مستوحى من كبرى منصات الفنون والسينما العالمية (مثل Apple وAURA Cinema)، مع تركيز كامل على الصورة والمحتوى.',
    descriptionEn: 'Pure off-white canvas, clean poster grid, typography-first hierarchy, and effortless booking simplicity.',
    image: '/src/assets/images/ui_style_minimal_cinema_1798240435161.jpg',
    accentColor: '#64748b',
    badgeAr: 'الهدوء والأناقة المعمارية',
    badgeEn: 'Modern Aesthetic & Clarity',
    vibeAr: 'أبيض عاجي + رمادي جرافيتي + بطاقات أنيقة',
    vibeEn: 'Clean Canvas + Charcoal Type + Minimalist Grid',
  },
];

interface StyleGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: DesignThemeId;
  onSelectAndApplyTheme: (themeId: DesignThemeId) => void;
  lang: Language;
}

export const StyleGalleryModal: React.FC<StyleGalleryModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectAndApplyTheme,
  lang,
}) => {
  if (!isOpen) return null;
  const isAr = lang === 'ar';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
      <div 
        className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 flex flex-col max-h-[92vh]"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50 dark:bg-slate-850">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {isAr ? 'معرض النماذج والتصاميم المتاحة' : 'Design Styles & Mockup Gallery'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'قارن بين النماذج والستايلات التالية واختر ما يناسب ذوقك وتطبيقك'
                  : 'Compare the following visual layouts and pick your preferred direction'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comparison Cards Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {STYLE_OPTIONS.map((style) => {
              const isCurrent = currentTheme === style.id;

              return (
                <div
                  key={style.id}
                  className={`rounded-3xl border overflow-hidden flex flex-col justify-between transition-all duration-300 ${
                    isCurrent
                      ? 'border-amber-500 shadow-xl ring-2 ring-amber-500/30 bg-slate-50/80 dark:bg-slate-850'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:border-slate-300'
                  }`}
                >
                  {/* Mockup Preview Image with Zoom Effect */}
                  <div className="relative aspect-[16/9] w-full bg-slate-950 overflow-hidden border-b border-slate-100 dark:border-slate-800">
                    <img
                      src={style.image}
                      alt={isAr ? style.titleAr : style.titleEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-500"
                    />

                    {/* Badge */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                      <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-white border border-white/15">
                        {isAr ? style.badgeAr : style.badgeEn}
                      </span>

                      {isCurrent && (
                        <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-500 text-slate-950 flex items-center gap-1 shadow-md">
                          <Check className="w-3.5 h-3.5" />
                          <span>{isAr ? 'الستايل المفعل حالياً' : 'Active Style'}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: style.accentColor }}
                        />
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">
                          {isAr ? style.titleAr : style.titleEn}
                        </h4>
                      </div>

                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? style.subtitleAr : style.subtitleEn}
                      </p>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                        {isAr ? style.descriptionAr : style.descriptionEn}
                      </p>

                      <div className="pt-2 text-[11px] text-slate-500 flex items-center gap-1 font-mono">
                        <span className="text-slate-400">{isAr ? 'التركيبة اللونية:' : 'Palette:'}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {isAr ? style.vibeAr : style.vibeEn}
                        </span>
                      </div>
                    </div>

                    {/* Activation CTA */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAndApplyTheme(style.id);
                          onClose();
                        }}
                        className={`w-full py-3 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 ${
                          isCurrent
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                        }`}
                      >
                        {isCurrent ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>{isAr ? 'هذا الستايل مفعل الآن في الموقع' : 'Currently Active in App'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>{isAr ? 'اختيار وتطبيق هذا الستايل الآن' : 'Select & Apply This Style'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            {isAr
              ? 'يمكنك التبديل بين هذه الستايلات في أي وقت عبر الشريط العلوي'
              : 'You can switch between these styles anytime from the top toolbar'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-200 transition-colors"
          >
            {isAr ? 'إغلاق المعرض' : 'Close Gallery'}
          </button>
        </div>
      </div>
    </div>
  );
};
