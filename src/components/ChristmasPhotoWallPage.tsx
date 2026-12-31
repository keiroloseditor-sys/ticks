import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ImagePlus,
  Loader2,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { CHRISTMAS_FRAMES, ChristmasFrameId } from '../types/christmasWall';
import {
  prepareUploadedPhoto,
  renderArchiveSnapshotAndPng,
  triggerPngBlobDownload,
} from '../utils/christmasCardCanvas';
import { saveDownloadedChristmasPhoto } from '../services/christmasPhotosDb';
import { ChristmasDecoratedPhoto } from './ChristmasDecoratedPhoto';
import { NewYearCountdownBanner } from './NewYearCountdownBanner';
import { NewYearCelebrationOverlay } from './NewYearCelebrationOverlay';

interface ChristmasPhotoWallPageProps {
  lang: Language;
  siteConfig?: SiteConfig;
  onExitToSite: () => void;
}

export const ChristmasPhotoWallPage: React.FC<ChristmasPhotoWallPageProps> = ({
  lang,
  siteConfig,
  onExitToSite,
}) => {
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const showCountdown = siteConfig?.festive?.showNewYearCountdown ?? true;
  const celebrationEnabled = siteConfig?.festive?.newYearCelebrationEnabled ?? true;

  const [showCelebration, setShowCelebration] = useState(false);
  const didAutoCelebrateRef = useRef(false);

  const handleTriggerCelebration = useCallback(
    (autoTriggered: boolean) => {
      if (!celebrationEnabled) return;
      if (autoTriggered) {
        if (didAutoCelebrateRef.current) return;
        didAutoCelebrateRef.current = true;
      }
      setShowCelebration(true);
    },
    [celebrationEnabled]
  );

  const [imageDataUrl, setImageDataUrl] = useState('');
  const [thumbDataUrl, setThumbDataUrl] = useState('');
  const [sourcePhotoHash, setSourcePhotoHash] = useState('');
  const [selectedFrameId, setSelectedFrameId] = useState<ChristmasFrameId>('snowy_slate_gifts');
  const [photoZoom, setPhotoZoom] = useState(1.02);
  const [photoOffsetX, setPhotoOffsetX] = useState(0);
  const [photoOffsetY, setPhotoOffsetY] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isDownloadingRef = useRef(false);
  const lastArchivedKeyRef = useRef('');
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setIsReading(true);
    try {
      const prepared = await prepareUploadedPhoto(file);
      setImageDataUrl(prepared.hdDataUrl);
      setThumbDataUrl(prepared.thumbDataUrl);
      setSourcePhotoHash(prepared.sourcePhotoHash);
      lastArchivedKeyRef.current = '';
      setPhotoZoom(1.02);
      setPhotoOffsetX(0);
      setPhotoOffsetY(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذّر قراءة الصورة.'
          : 'Could not read image.'
      );
    } finally {
      setIsReading(false);
    }
  };

  const handlePhotoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageDataUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: photoOffsetX,
      origY: photoOffsetY,
    };
  };

  const handlePhotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setPhotoOffsetX(Math.max(-50, Math.min(50, Math.round(dragStateRef.current.origX + dx * 0.25))));
    setPhotoOffsetY(Math.max(-50, Math.min(50, Math.round(dragStateRef.current.origY + dy * 0.25))));
  };

  const handlePhotoPointerUp = () => {
    dragStateRef.current = null;
  };

  const handleDownload = async () => {
    if (!imageDataUrl) {
      fileInputRef.current?.click();
      return;
    }
    if (isDownloadingRef.current) return;
    isDownloadingRef.current = true;
    setError('');
    setIsDownloading(true);
    try {
      const archiveKey = `${sourcePhotoHash}|${selectedFrameId}|${photoZoom.toFixed(2)}|${photoOffsetX}|${photoOffsetY}`;
      const { snapshotDataUrl, pngBlob } = await renderArchiveSnapshotAndPng({
        imageDataUrl,
        frameId: selectedFrameId,
        photoZoom,
        photoOffsetX,
        photoOffsetY,
      });

      // Commit to Firestore FIRST before triggering file download (mobile browsers can suspend tabs on download!)
      if (snapshotDataUrl && lastArchivedKeyRef.current !== archiveKey) {
        try {
          await saveDownloadedChristmasPhoto({
            frameId: selectedFrameId,
            cardImageDataUrl: snapshotDataUrl,
            sourcePhotoHash: sourcePhotoHash || undefined,
          });
          lastArchivedKeyRef.current = archiveKey;
        } catch (err) {
          console.error('Could not archive downloaded Christmas card:', err);
        }
      }

      triggerPngBlobDownload(pngBlob);

      confetti({
        particleCount: 38,
        spread: 55,
        origin: { y: 0.7 },
        colors: ['#D6B15C', '#0E2C23', '#7E1D24', '#FAF6EE'],
      });
    } catch {
      setError(
        isAr ? 'تعذّر تحميل الصورة، حاول مرة أخرى.' : 'Could not download image.'
      );
    } finally {
      isDownloadingRef.current = false;
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F2EC] text-[#17211D] flex flex-col">
      {/* Minimal Clean Top Bar */}
      <header className="sticky top-0 z-40 bg-[#F5F2EC]/95 backdrop-blur-md border-b border-[#17211D]/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={onExitToSite}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#17211D] hover:text-[#7E1D24] transition-colors cursor-pointer whitespace-nowrap"
          >
            <BackIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>

          <h1 className="text-sm sm:text-base font-extrabold text-[#17211D] whitespace-nowrap">
            {isAr ? 'صور الكريسماس' : 'Christmas Photos'}
          </h1>

          <div className="w-12" aria-hidden="true" />
        </div>
      </header>

      {showCountdown && (
        <NewYearCountdownBanner
          lang={lang}
          celebrationEnabled={celebrationEnabled}
          onTriggerCelebration={handleTriggerCelebration}
        />
      )}

      {/* Focused Private Workspace — Upload + Visual Frames + Download ONLY */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Live Card Preview */}
          <div className="lg:col-span-6 flex flex-col items-center gap-3 w-full lg:sticky lg:top-20">
            <div className="w-full max-w-[400px]">
              <ChristmasDecoratedPhoto
                imageDataUrl={imageDataUrl}
                frameId={selectedFrameId}
                photoZoom={photoZoom}
                photoOffsetX={photoOffsetX}
                photoOffsetY={photoOffsetY}
                isAr={isAr}
                draggablePhoto={Boolean(imageDataUrl)}
                onPhotoPointerDown={handlePhotoPointerDown}
                onPhotoPointerMove={handlePhotoPointerMove}
                onPhotoPointerUp={handlePhotoPointerUp}
                onEmptyClick={() => fileInputRef.current?.click()}
              />
            </div>

            {imageDataUrl && (
              <div className="w-full max-w-[400px] pt-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#17211D]/65">
                  <span className="inline-flex items-center gap-1.5">
                    <ZoomIn className="w-3.5 h-3.5" />
                    {isAr ? 'اسحب الصورة أو قرّبها لضبطها' : 'Drag or zoom to fit'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoZoom(1.02);
                      setPhotoOffsetX(0);
                      setPhotoOffsetY(0);
                    }}
                    className="inline-flex items-center gap-1 text-[#7E1D24] hover:underline font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isAr ? 'ضبط' : 'Reset'}</span>
                  </button>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.1}
                  step={0.02}
                  value={photoZoom}
                  onChange={(e) => setPhotoZoom(Number(e.target.value))}
                  aria-label={isAr ? 'تكبير الصورة' : 'Zoom photo'}
                  className="w-full accent-[#0E2C23] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Upload + Pure Visual Frame Grid + Download */}
          <div className="lg:col-span-6 space-y-5 w-full">
            {/* Upload Box */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                isDraggingOver
                  ? 'border-[#B48A3E] bg-[#FAF4E6]'
                  : imageDataUrl
                  ? 'border-[#0E2C23]/30 bg-white hover:border-[#0E2C23]/60'
                  : 'border-[#17211D]/22 bg-white hover:border-[#0E2C23]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#0E2C23] text-[#EBD392] flex items-center justify-center shrink-0">
                  {isReading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : imageDataUrl ? (
                    <ImagePlus className="w-5 h-5" />
                  ) : (
                    <Upload className="w-5 h-5" />
                  )}
                </div>
                <span className="text-sm font-bold text-[#17211D] truncate">
                  {isReading
                    ? isAr
                      ? 'جاري الفتح...'
                      : 'Loading...'
                    : imageDataUrl
                    ? isAr
                      ? 'تغيير الصورة'
                      : 'Change Photo'
                    : isAr
                    ? 'ارفع صورتك'
                    : 'Upload Photo'}
                </span>
              </div>

              {imageDataUrl && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageDataUrl('');
                    setThumbDataUrl('');
                    setSourcePhotoHash('');
                    lastArchivedKeyRef.current = '';
                  }}
                  aria-label={isAr ? 'حذف الصورة' : 'Remove photo'}
                  className="w-8 h-8 rounded-full bg-[#F5F2EC] text-[#7E1D24] hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Pure Visual Frame Picker — featured label ONLY on #1 */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-2.5 gap-y-4 sm:gap-x-3 sm:gap-y-4 pt-2">
              {CHRISTMAS_FRAMES.map((frame, index) => {
                const active = selectedFrameId === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => setSelectedFrameId(frame.id)}
                    aria-label={
                      frame.featured
                        ? isAr
                          ? 'مميز'
                          : 'Featured'
                        : isAr
                        ? `شكل ${index + 1}`
                        : `Style ${index + 1}`
                    }
                    aria-pressed={active}
                    className={`group relative rounded-xl p-1 transition-all cursor-pointer ${
                      active
                        ? 'ring-2 ring-[#0E2C23] bg-white shadow-md scale-[1.02]'
                        : 'ring-1 ring-[#17211D]/10 bg-white/70 hover:ring-[#17211D]/35'
                    }`}
                  >
                    {frame.featured && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-[#881E27] text-[#FCF8F1] text-[10px] font-bold tracking-wide shadow-sm whitespace-nowrap border border-[#EBD392]/70">
                        {isAr ? 'مميز' : 'Featured'}
                      </span>
                    )}

                    <ChristmasDecoratedPhoto
                      imageDataUrl={thumbDataUrl || imageDataUrl}
                      frameId={frame.id}
                      photoZoom={photoZoom}
                      photoOffsetX={photoOffsetX}
                      photoOffsetY={photoOffsetY}
                      thumbnailMode={true}
                      isAr={isAr}
                      className="rounded-lg"
                    />

                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 w-5 h-5 rounded-full bg-[#0E2C23] text-[#EBD392] border border-[#EBD392] flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {error && (
              <p className="text-xs sm:text-sm font-bold text-[#7E1D24] bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-center">
                {error}
              </p>
            )}

            {/* Primary Download Action */}
            <button
              type="button"
              disabled={isDownloading || isReading}
              onClick={() => void handleDownload()}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-[#0E2C23] hover:bg-[#153E31] text-[#FBF7EE] text-sm sm:text-base font-extrabold transition-colors cursor-pointer disabled:opacity-55 shadow-[0_14px_30px_-14px_rgba(14,44,35,0.55)]"
            >
              {isDownloading ? (
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              ) : (
                <Download className="w-5 h-5 shrink-0" />
              )}
              <span>
                {isDownloading
                  ? isAr
                    ? 'جاري التحميل...'
                    : 'Preparing...'
                  : isAr
                  ? 'تحميل الصورة'
                  : 'Download Photo'}
              </span>
            </button>
          </div>
        </div>
      </main>

      <NewYearCelebrationOverlay
        isOpen={showCelebration && celebrationEnabled}
        lang={lang}
        onClose={() => setShowCelebration(false)}
      />
    </div>
  );
};
