import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { Language } from '../types';
import {
  deleteChristmasPhoto,
  listChristmasPhotos,
  SavedChristmasPhoto,
} from '../services/christmasPhotosDb';

interface ChristmasPhotosManagerProps {
  lang: Language;
  onCountChange?: (count: number) => void;
  onNotify?: (type: 'success' | 'warning' | 'error', text: string) => void;
}

function formatPhotoDate(iso: string, isAr: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function triggerPhotoDownload(photo: SavedChristmasPhoto) {
  const link = document.createElement('a');
  link.href = photo.cardImageDataUrl;
  link.download = `christmas-card-${photo.id}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export const ChristmasPhotosManager: React.FC<ChristmasPhotosManagerProps> = ({
  lang,
  onCountChange,
  onNotify,
}) => {
  const isAr = lang === 'ar';

  const [photos, setPhotos] = useState<SavedChristmasPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<SavedChristmasPhoto | null>(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await listChristmasPhotos(120);
      setPhotos(items);
      onCountChange?.(items.length);
    } catch (err) {
      console.error(err);
      setError(
        isAr
          ? 'تعذّر تحميل صور الكريسماس من قاعدة البيانات. تأكد من الاتصال وحاول تاني.'
          : 'Could not load Christmas photos from database.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAr, onCountChange]);

  useEffect(() => {
    void loadPhotos();
  }, [loadPhotos]);

  useEffect(() => {
    if (!previewPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewPhoto]);

  const handleDelete = async (photoId: string) => {
    setBusyId(photoId);
    try {
      await deleteChristmasPhoto(photoId);
      setPhotos((prev) => {
        const next = prev.filter((p) => p.id !== photoId);
        onCountChange?.(next.length);
        return next;
      });
      setConfirmDeleteId(null);
      if (previewPhoto?.id === photoId) setPreviewPhoto(null);
      onNotify?.('success', isAr ? 'تم حذف الصورة.' : 'Photo deleted.');
    } catch (err) {
      console.error(err);
      onNotify?.('error', isAr ? 'تعذّر حذف الصورة.' : 'Could not delete photo.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header KPI & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] p-4 sm:p-5 flex items-center justify-between gap-5 sm:min-w-[260px]">
          <div>
            <p className="text-xs font-extrabold text-[#111113]/60">
              {isAr ? 'صور الكريسماس المحمّلة' : 'Downloaded Christmas Photos'}
            </p>
            <p className="text-3xl sm:text-4xl font-black tabular-nums mt-1 text-[#111113]">
              {photos.length}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#0E2C23] text-[#FACC15] border-2 border-[#111113] flex items-center justify-center shrink-0">
            <ImageIcon className="w-6 h-6" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadPhotos()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] font-black text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-center"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث الصور' : 'Refresh'}</span>
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-4 flex items-center gap-3 text-red-900 font-bold text-xs sm:text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading && photos.length === 0 ? (
        <div className="bg-white border-2 border-[#111113] rounded-3xl p-12 flex flex-col items-center justify-center gap-3 text-[#111113]/65">
          <Loader2 className="w-7 h-7 animate-spin text-[#0E2C23]" />
          <p className="text-sm font-bold">{isAr ? 'جاري تحميل الصور...' : 'Loading photos...'}</p>
        </div>
      ) : photos.length === 0 ? (
        <div className="bg-white border-2 border-[#111113] rounded-3xl shadow-[4px_4px_0px_#111113] p-10 sm:p-14 text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F8F7F4] border-2 border-[#111113]/20 flex items-center justify-center text-[#111113]/40">
            <ImageIcon className="w-7 h-7" />
          </div>
          <h3 className="text-base sm:text-lg font-black text-[#111113]">
            {isAr ? 'مفيش صور متحمّلة لسه' : 'No downloaded photos yet'}
          </h3>
          <p className="text-xs sm:text-sm font-semibold text-[#111113]/60 max-w-md mx-auto">
            {isAr
              ? 'أول ما أي حد يرفع صورته ويختار إطار ويدوس «تحميل الصورة»، هتظهر صورته بالإطار هنا فوراً.'
              : 'As soon as a visitor downloads their framed photo, it will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {photos.map((photo) => {
            const isConfirming = confirmDeleteId === photo.id;
            const isBusy = busyId === photo.id;

            return (
              <div
                key={photo.id}
                className="bg-white border-2 border-[#111113] rounded-2xl shadow-[3px_3px_0px_#111113] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  className="block w-full aspect-[3/4] bg-[#F5F2EC] overflow-hidden cursor-pointer group"
                >
                  <img
                    src={photo.cardImageDataUrl}
                    alt={isAr ? 'صورة كريسماس محمّلة' : 'Downloaded Christmas card'}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="p-2.5 sm:p-3 border-t-2 border-[#111113] space-y-2">
                  <p className="text-[11px] font-bold text-[#111113]/65 truncate">
                    {formatPhotoDate(photo.createdAt, isAr)}
                  </p>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(photo.id)}
                        className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? '...' : isAr ? 'تأكيد الحذف' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#111113]/25 text-[#111113] text-[11px] font-bold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerPhotoDownload(photo)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#0E2C23] hover:bg-[#153E31] text-[#FBF7EE] text-[11px] font-black transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'تحميل' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(photo.id)}
                        aria-label={isAr ? 'حذف الصورة' : 'Delete photo'}
                        className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Size Preview Modal */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-[#111113]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-[#F8F7F4] border-2 border-[#111113] rounded-3xl shadow-[8px_8px_0px_#111113] p-4 sm:p-5 max-w-md w-full space-y-4"
          >
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="absolute top-3 end-3 z-10 w-9 h-9 rounded-full bg-white hover:bg-[#FACC15] border-2 border-[#111113] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="rounded-2xl overflow-hidden border-2 border-[#111113] bg-white">
              <img
                src={previewPhoto.cardImageDataUrl}
                alt={isAr ? 'معاينة الصورة' : 'Photo preview'}
                className="w-full h-auto block"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#111113]/70">
                {formatPhotoDate(previewPhoto.createdAt, isAr)}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerPhotoDownload(previewPhoto)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E2C23] hover:bg-[#153E31] text-white text-xs font-black cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'تحميل الصورة' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === previewPhoto.id}
                  onClick={() => void handleDelete(previewPhoto.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isAr ? 'حذف' : 'Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
