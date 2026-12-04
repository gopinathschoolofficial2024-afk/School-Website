import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import type {
  DownloadDocItem,
  GalleryItem,
  HeroSlide,
  HeroSlideFitMode,
  ImportantLinkItem,
  NewsEventItem,
  VideoCardItem,
} from '../../types/school';
import { cmsService } from '../../services/cms';
import { PublishMetaFields } from './InstitutionalManagers';
import type { ConfirmRequest } from './StaffUsersAndLogsPanel';
import {
  computeHeroSlideFraming,
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
  DEFAULT_SLIDER_ASPECT,
  detectFacesAndFocalPoint,
} from '../../utils/heroCrop';

function FocalPointSliderPreview({
  src,
  alt,
  focalX,
  focalY,
  fitMode,
  title,
  caption,
  previewLang = 'en',
  faceInBottom30 = false,
  showArrows = false,
  compactCaption = false,
  onChangeFocal,
  onCommitFocal,
  onNaturalDimensions,
}: {
  src: string;
  alt: string;
  focalX: number;
  focalY: number;
  fitMode: HeroSlideFitMode;
  title?: string;
  caption?: string;
  previewLang?: 'en' | 'as';
  faceInBottom30?: boolean;
  showArrows?: boolean;
  compactCaption?: boolean;
  onChangeFocal: (x: number, y: number) => void;
  onCommitFocal?: (x: number, y: number) => void;
  onNaturalDimensions?: (w: number, h: number) => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastCoordsRef = useRef<{ x: number; y: number }>({ x: focalX, y: focalY });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    lastCoordsRef.current = { x, y };
    onChangeFocal(x, y);
  };

  return (
    <div
      ref={boxRef}
      role={fitMode === 'cover' ? 'slider' : undefined}
      tabIndex={fitMode === 'cover' ? 0 : undefined}
      aria-label={
        fitMode === 'cover'
          ? `Drag or use arrow keys to adjust focus point (${Math.round(focalX)}%, ${Math.round(focalY)}%)`
          : undefined
      }
      aria-valuetext={
        fitMode === 'cover' ? `${Math.round(focalX)}% X, ${Math.round(focalY)}% Y` : undefined
      }
      onPointerDown={(e) => {
        if (fitMode !== 'cover') return;
        e.preventDefault();
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || fitMode !== 'cover') return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        onCommitFocal?.(lastCoordsRef.current.x, lastCoordsRef.current.y);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      onKeyDown={(e) => {
        if (fitMode !== 'cover') return;
        const step = e.shiftKey ? 10 : 3;
        let nextX = focalX;
        let nextY = focalY;
        if (e.key === 'ArrowLeft') nextX = Math.max(0, focalX - step);
        else if (e.key === 'ArrowRight') nextX = Math.min(100, focalX + step);
        else if (e.key === 'ArrowUp') nextY = Math.max(0, focalY - step);
        else if (e.key === 'ArrowDown') nextY = Math.min(100, focalY + step);
        else return;
        e.preventDefault();
        onChangeFocal(nextX, nextY);
        onCommitFocal?.(nextX, nextY);
      }}
      className={`relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#0B1F4A]/15 bg-[#0B1F4A] select-none touch-none ${
        fitMode === 'cover'
          ? 'cursor-crosshair focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]'
          : ''
      }`}
    >
      {fitMode === 'contain' ? (
        <>
          <img
            src={src}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl brightness-[0.42] pointer-events-none"
          />
          <img
            src={src}
            alt={alt}
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                onNaturalDimensions?.(img.naturalWidth, img.naturalHeight);
              }
            }}
            className="relative z-[1] w-full h-full object-contain pointer-events-none"
          />
        </>
      ) : (
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              onNaturalDimensions?.(img.naturalWidth, img.naturalHeight);
            }
          }}
          style={{ objectPosition: `${focalX}% ${focalY}%` }}
          className="w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Draggable crosshair indicator (Fill / crop mode only) */}
      {fitMode === 'cover' && (
        <div
          aria-hidden="true"
          style={{ left: `${focalX}%`, top: `${focalY}%` }}
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
        >
          <span className="flex items-center justify-center w-7 h-7 rounded-full border-2 border-white bg-[#C9A227]/75 shadow-[0_0_0_2px_rgba(11,31,74,0.65),0_2px_8px_rgba(0,0,0,0.45)]">
            <Crosshair className="w-3.5 h-3.5 text-[#0B1F4A]" strokeWidth={2.5} />
          </span>
        </div>
      )}

      {showArrows && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </span>
        </>
      )}

      {(title || caption) && (
        <div
          className={
            faceInBottom30
              ? 'pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pt-6 pb-2.5 text-left'
              : `pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-center ${
                  compactCaption ? 'px-4 pt-7 pb-2.5' : 'px-10 pt-12 pb-5'
                }`
          }
        >
          {title && (
            <p
              className={`${
                compactCaption
                  ? faceInBottom30
                    ? 'text-xs'
                    : 'text-sm'
                  : faceInBottom30
                    ? 'text-lg sm:text-xl'
                    : 'text-2xl sm:text-3xl'
              } font-bold leading-tight text-white truncate drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${
                previewLang === 'as' ? 'font-assamese' : 'font-display'
              }`}
            >
              {title}
            </p>
          )}
          {caption && (
            <p
              className={`${
                compactCaption ? 'text-[10.5px]' : 'text-xs mt-1'
              } text-white/90 truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]`}
            >
              {caption}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function HeroSliderManager({
  slides,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
  onFeedback,
}: {
  slides: HeroSlide[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'heroSlides', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<HeroSlide | null>(null);
  const [previewLang, setPreviewLang] = useState<'en' | 'as'>('en');
  const [saving, setSaving] = useState(false);
  const [detectingId, setDetectingId] = useState<string | null>(null);
  const [localFocals, setLocalFocals] = useState<Record<string, { x: number; y: number }>>({});
  const [localDims, setLocalDims] = useState<Record<string, { w: number; h: number }>>({});

  const handleMultiUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const added: HeroSlide[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        const [url, detection] = await Promise.all([
          cmsService.uploadFile(f, { maxWidth: 1600, maxBytes: 300 * 1024 }),
          detectFacesAndFocalPoint(f),
        ]);
        added.push({
          id: `slide-${Date.now()}-${i}`,
          image: url,
          imageUrl: url,
          title: '',
          titleEn: '',
          titleAs: '',
          caption: '',
          captionEn: '',
          captionAs: '',
          order: slides.length + i,
          active: true,
          focalX: detection.focalX,
          focalY: detection.focalY,
          fitMode: 'cover',
          faceBounds: detection.faceBounds,
          imageWidth: detection.imageWidth || undefined,
          imageHeight: detection.imageHeight || undefined,
          status: 'published',
          scheduledAt: null,
        });
      }
      await onSaveSection(
        'heroSlides',
        [...slides, ...added],
        'UPLOAD_HERO_SLIDES',
        `Uploaded ${added.length} hero photo(s)`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Slide upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const patchSlideAndSave = async (
    slideId: string,
    patch: Partial<HeroSlide>,
    actionLabel: string
  ) => {
    const target = slides.find((s) => s.id === slideId);
    if (!target) return;
    const next = slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s));
    await onSaveSection(
      'heroSlides',
      next,
      actionLabel,
      target.title || target.titleEn || target.id
    );
  };

  const resetSlideToAuto = async (slide: HeroSlide, isEditForm = false) => {
    const src = slide.imageUrl || slide.image;
    if (!src) return;
    setDetectingId(slide.id);
    try {
      const det = await detectFacesAndFocalPoint(src);
      const patch: Partial<HeroSlide> = {
        focalX: det.focalX,
        focalY: det.focalY,
        faceBounds: det.faceBounds,
        imageWidth: det.imageWidth || slide.imageWidth,
        imageHeight: det.imageHeight || slide.imageHeight,
      };
      if (isEditForm) {
        setEditing((curr) => (curr && curr.id === slide.id ? { ...curr, ...patch } : curr));
      } else {
        setLocalFocals((prev) => {
          const copy = { ...prev };
          delete copy[slide.id];
          return copy;
        });
        await patchSlideAndSave(slide.id, patch, 'AUTO_FOCUS_HERO_SLIDE');
      }
      onFeedback(
        det.faceBounds && det.faceBounds.count > 0
          ? `Auto-focus framed ${det.faceBounds.count} detected face(s).`
          : 'No faces detected — reset to top-biased default (50%, 18%).'
      );
    } finally {
      setDetectingId(null);
    }
  };

  const moveOrder = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const reindexed = copy.map((s, i) => ({ ...s, order: i }));
    await onSaveSection('heroSlides', reindexed, 'REORDER_HERO_SLIDES', 'Hero Slider');
  };

  const toggleActive = async (slide: HeroSlide) => {
    const nextActive = !slide.active;
    const next = slides.map((s) => (s.id === slide.id ? { ...s, active: nextActive } : s));
    await onSaveSection(
      'heroSlides',
      next,
      nextActive ? 'ENABLE_HERO_SLIDE' : 'DISABLE_HERO_SLIDE',
      slide.title || slide.titleEn || slide.id
    );
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const next = slides.map((s) => (s.id === editing.id ? editing : s));
      await onSaveSection(
        'heroSlides',
        next,
        'EDIT_HERO_SLIDE',
        editing.title || editing.titleEn || editing.id
      );
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const previewTitle = editing
    ? previewLang === 'as'
      ? (editing.titleAs || editing.title || editing.titleEn || '').trim()
      : (editing.title || editing.titleEn || '').trim()
    : '';
  const previewCaption = editing
    ? previewLang === 'as'
      ? (editing.captionAs || editing.captionEn || editing.caption || '').trim()
      : (editing.captionEn || editing.caption || '').trim()
    : '';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#C9A227]" />
              <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                Hero Slider Manager ({slides.length})
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload campus photos (compressed automatically to WebP under 300 KB), edit Title &amp; Caption in English and অসমীয়া, reorder, or toggle On/Off.
            </p>
          </div>
          <label className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
            <Upload className="w-4 h-4 text-[#C9A227]" />
            {uploading ? 'Compressing & Uploading...' : 'Multi-Upload Slides'}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                handleMultiUpload(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleMultiUpload(e.dataTransfer.files);
          }}
          className="block rounded-xl border-2 border-dashed border-slate-300 hover:border-[#C9A227] p-6 text-center cursor-pointer bg-[#F4F7FB]/60"
        >
          <p className="text-xs font-semibold text-[#0B1F4A]">
            Drag and drop campus photos here, or click to select multiple JPG/PNG/WebP images
          </p>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              handleMultiUpload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {editing && (
        <form onSubmit={saveEdit} className="rounded-2xl bg-white border border-[#C9A227]/50 p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              Edit Slide Title, Caption &amp; Live Preview
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Title (English) — Large bold line 1
              </label>
              <input
                type="text"
                value={editing.title || editing.titleEn || ''}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value, titleEn: e.target.value })
                }
                placeholder="Optional headline over photo"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Title (অসমীয়া) — ডাঙৰ শিৰোনাম
              </label>
              <input
                type="text"
                value={editing.titleAs || ''}
                onChange={(e) => setEditing({ ...editing, titleAs: e.target.value })}
                placeholder="ঐচ্ছিক শিৰোনাম"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Caption / Subtitle (English) — Short line 2
              </label>
              <input
                type="text"
                value={editing.captionEn || editing.caption || ''}
                onChange={(e) =>
                  setEditing({ ...editing, captionEn: e.target.value, caption: e.target.value })
                }
                placeholder="Optional short one-line subtitle"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Caption / Subtitle (অসমীয়া) — চমু বিৱৰণ
              </label>
              <input
                type="text"
                value={editing.captionAs || ''}
                onChange={(e) => setEditing({ ...editing, captionAs: e.target.value })}
                placeholder="ঐচ্ছিক চমু বিৱৰণ"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
          </div>

          <PublishMetaFields
            status={editing.status || 'published'}
            visible={editing.active}
            scheduledAt={editing.scheduledAt}
            onChange={(patch) =>
              setEditing({
                ...editing,
                status: patch.status,
                active: patch.visible,
                scheduledAt: patch.scheduledAt,
              })
            }
          />

          {/* Live Slide Preview with Draggable Crosshair & Fit Mode */}
          {(() => {
            const editFocalX =
              typeof editing.focalX === 'number' ? editing.focalX : DEFAULT_FOCAL_X;
            const editFocalY =
              typeof editing.focalY === 'number' ? editing.focalY : DEFAULT_FOCAL_Y;
            const editFitMode: HeroSlideFitMode =
              editing.fitMode === 'contain' ? 'contain' : 'cover';
            const dims = localDims[editing.id];
            const framing = computeHeroSlideFraming({
              naturalWidth: editing.imageWidth || dims?.w,
              naturalHeight: editing.imageHeight || dims?.h,
              containerAspect: DEFAULT_SLIDER_ASPECT,
              focalX: editFocalX,
              focalY: editFocalY,
              fitMode: editFitMode,
              faceBounds: editing.faceBounds || null,
              autoShift: false,
            });
            return (
              <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Live Slider Preview &amp; Focus Point
                    </span>
                    <p className="text-[11px] text-slate-500">
                      {editFitMode === 'cover'
                        ? `Drag the crosshair to move the crop focus (${Math.round(editFocalX)}%, ${Math.round(editFocalY)}%).`
                        : 'Fit mode shows the full photo over a blurred background.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, fitMode: 'cover' })}
                        className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 ${
                          editFitMode === 'cover'
                            ? 'bg-[#0B1F4A] text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        <Maximize2 className="w-3 h-3" />
                        Fill (crop)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, fitMode: 'contain' })}
                        className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 ${
                          editFitMode === 'contain'
                            ? 'bg-[#0B1F4A] text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        <Minimize2 className="w-3 h-3" />
                        Fit (full photo)
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={detectingId === editing.id}
                      onClick={() => resetSlideToAuto(editing, true)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#0B1F4A] inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {detectingId === editing.id ? 'Detecting...' : 'Reset to auto'}
                    </button>
                    <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setPreviewLang('en')}
                        className={`px-2 py-1 rounded-md ${
                          previewLang === 'en' ? 'bg-[#0B1F4A] text-white' : 'text-slate-600'
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewLang('as')}
                        className={`px-2 py-1 rounded-md font-assamese ${
                          previewLang === 'as' ? 'bg-[#0B1F4A] text-white' : 'text-slate-600'
                        }`}
                      >
                        অসমীয়া
                      </button>
                    </div>
                  </div>
                </div>

                <FocalPointSliderPreview
                  src={editing.imageUrl || editing.image}
                  alt={previewTitle || previewCaption || 'Slide preview'}
                  focalX={editFocalX}
                  focalY={editFocalY}
                  fitMode={editFitMode}
                  title={previewTitle}
                  caption={previewCaption}
                  previewLang={previewLang}
                  faceInBottom30={framing.faceInBottom30}
                  showArrows={slides.length > 1}
                  onChangeFocal={(x, y) =>
                    setEditing((curr) => (curr ? { ...curr, focalX: x, focalY: y } : curr))
                  }
                  onNaturalDimensions={(w, h) =>
                    setLocalDims((prev) =>
                      prev[editing.id]?.w === w && prev[editing.id]?.h === h
                        ? prev
                        : { ...prev, [editing.id]: { w, h } }
                    )
                  }
                />

                {editFitMode === 'cover' && framing.rawFaceCut && (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-medium text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>A face may be cut. Switch to Fit mode or move the focus point.</span>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#C9A227]" />
              {saving ? 'Saving...' : 'Save Slide'}
            </button>
          </div>
        </form>
      )}

      {slides.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center space-y-2">
          <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-[#0B1F4A]">No hero slider photos uploaded yet</p>
          <p className="text-xs text-slate-500">
            Upload your school&apos;s campus photos above. Until then, the homepage displays the plain navy empty state.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {slides.map((s, idx) => {
            const live = localFocals[s.id];
            const fx =
              live?.x ?? (typeof s.focalX === 'number' ? s.focalX : DEFAULT_FOCAL_X);
            const fy =
              live?.y ?? (typeof s.focalY === 'number' ? s.focalY : DEFAULT_FOCAL_Y);
            const fitMode: HeroSlideFitMode = s.fitMode === 'contain' ? 'contain' : 'cover';
            const dims = localDims[s.id];
            const framing = computeHeroSlideFraming({
              naturalWidth: s.imageWidth || dims?.w,
              naturalHeight: s.imageHeight || dims?.h,
              containerAspect: DEFAULT_SLIDER_ASPECT,
              focalX: fx,
              focalY: fy,
              fitMode,
              faceBounds: s.faceBounds || null,
              autoShift: false,
            });
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden shadow-xs flex flex-col"
              >
                <div className="p-2.5 pb-0 relative">
                  <FocalPointSliderPreview
                    src={s.imageUrl || s.image}
                    alt={s.title || s.titleEn || s.captionEn || 'Hero slide'}
                    focalX={fx}
                    focalY={fy}
                    fitMode={fitMode}
                    title={s.title || s.titleEn}
                    caption={s.captionEn || s.caption}
                    faceInBottom30={framing.faceInBottom30}
                    compactCaption
                    onChangeFocal={(x, y) =>
                      setLocalFocals((prev) => ({ ...prev, [s.id]: { x, y } }))
                    }
                    onCommitFocal={(x, y) => {
                      void patchSlideAndSave(
                        s.id,
                        { focalX: x, focalY: y },
                        'UPDATE_HERO_SLIDE_FOCUS'
                      ).then(() => {
                        setLocalFocals((prev) => {
                          const copy = { ...prev };
                          delete copy[s.id];
                          return copy;
                        });
                      });
                    }}
                    onNaturalDimensions={(w, h) =>
                      setLocalDims((prev) =>
                        prev[s.id]?.w === w && prev[s.id]?.h === h
                          ? prev
                          : { ...prev, [s.id]: { w, h } }
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() => toggleActive(s)}
                    className={`absolute top-5 left-5 z-30 text-[11px] font-bold px-2.5 py-0.5 rounded-full transition-colors shadow-xs ${
                      s.active
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-700 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {s.active ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Per-slide framing controls & warning */}
                <div className="px-3.5 pt-2.5 pb-2 space-y-2 border-b border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          fitMode !== 'cover' &&
                          patchSlideAndSave(s.id, { fitMode: 'cover' }, 'UPDATE_HERO_SLIDE_FIT')
                        }
                        className={`px-2 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                          fitMode === 'cover'
                            ? 'bg-[#0B1F4A] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1F4A]'
                        }`}
                      >
                        <Maximize2 className="w-3 h-3" />
                        Fill (crop)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          fitMode !== 'contain' &&
                          patchSlideAndSave(s.id, { fitMode: 'contain' }, 'UPDATE_HERO_SLIDE_FIT')
                        }
                        className={`px-2 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                          fitMode === 'contain'
                            ? 'bg-[#0B1F4A] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1F4A]'
                        }`}
                      >
                        <Minimize2 className="w-3 h-3" />
                        Fit (full)
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {fitMode === 'cover' && (
                        <span className="text-[10.5px] font-mono text-slate-500">
                          {Math.round(fx)}%, {Math.round(fy)}%
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={detectingId === s.id}
                        onClick={() => resetSlideToAuto(s, false)}
                        className="px-2 py-1 rounded-lg border border-slate-200 hover:border-[#C9A227] text-[11px] font-semibold text-[#0B1F4A] inline-flex items-center gap-1 disabled:opacity-50"
                        title="Re-detect faces and reset focus point"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {detectingId === s.id ? 'Detecting...' : 'Reset to auto'}
                      </button>
                    </div>
                  </div>

                  {fitMode === 'cover' && framing.rawFaceCut && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>A face may be cut. Switch to Fit mode or move the focus point.</span>
                    </div>
                  )}
                </div>

                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F4A] truncate">
                      {s.title || s.titleEn || s.captionEn || `Slide #${idx + 1}`}
                    </p>
                    <p className="text-[10.5px] text-slate-500">
                      {s.faceBounds && s.faceBounds.count > 0
                        ? `${s.faceBounds.count} face${s.faceBounds.count > 1 ? 's' : ''} detected • Drag crosshair to adjust`
                        : 'Top-biased crop • Drag crosshair to adjust'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveOrder(idx, -1)}
                      className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                      title="Move earlier"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => moveOrder(idx, 1)}
                      className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                      title="Move later"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(s)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Move Slide to Trash',
                          message: 'Move this hero slide photo to 30-day Trash?',
                          confirmLabel: 'Move to Trash',
                          destructive: true,
                          onConfirm: () =>
                            onMoveToTrash(
                              'heroSlides',
                              s.id,
                              s.title || s.titleEn || s.captionEn || `Slide #${idx + 1}`
                            ),
                        })
                      }
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      title="Move to Trash"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function NewsEventsManager({
  events,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
  onFeedback,
}: {
  events: NewsEventItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'newsEvents', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [editing, setEditing] = useState<NewsEventItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setEditing({
      id: `ev-${Date.now()}`,
      titleEn: '',
      titleAs: '',
      descriptionEn: '',
      descriptionAs: '',
      date: new Date().toISOString().slice(0, 10),
      imageUrl: null,
      galleryPhotos: [],
      status: 'published',
      visible: true,
      scheduledAt: null,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const exists = events.some((ev) => ev.id === editing.id);
      const next = exists
        ? events.map((ev) => (ev.id === editing.id ? editing : ev))
        : [editing, ...events];
      await onSaveSection('newsEvents', next, exists ? 'EDIT_EVENT' : 'ADD_EVENT', editing.titleEn);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              News &amp; Events ({events.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a cover photo, bilingual write-up, and optional extra gallery photos for each school event.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#C9A227]" /> Add News / Event
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="rounded-2xl bg-white border border-[#C9A227]/50 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Date *</label>
              <input
                type="date"
                required
                value={editing.date}
                onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cover Photo</label>
              <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : editing.imageUrl ? 'Replace Cover' : 'Upload Cover'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploading(true);
                    try {
                      const url = await cmsService.uploadFile(f, { maxWidth: 1400 });
                      setEditing((p) => (p ? { ...p, imageUrl: url } : p));
                    } catch (err) {
                      onFeedback(err instanceof Error ? err.message : 'Upload failed.', true);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Extra Gallery Photos ({(editing.galleryPhotos || []).length})
              </label>
              <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Add Extra Photos
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    setUploading(true);
                    try {
                      const urls: string[] = [];
                      for (let i = 0; i < files.length; i += 1) {
                        urls.push(await cmsService.uploadFile(files[i], { maxWidth: 1200 }));
                      }
                      setEditing((p) =>
                        p ? { ...p, galleryPhotos: [...(p.galleryPhotos || []), ...urls] } : p
                      );
                    } catch (err) {
                      onFeedback(err instanceof Error ? err.message : 'Upload failed.', true);
                    } finally {
                      setUploading(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={editing.titleEn}
                onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (অসমীয়া)</label>
              <input
                type="text"
                value={editing.titleAs}
                onChange={(e) => setEditing({ ...editing, titleAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (English)</label>
              <textarea
                rows={3}
                value={editing.descriptionEn}
                onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (অসমীয়া)</label>
              <textarea
                rows={3}
                value={editing.descriptionAs}
                onChange={(e) => setEditing({ ...editing, descriptionAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
          </div>

          <PublishMetaFields
            status={editing.status || 'published'}
            visible={editing.visible !== false}
            scheduledAt={editing.scheduledAt}
            onChange={(patch) => setEditing({ ...editing, ...patch })}
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#C9A227]" />
              {saving ? 'Saving...' : 'Save Event'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
        {events.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No events added yet.</div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {ev.imageUrl && (
                  <img src={ev.imageUrl} alt={ev.titleEn} className="w-12 h-12 rounded-lg object-cover" />
                )}
                <div>
                  <p className="font-semibold text-sm text-[#0B1F4A]">{ev.titleEn}</p>
                  <p className="text-xs text-slate-500">{ev.date}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing(ev)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: 'Move Event to Trash',
                      message: `Move "${ev.titleEn}" to 30-day Trash?`,
                      confirmLabel: 'Move to Trash',
                      destructive: true,
                      onConfirm: () => onMoveToTrash('newsEvents', ev.id, ev.titleEn),
                    })
                  }
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function GalleryAndVideosManager({
  gallery,
  videos,
  glimpses,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
  onFeedback,
}: {
  gallery: GalleryItem[];
  videos: VideoCardItem[];
  glimpses: VideoCardItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'gallery' | 'videoGallery' | 'glimpses', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [tab, setTab] = useState<'photos' | 'videos' | 'glimpses'>('photos');
  const [category, setCategory] = useState<'Academic' | 'Cultural' | 'Sports' | 'Celebrations'>('Academic');
  const [titleEn, setTitleEn] = useState('');
  const [titleAs, setTitleAs] = useState('');
  const [uploading, setUploading] = useState(false);

  // Video state
  const [ytUrl, setYtUrl] = useState('');
  const [vidTitleEn, setVidTitleEn] = useState('');
  const [vidTitleAs, setVidTitleAs] = useState('');
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const added: GalleryItem[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const url = await cmsService.uploadFile(files[i], { maxWidth: 1400 });
        added.push({
          id: `gal-${Date.now()}-${i}`,
          titleEn: titleEn.trim() || `${category} Photo`,
          titleAs: titleAs.trim(),
          category,
          imageUrl: url,
          uploadedAt: new Date().toISOString().slice(0, 10),
          status: 'published',
          visible: true,
        });
      }
      await onSaveSection('gallery', [...added, ...gallery], 'UPLOAD_GALLERY', `${category} (${added.length})`);
      setTitleEn('');
      setTitleAs('');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Photo upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSection = tab === 'glimpses' ? 'glimpses' : 'videoGallery';
    const currentList = tab === 'glimpses' ? glimpses : videos;
    const item: VideoCardItem = {
      id: `vid-${Date.now()}`,
      titleEn: vidTitleEn.trim(),
      titleAs: vidTitleAs.trim(),
      youtubeUrl: ytUrl.trim(),
      thumbnailUrl: thumbUrl,
      status: 'published',
      visible: true,
    };
    await onSaveSection(targetSection, [item, ...currentList], 'ADD_VIDEO', item.titleEn);
    setYtUrl('');
    setVidTitleEn('');
    setVidTitleAs('');
    setThumbUrl(null);
  };

  const activeVideos = tab === 'glimpses' ? glimpses : videos;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {tab === 'photos' ? <ImageIcon className="w-5 h-5 text-[#C9A227]" /> : <Video className="w-5 h-5 text-[#C9A227]" />}
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            Photo Gallery, Glimpses &amp; Videos
          </h2>
        </div>
        <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 border border-slate-200">
          {(
            [
              { id: 'photos', label: `Photo Gallery (${gallery.length})` },
              { id: 'videos', label: `Video Gallery (${videos.length})` },
              { id: 'glimpses', label: `Glimpses (${glimpses.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.id ? 'bg-[#0B1F4A] text-white' : 'text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'photos' ? (
        <>
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Academic">Academic</option>
                <option value="Cultural">Cultural</option>
                <option value="Sports">Sports</option>
                <option value="Celebrations">Celebrations</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (English)</label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Optional caption"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (অসমীয়া)</label>
              <input
                type="text"
                value={titleAs}
                onChange={(e) => setTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <label className="px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5">
              <Upload className="w-4 h-4 text-[#C9A227]" />
              {uploading ? 'Uploading...' : 'Upload Photos'}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  handlePhotoUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {gallery.map((g) => (
              <div key={g.id} className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                <div className="aspect-[4/3] bg-slate-100">
                  <img src={g.imageUrl} alt={g.titleEn} className="w-full h-full object-cover" />
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F4A] truncate">{g.titleEn}</p>
                    <p className="text-[10px] text-slate-500">{g.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Move Photo to Trash',
                        message: `Move "${g.titleEn}" to 30-day Trash?`,
                        confirmLabel: 'Move to Trash',
                        destructive: true,
                        onConfirm: () => onMoveToTrash('gallery', g.id, g.titleEn),
                      })
                    }
                    className="p-1 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <form onSubmit={handleAddVideo} className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">YouTube URL *</label>
              <input
                type="url"
                required
                value={ytUrl}
                onChange={(e) => setYtUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={vidTitleEn}
                onChange={(e) => setVidTitleEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Custom Thumbnail (opt.)</label>
              <label className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {thumbUrl ? 'Thumbnail Uploaded' : 'Upload Thumbnail'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      setThumbUrl(await cmsService.uploadFile(f, { maxWidth: 900 }));
                    } catch (err) {
                      onFeedback(err instanceof Error ? err.message : 'Upload failed.', true);
                    }
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-[#C9A227]" /> Add Video
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
            {activeVideos.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">No videos added here yet.</div>
            ) : (
              activeVideos.map((v) => (
                <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#0B1F4A]">{v.titleEn}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">{v.youtubeUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Move Video to Trash',
                        message: `Move "${v.titleEn}" to 30-day Trash?`,
                        confirmLabel: 'Move to Trash',
                        destructive: true,
                        onConfirm: () =>
                          onMoveToTrash(
                            tab === 'glimpses' ? 'glimpses' : 'videoGallery',
                            v.id,
                            v.titleEn
                          ),
                      })
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function DownloadsAndImportantLinksManager({
  mode,
  downloads,
  importantLinks,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
  onFeedback,
}: {
  mode: 'downloads' | 'importantLinks';
  downloads: DownloadDocItem[];
  importantLinks: ImportantLinkItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'downloads' | 'importantLinks', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [titleEn, setTitleEn] = useState('');
  const [titleAs, setTitleAs] = useState('');
  const [category, setCategory] = useState('Prospectus');
  const [session, setSession] = useState('2026-27');
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Important link state
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  if (mode === 'downloads') {
    const handleAddDownload = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!fileUrl) {
        onFeedback('Please upload a PDF document first.', true);
        return;
      }
      const nextItem: DownloadDocItem = {
        id: `dl-${Date.now()}`,
        titleEn: titleEn.trim(),
        titleAs: titleAs.trim(),
        category,
        session: session.trim() || '2026-27',
        fileUrl,
        visible: true,
        status: 'published',
      };
      await onSaveSection('downloads', [nextItem, ...downloads], 'ADD_DOWNLOAD', nextItem.titleEn);
      setTitleEn('');
      setTitleAs('');
      setFileUrl(null);
    };

    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Downloads &amp; Official PDFs ({downloads.length})
            </h2>
          </div>

          <form onSubmit={handleAddDownload} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Document Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Prospectus">Prospectus</option>
                <option value="Academic Calendar">Academic Calendar</option>
                <option value="Syllabus">Syllabus</option>
                <option value="Fee Structure">Fee Structure</option>
                <option value="Holiday List">Holiday List</option>
                <option value="Exam Routine">Exam Routine</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Academic Calendar 2026-27"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (অসমীয়া)</label>
              <input
                type="text"
                value={titleAs}
                onChange={(e) => setTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Session</label>
              <input
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PDF File (max 5 MB) *</label>
              <label className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : fileUrl ? 'PDF Ready' : 'Select PDF'}
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploading(true);
                    try {
                      setFileUrl(await cmsService.uploadFile(f));
                    } catch (err) {
                      onFeedback(err instanceof Error ? err.message : 'PDF upload failed.', true);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-[#C9A227]" /> Publish Document
            </button>
          </form>
        </div>

        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
          {downloads.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No PDFs uploaded yet.</div>
          ) : (
            downloads.map((d) => (
              <div key={d.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-[#0B1F4A]">{d.titleEn}</p>
                  <p className="text-xs text-slate-500">
                    {d.category || 'Document'} {d.session ? `• Session ${d.session}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {d.fileUrl && (
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open PDF
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Move Document to Trash',
                        message: `Move "${d.titleEn}" to 30-day Trash?`,
                        confirmLabel: 'Move to Trash',
                        destructive: true,
                        onConfirm: () => onMoveToTrash('downloads', d.id, d.titleEn),
                      })
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const handleAddImportantLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const item: ImportantLinkItem = {
      id: `imp-${Date.now()}`,
      title: linkTitle.trim(),
      url: linkUrl.trim(),
      logoUrl,
      order: importantLinks.length,
      visible: true,
      status: 'published',
    };
    await onSaveSection('importantLinks', [...importantLinks, item], 'ADD_IMPORTANT_LINK', item.title);
    setLinkTitle('');
    setLinkUrl('');
    setLogoUrl(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#C9A227]" />
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            Important Links &amp; Partner Logos ({importantLinks.length})
          </h2>
        </div>

        <form onSubmit={handleAddImportantLink} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Partner / Board Name *</label>
            <input
              type="text"
              required
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="e.g. AHSEC / ASSEB"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Website URL *</label>
            <input
              type="url"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Logo Image (opt.)</label>
            <label className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              {logoUrl ? 'Logo Ready' : 'Upload Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    setLogoUrl(await cmsService.uploadFile(f, { maxWidth: 600 }));
                  } catch (err) {
                    onFeedback(err instanceof Error ? err.message : 'Logo upload failed.', true);
                  }
                }}
              />
            </label>
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#C9A227]" /> Add Partner Link
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {importantLinks.map((l) => (
          <div key={l.id} className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {l.logoUrl && (
                <img src={l.logoUrl} alt={l.title} className="w-10 h-10 object-contain rounded border border-slate-100" />
              )}
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#0B1F4A] truncate">{l.title}</p>
                <p className="text-[11px] text-slate-500 truncate">{l.url}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: 'Move Link to Trash',
                  message: `Move "${l.title}" to 30-day Trash?`,
                  confirmLabel: 'Move to Trash',
                  destructive: true,
                  onConfirm: () => onMoveToTrash('importantLinks', l.id, l.title),
                })
              }
              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
