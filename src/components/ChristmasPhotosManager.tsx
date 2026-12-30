import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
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
  deleteDuplicateChristmasPhotos,
  listChristmasPhotosDetailed,
  SavedChristmasPhoto,
} from '../services/christmasPhotosDb';

interface ChristmasPhotosManagerProps {
  lang: Language;
  onCountChange?: (count: number) => void;
  onNotify?: (type: 'success' | 'warning' | 'error', text: string) => void;
}

function formatPhotoDate(iso: string, isAr: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()) || d.getTime() === 0) return '—';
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

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Malformed data URL');
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1).replace(/\s/g, '');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const binaryStr = window.atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function getFileExtensionFromDataUrl(dataUrl: string): string {
  if (dataUrl.startsWith('data:image/png')) return 'png';
  if (dataUrl.startsWith('data:image/webp')) return 'webp';
  return 'jpg';
}

function triggerReliablePhotoDownload(photo: SavedChristmasPhoto): void {
  const blob = dataUrlToBlob(photo.cardImageDataUrl);
  const ext = getFileExtensionFromDataUrl(photo.cardImageDataUrl);
  const safeId = photo.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'card';
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `christmas-card-${safeId}.${ext}`;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  // Wait before removing link and revoking URL so Safari/Firefox/mobile WebViews complete the save reliably
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }, 6000);
}

export const ChristmasPhotosManager: React.FC<ChristmasPhotosManagerProps> = ({
  lang,
  onCountChange,
  onNotify,
}) => {
  const isAr = lang === 'ar';

  const [photos, setPhotos] = useState<SavedChristmasPhoto[]>([]);
  const [duplicateIds, setDuplicateIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<SavedChristmasPhoto | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  const onCountChangeRef = useRef(onCountChange);
  const onNotifyRef = useRef(onNotify);
  const loadReqIdRef = useRef(0);
  const downloadedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCountChangeRef.current = onCountChange;
    onNotifyRef.current = onNotify;
  }, [onCountChange, onNotify]);

  useEffect(() => {
    return () => {
      if (downloadedTimerRef.current) window.clearTimeout(downloadedTimerRef.current);
    };
  }, []);

  const loadPhotos = useCallback(async () => {
    const reqId = ++loadReqIdRef.current;
    setLoading(true);
    setError('');
    try {
      const { photos: uniquePhotos, duplicateIds: extraDupIds } =
        await listChristmasPhotosDetailed(150);
      if (reqId !== loadReqIdRef.current) return;
      setPhotos(uniquePhotos);
      setDuplicateIds(extraDupIds);
      setBrokenIds({});
      onCountChangeRef.current?.(uniquePhotos.length);
    } catch (err) {
      if (reqId !== loadReqIdRef.current) return;
      console.error(err);
      setError(
        isAr
          ? 'تعذّر تحميل صور الكريسماس من قاعدة البيانات. تأكد من الاتصال وحاول تاني.'
          : 'Could not load Christmas photos from database.'
      );
    } finally {
      if (reqId === loadReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [isAr]);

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

  const handleDownload = (photo: SavedChristmasPhoto) => {
    if (brokenIds[photo.id] || downloadingId === photo.id) return;
    setDownloadingId(photo.id);
    try {
      triggerReliablePhotoDownload(photo);
      setDownloadedId(photo.id);
      if (downloadedTimerRef.current) window.clearTimeout(downloadedTimerRef.current);
      downloadedTimerRef.current = window.setTimeout(() => {
        setDownloadedId((cur) => (cur === photo.id ? null : cur));
      }, 1800);
    } catch (err) {
      console.error('Failed downloading Christmas photo:', err);
      onNotifyRef.current?.(
        'error',
        isAr ? 'تعذّر تحميل الصورة، جرّب تحديث الصفحة وحاول تاني.' : 'Could not download photo.'
      );
    } finally {
      window.setTimeout(() => {
        setDownloadingId((cur) => (cur === photo.id ? null : cur));
      }, 350);
    }
  };

  const handleCleanDuplicates = async () => {
    if (duplicateIds.length === 0 || cleaningDuplicates) return;
    setCleaningDuplicates(true);
    try {
      const removed = await deleteDuplicateChristmasPhotos(duplicateIds);
      setDuplicateIds([]);
      onNotifyRef.current?.(
        'success',
        isAr
          ? `تم حذف ${removed} صورة مكررة من القاعدة.`
          : `Removed ${removed} duplicate photos.`
      );
      await loadPhotos();
    } catch (err) {
      console.error(err);
      onNotifyRef.current?.(
        'error',
        isAr ? 'تعذّر حذف الصور المكررة.' : 'Could not remove duplicates.'
      );
    } finally {
      setCleaningDuplicates(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    setBusyId(photoId);
    try {
      await deleteChristmasPhoto(photoId);
      setPhotos((prev) => {
        const next = prev.filter((p) => p.id !== photoId);
        onCountChangeRef.current?.(next.length);
        return next;
      });
      setConfirmDeleteId(null);
      if (previewPhoto?.id === photoId) setPreviewPhoto(null);
      onNotifyRef.current?.('success', isAr ? 'تم حذف الصورة.' : 'Photo deleted.');
    } catch (err) {
      console.error(err);
      onNotifyRef.current?.('error', isAr ? 'تعذّر حذف الصورة.' : 'Could not delete photo.');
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

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          {duplicateIds.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCleanDuplicates()}
              disabled={cleaningDuplicates}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border-2 border-[#111113] shadow-[3px_3px_0px_#111113] font-black text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {cleaningDuplicates ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>
                {isAr
                  ? `تنظيف المكرر (${duplicateIds.length})`
                  : `Clean Duplicates (${duplicateIds.length})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadPhotos()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] font-black text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث الصور' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-4 flex items-center justify-between gap-3 text-red-900 font-bold text-xs sm:text-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPhotos()}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-black cursor-pointer shrink-0"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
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
              ? 'أول ما أي حد يرفع صورته ويختار إطار ويدوس «تحميل الصورة»، هتظهر صورته بالإطار هنا فوراً من غير تكرار.'
              : 'As soon as a visitor downloads their framed photo, it will appear here automatically without duplicates.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {photos.map((photo) => {
            const isConfirming = confirmDeleteId === photo.id;
            const isBusy = busyId === photo.id;
            const isDownloading = downloadingId === photo.id;
            const isDownloaded = downloadedId === photo.id;
            const isBroken = Boolean(brokenIds[photo.id]);

            return (
              <div
                key={photo.id}
                className="bg-white border-2 border-[#111113] rounded-2xl shadow-[3px_3px_0px_#111113] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  disabled={isBroken}
                  onClick={() => setPreviewPhoto(photo)}
                  className="block w-full aspect-[3/4] bg-[#F5F2EC] overflow-hidden cursor-pointer group disabled:cursor-not-allowed"
                >
                  {isBroken ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#111113]/40 p-3 text-center">
                      <AlertCircle className="w-6 h-6" />
                      <span className="text-[11px] font-bold">
                        {isAr ? 'تعذّر عرض الصورة' : 'Image unavailable'}
                      </span>
                    </div>
                  ) : (
                    <img
                      src={photo.cardImageDataUrl}
                      alt={isAr ? 'صورة كريسماس محمّلة' : 'Downloaded Christmas card'}
                      decoding="async"
                      onError={() =>
                        setBrokenIds((prev) => ({ ...prev, [photo.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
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
                        disabled={isBroken || isDownloading}
                        onClick={() => handleDownload(photo)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer disabled:opacity-50 ${
                          isDownloaded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#0E2C23] hover:bg-[#153E31] text-[#FBF7EE]'
                        }`}
                      >
                        {isDownloading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : isDownloaded ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Download className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {isDownloaded
                            ? isAr
                              ? 'تم التحميل'
                              : 'Saved'
                            : isAr
                            ? 'تحميل'
                            : 'Save'}
                        </span>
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
                  disabled={downloadingId === previewPhoto.id}
                  onClick={() => handleDownload(previewPhoto)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-black cursor-pointer disabled:opacity-50 ${
                    downloadedId === previewPhoto.id
                      ? 'bg-emerald-600'
                      : 'bg-[#0E2C23] hover:bg-[#153E31]'
                  }`}
                >
                  {downloadedId === previewPhoto.id ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {downloadedId === previewPhoto.id
                      ? isAr
                        ? 'تم التحميل'
                        : 'Saved'
                      : isAr
                      ? 'تحميل الصورة'
                      : 'Download'}
                  </span>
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
