import React, { useState } from 'react';
import { DesignThemeId, LayoutViewMode, Language } from '../types';
import { DESIGN_THEMES } from '../data/themes';
import { 
  Palette, 
  LayoutGrid, 
  ListFilter, 
  Sparkles, 
  Check, 
  ChevronDown,
  ChevronUp,
  Tv,
  Eye
} from 'lucide-react';

interface DesignSwitcherProps {
  currentTheme: DesignThemeId;
  onSelectTheme: (themeId: DesignThemeId) => void;
  currentLayout: LayoutViewMode;
  onSelectLayout: (layout: LayoutViewMode) => void;
  onOpenGallery: () => void;
  lang: Language;
}

export const DesignSwitcher: React.FC<DesignSwitcherProps> = ({
  currentTheme,
  onSelectTheme,
  currentLayout,
  onSelectLayout,
  onOpenGallery,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [isOpen, setIsOpen] = useState(true);

  const themeList = Object.values(DESIGN_THEMES);

  return (
    <aside 
      aria-label={isAr ? 'مبدل التصاميم والأنماط' : 'Design & Layout Switcher'}
      className="sticky top-16 z-30 w-full bg-slate-900/95 text-white border-b border-slate-800 shadow-lg backdrop-blur-md transition-all"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="flex items-center justify-between gap-4">
          {/* Title / Gallery CTA */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-amber-400">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold block text-slate-100">
                {isAr ? 'مبدل التصاميم والأشكال' : 'Design & Layout Switcher'}
              </span>
              <span className="text-[10px] text-slate-400 hidden md:block">
                {isAr
                  ? 'اختر النمط البصري وطريقة عرض الفعاليات التي تفضلها'
                  : 'Choose your preferred visual theme and browsing layout'}
              </span>
            </div>

            {/* Visual Mockup Gallery Trigger Button */}
            <button
              onClick={onOpenGallery}
              className="ml-2 px-3 py-1 text-xs font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-lg shadow-sm flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة النماذج المصورة' : 'View Mockups'}</span>
            </button>
          </div>

          {/* Quick Collapse Button for Mobile */}
          <button
            onClick={() => setIsOpen((prev) => !prev)}
            className="text-xs font-medium text-slate-400 hover:text-white flex items-center gap-1 sm:hidden p-1"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {/* Large Screen inline controls */}
          <div className="hidden sm:flex items-center gap-6">
            {/* Theme Selectors */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-400">
                {isAr ? 'النمط:' : 'Theme:'}
              </span>
              <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-xl border border-white/5">
                {themeList.map((t) => {
                  const isActive = currentTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onSelectTheme(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                        isActive
                          ? 'bg-white/20 text-white shadow-sm ring-1 ring-white/30'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: t.previewColor }}
                      />
                      <span>{isAr ? t.nameAr : t.nameEn}</span>
                      {isActive && <Check className="w-3 h-3 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layout Mode Selectors */}
            <div className="flex items-center gap-2 border-r sm:border-l border-slate-700/60 px-4">
              <span className="text-[11px] font-semibold text-slate-400">
                {isAr ? 'طريقة العرض:' : 'Layout:'}
              </span>
              <div className="flex items-center gap-1 p-1 bg-black/40 rounded-xl border border-white/5">
                <button
                  onClick={() => onSelectLayout('grid')}
                  title={isAr ? 'شبكة البطاقات' : 'Grid View'}
                  className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                    currentLayout === 'grid'
                      ? 'bg-white/20 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="text-[11px]">{isAr ? 'بطاقات' : 'Grid'}</span>
                </button>

                <button
                  onClick={() => onSelectLayout('list')}
                  title={isAr ? 'جدول المواعيد الزمني' : 'Schedule List View'}
                  className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                    currentLayout === 'list'
                      ? 'bg-white/20 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span className="text-[11px]">{isAr ? 'جدول' : 'List'}</span>
                </button>

                <button
                  onClick={() => onSelectLayout('spotlight')}
                  title={isAr ? 'العرض السينمائي المكبر' : 'Spotlight View'}
                  className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                    currentLayout === 'spotlight'
                      ? 'bg-white/20 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span className="text-[11px]">{isAr ? 'سينمائي' : 'Spotlight'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Accordion Dropdown */}
        {isOpen && (
          <div className="sm:hidden pt-3 mt-2 border-t border-slate-800 space-y-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block mb-1.5">
                {isAr ? 'اختر النمط البصري:' : 'Select Visual Style:'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {themeList.map((t) => {
                  const isActive = currentTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onSelectTheme(t.id)}
                      className={`p-2 rounded-xl text-xs font-bold flex items-center justify-between border ${
                        isActive
                          ? 'bg-white/10 border-white/30 text-white'
                          : 'bg-black/30 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: t.previewColor }}
                        />
                        <span className="text-[11px] truncate">{isAr ? t.nameAr : t.nameEn}</span>
                      </div>
                      {isActive && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-slate-400 block mb-1.5">
                {isAr ? 'طريقة العرض:' : 'Layout Format:'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'grid', labelAr: 'بطاقات', labelEn: 'Grid', icon: LayoutGrid },
                  { id: 'list', labelAr: 'جدول زمني', labelEn: 'List', icon: ListFilter },
                  { id: 'spotlight', labelAr: 'سينمائي', labelEn: 'Spotlight', icon: Tv },
                ].map((l) => {
                  const Icon = l.icon;
                  const isActive = currentLayout === l.id;
                  return (
                    <button
                      key={l.id}
                      onClick={() => onSelectLayout(l.id as any)}
                      className={`p-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                        isActive
                          ? 'bg-white/10 border-white/30 text-white'
                          : 'bg-black/30 border-slate-800 text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="text-[11px]">{isAr ? l.labelAr : l.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
