import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  History,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { Language } from '../../types';
import { SiteConfig } from '../../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../../data/defaultSiteConfig';

export interface ConfigSnapshot {
  id: string;
  savedAt: string;
  note: string;
  config: SiteConfig;
}

interface DevBackupsTabProps {
  liveConfig: SiteConfig;
  draft: SiteConfig;
  hasUnsaved: boolean;
  snapshots: ConfigSnapshot[];
  lang: Language;
  onApplyDraft: (cfg: SiteConfig) => void;
  onSaveSnapshotNow: (note: string) => void;
  onRestoreSnapshot: (snap: ConfigSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onSaveConfig: (cfg?: SiteConfig) => Promise<void>;
  onShowBanner: (type: 'success' | 'warning' | 'error', text: string) => void;
}

function collectDiffs(
  liveObj: Record<string, unknown>,
  draftObj: Record<string, unknown>,
  prefix = ''
): Array<{ key: string; fromVal: string; toVal: string }> {
  const diffs: Array<{ key: string; fromVal: string; toVal: string }> = [];
  const allKeys = new Set([...Object.keys(liveObj || {}), ...Object.keys(draftObj || {})]);
  for (const k of allKeys) {
    if (k === 'updatedAt') continue;
    const path = prefix ? `${prefix}.${k}` : k;
    const a = liveObj?.[k];
    const b = draftObj?.[k];
    if (
      a &&
      b &&
      typeof a === 'object' &&
      typeof b === 'object' &&
      !Array.isArray(a) &&
      !Array.isArray(b)
    ) {
      diffs.push(
        ...collectDiffs(a as Record<string, unknown>, b as Record<string, unknown>, path)
      );
    } else {
      const sa = JSON.stringify(a);
      const sb = JSON.stringify(b);
      if (sa !== sb) {
        diffs.push({
          key: path,
          fromVal: typeof a === 'string' ? a : sa ?? '—',
          toVal: typeof b === 'string' ? b : sb ?? '—',
        });
      }
    }
  }
  return diffs;
}

export const DevBackupsTab: React.FC<DevBackupsTabProps> = ({
  liveConfig,
  draft,
  hasUnsaved,
  snapshots,
  lang,
  onApplyDraft,
  onSaveSnapshotNow,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onSaveConfig,
  onShowBanner,
}) => {
  const isAr = lang === 'ar';
  const [snapshotNote, setSnapshotNote] = useState('');
  const importConfigRef = useRef<HTMLInputElement | null>(null);

  const diffs = useMemo(() => {
    return collectDiffs(
      liveConfig as unknown as Record<string, unknown>,
      draft as unknown as Record<string, unknown>
    );
  }, [liveConfig, draft]);

  const handleDownloadConfigFile = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `site-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowBanner('success', isAr ? 'نزل ملف إعدادات الموقع JSON' : 'Config JSON downloaded');
  };

  const handleUploadConfigFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as Partial<SiteConfig>;
      if (!raw || typeof raw !== 'object' || !raw.site) {
        onShowBanner('error', isAr ? 'الملف ده مش ملف إعدادات صحيح' : 'Invalid config JSON');
        return;
      }
      const merged: SiteConfig = {
        ...DEFAULT_SITE_CONFIG,
        ...raw,
        site: { ...DEFAULT_SITE_CONFIG.site, ...(raw.site || {}) },
        form: { ...DEFAULT_SITE_CONFIG.form, ...(raw.form || {}) },
        program: { ...DEFAULT_SITE_CONFIG.program, ...(raw.program || {}) },
        adminControl: { ...DEFAULT_SITE_CONFIG.adminControl, ...(raw.adminControl || {}) },
        scannerControl: { ...DEFAULT_SITE_CONFIG.scannerControl, ...(raw.scannerControl || {}) },
        security: { ...DEFAULT_SITE_CONFIG.security, ...(raw.security || {}) },
        theme: { ...DEFAULT_SITE_CONFIG.theme, ...(raw.theme || {}) },
      };
      onApplyDraft(merged);
      onShowBanner('success', isAr ? 'اتحملت الإعدادات في المسودة — اضغط حفظ لتطبيقها' : 'Loaded into draft');
    } catch {
      onShowBanner('error', isAr ? 'معرفتش أقرأ ملف الـ JSON' : 'Failed to parse JSON');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div key="backups" className="anim-step-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
            {isAr ? 'النسخ الاحتياطي وسجل التعديلات' : 'Backups & Change History'}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
            {isAr
              ? 'احفظ نسخة من إعدادات الموقع أو شوف الفرق قبل الحفظ أو ارجع لأي نسخة قديمة'
              : 'Compare unsaved changes, export config files, and restore earlier snapshots'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadConfigFile}
            className="btn-brutal px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير الإعدادات JSON' : 'Export Config'}</span>
          </button>
          <button
            type="button"
            onClick={() => importConfigRef.current?.click()}
            className="btn-brutal px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isAr ? 'استيراد ملف إعدادات' : 'Import Config'}</span>
          </button>
          <input
            ref={importConfigRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleUploadConfigFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Live Diff Viewer (Draft vs Published) */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
          <h3 className="text-sm sm:text-base font-black text-[#111113]">
            {isAr ? 'التعديلات اللي لسه متحفظتش' : 'Unsaved Changes Preview'}
          </h3>
          {hasUnsaved && (
            <button
              type="button"
              onClick={() => void onSaveConfig()}
              className="btn-brutal px-3.5 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isAr ? 'احفظهم دلوقتي' : 'Save Now'}</span>
            </button>
          )}
        </div>

        {diffs.length === 0 ? (
          <p className="text-xs font-bold text-[#111113]/55 py-4 text-center">
            {isAr ? 'كل حاجة متطابقة مع النسخة المنشورة حالياً' : 'Everything matches the live published config'}
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {diffs.map((d) => (
              <div
                key={d.key}
                className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/20 text-xs space-y-1"
              >
                <p dir="ltr" className="font-mono font-black text-[#111113] text-start">
                  {d.key}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-900 font-bold truncate">
                    {isAr ? 'القديم: ' : 'Old: '} {d.fromVal}
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold truncate">
                    {isAr ? 'الجديد: ' : 'New: '} {d.toVal}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Local Snapshots History */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111113]/10 pb-2.5">
          <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
            <History className="w-4 h-4 text-[#CA8A04]" />
            <span>{isAr ? 'النسخ المحفوظة على الجهاز ده' : 'Saved Snapshots'}</span>
          </h3>
          <span className="text-xs font-mono font-black tabular-nums text-[#111113]/60">
            {snapshots.length} / 15
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={snapshotNote}
            onChange={(e) => setSnapshotNote(e.target.value)}
            placeholder={isAr ? 'اكتب اسم للنسخة مثلاً: قبل فتح الحجز...' : 'Snapshot label (optional)...'}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:bg-white focus:outline-none text-xs font-bold text-[#111113]"
          />
          <button
            type="button"
            onClick={() => {
              onSaveSnapshotNow(snapshotNote.trim() || (isAr ? 'نسخة يدوية' : 'Manual snapshot'));
              setSnapshotNote('');
            }}
            className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>{isAr ? 'حفظ لقطة دلوقتي' : 'Save Snapshot'}</span>
          </button>
        </div>

        {snapshots.length === 0 ? (
          <p className="text-xs font-bold text-[#111113]/50 py-6 text-center">
            {isAr
              ? 'أول ما تحفظ أي تعديل أو تضغط "حفظ لقطة"، النسخة هتتسجل هنا عشان تقدر ترجع لها'
              : 'Snapshots appear automatically whenever you save changes'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-3.5 rounded-2xl bg-[#F8F7F4] border-2 border-[#111113] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black text-[#111113] truncate">
                    {snap.note}
                  </p>
                  <p className="text-[11px] font-mono text-[#111113]/65 mt-0.5 tabular-nums">
                    {new Date(snap.savedAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')} ·{' '}
                    {snap.config.site.isBookingOpen ? (isAr ? 'حجز مفتوح' : 'Open') : isAr ? 'حجز مقفول' : 'Closed'} ·{' '}
                    {snap.config.theme.preset}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestoreSnapshot(snap)}
                    className="btn-brutal px-3 py-1.5 rounded-xl bg-white hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'رجّعها' : 'Restore'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnapshot(snap.id)}
                    className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white cursor-pointer"
                    title={isAr ? 'مسح' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
