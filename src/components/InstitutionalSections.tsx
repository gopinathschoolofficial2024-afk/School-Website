import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Globe,
  Leaf,
  Recycle,
  ShieldCheck,
  Target,
  Trees,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { VisionMissionCard } from '../types/school';
import { EmptyState, ImageSlot } from './SchoolCrest';

const DEFAULT_VM_CARDS: VisionMissionCard[] = [
  { id: 'vm-1', number: '01', icon: 'compass', titleEn: 'Vision Pillar 01', titleAs: 'দৃষ্টিভংগী স্তম্ভ ০১', descriptionEn: '', descriptionAs: '' },
  { id: 'vm-2', number: '02', icon: 'book', titleEn: 'Vision Pillar 02', titleAs: 'দৃষ্টিভংগী স্তম্ভ ০২', descriptionEn: '', descriptionAs: '' },
  { id: 'vm-3', number: '03', icon: 'target', titleEn: 'Vision Pillar 03', titleAs: 'দৃষ্টিভংগী স্তম্ভ ০৩', descriptionEn: '', descriptionAs: '' },
  { id: 'vm-4', number: '04', icon: 'shield', titleEn: 'Mission Pillar 04', titleAs: 'লক্ষ্য স্তম্ভ ০৪', descriptionEn: '', descriptionAs: '' },
  { id: 'vm-5', number: '05', icon: 'leaf', titleEn: 'Mission Pillar 05', titleAs: 'লক্ষ্য স্তম্ভ ০৫', descriptionEn: '', descriptionAs: '' },
  { id: 'vm-6', number: '06', icon: 'globe', titleEn: 'Mission Pillar 06', titleAs: 'লক্ষ্য স্তম্ভ ০৬', descriptionEn: '', descriptionAs: '' },
];

function renderVmIcon(icon: VisionMissionCard['icon']) {
  switch (icon) {
    case 'compass':
      return <Compass className="w-5 h-5" />;
    case 'book':
      return <BookOpen className="w-5 h-5" />;
    case 'target':
      return <Target className="w-5 h-5" />;
    case 'shield':
      return <ShieldCheck className="w-5 h-5" />;
    case 'leaf':
      return <Leaf className="w-5 h-5" />;
    case 'globe':
    default:
      return <Globe className="w-5 h-5" />;
  }
}

export function VisionMissionGrid() {
  const { lang, t, siteContent } = useApp();
  const cards =
    siteContent?.visionMissionCards && siteContent.visionMissionCards.length === 6
      ? siteContent.visionMissionCards
      : DEFAULT_VM_CARDS;

  return (
    <section className="bg-white border-y border-[#0B1F4A]/10 py-16 lg:py-20 bg-school-lattice-light">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[#9A7A16]">
            {t.visionMissionSection.kicker}
          </p>
          <h2
            className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F4A]"
            style={{ textWrap: 'balance' }}
          >
            {t.visionMissionSection.heading}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.visionMissionSection.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card, index) => {
            const title =
              lang === 'as' ? card.titleAs || card.titleEn : card.titleEn;
            const desc =
              lang === 'as'
                ? card.descriptionAs || card.descriptionEn
                : card.descriptionEn;

            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(index * 0.05, 0.25),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-2xl bg-white border border-[#0B1F4A]/10 hover:border-[#C9A227]/60 p-6 space-y-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold text-[#C9A227]">
                      {card.number}.
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-[#0B1F4A] text-[#E6D399] flex items-center justify-center">
                      {renderVmIcon(card.icon)}
                    </div>
                  </div>
                  <div className="h-px w-10 bg-[#C9A227]/60" />
                  <h3 className="font-display text-lg font-semibold text-[#0B1F4A]">
                    {title}
                  </h3>
                  <p
                    className={`text-sm leading-relaxed ${
                      desc ? 'text-slate-600' : 'text-slate-400 italic'
                    }`}
                  >
                    {desc || t.visionMissionSection.emptyCard}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const GALLERY_CATEGORIES = ['All', 'Academic', 'Cultural', 'Sports', 'Celebrations'] as const;
type FilterCategory = (typeof GALLERY_CATEGORIES)[number];

export function EventsGallerySection({
  previewLimit,
  showViewAll = false,
}: {
  previewLimit?: number;
  showViewAll?: boolean;
}) {
  const { lang, t, navigate, siteContent } = useApp();
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const items = siteContent?.gallery || [];

  const filtered = useMemo(() => {
    const list =
      activeCategory === 'All'
        ? items
        : items.filter(
            (i) => i.category.toLowerCase() === activeCategory.toLowerCase()
          );
    return previewLimit ? list.slice(0, previewLimit) : list;
  }, [items, activeCategory, previewLimit]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, filtered.length)
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activeLightboxItem =
    lightboxIndex !== null && filtered[lightboxIndex] ? filtered[lightboxIndex] : null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[#9A7A16]">
            {t.eventsGallerySection.kicker}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F4A]">
            {t.eventsGallerySection.heading}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.eventsGallerySection.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#0B1F4A]/10"
            role="tablist"
            aria-label={lang === 'as' ? 'গেলেৰী শ্ৰেণী ফিল্টাৰ' : 'Gallery category filter'}
          >
            {GALLERY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat}
                onClick={() => {
                  setActiveCategory(cat);
                  setLightboxIndex(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === cat
                    ? 'bg-[#0B1F4A] text-white'
                    : 'text-slate-600 hover:text-[#0B1F4A]'
                }`}
              >
                {t.eventsGallerySection.categories[cat]}
              </button>
            ))}
          </div>

          {showViewAll && (
            <button
              type="button"
              onClick={() => navigate('/gallery')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F4A] hover:text-[#9A7A16] transition-colors whitespace-nowrap shrink-0"
            >
              {t.gallerySection.viewAll}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group text-left rounded-2xl bg-white border border-[#0B1F4A]/10 hover:border-[#C9A227]/60 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={lang === 'as' ? item.titleAs || item.titleEn : item.titleEn}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4 space-y-1">
                <p className="text-xs text-slate-500">
                  {t.eventsGallerySection.categories[item.category as FilterCategory] || item.category}
                  {item.subcategory ? ` · ${item.subcategory}` : ''}
                  {item.uploadedAt ? ` · ${item.uploadedAt}` : ''}
                </p>
                <p className="font-display text-base font-semibold text-[#0B1F4A] truncate">
                  {lang === 'as' ? item.titleAs || item.titleEn : item.titleEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          title={t.noDataYet}
          description={
            activeCategory === 'All'
              ? t.gallerySection.empty
              : t.eventsGallerySection.emptyCategory
          }
          icon={<Calendar className="w-5 h-5" />}
        />
      )}

      {/* Lightbox Viewer */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={t.common.close}
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 text-[#0B1F4A] flex items-center justify-center shadow"
            >
              <X className="w-5 h-5" />
            </button>

            {filtered.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                  }
                  aria-label={lang === 'as' ? 'পূৰ্বৱৰ্তী ছবি' : 'Previous image'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 text-[#0B1F4A] flex items-center justify-center shadow hover:bg-white"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
                  aria-label={lang === 'as' ? 'পৰৱৰ্তী ছবি' : 'Next image'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 text-[#0B1F4A] flex items-center justify-center shadow hover:bg-white"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <img
              src={activeLightboxItem.imageUrl}
              alt={activeLightboxItem.titleEn}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain bg-slate-950"
            />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-display text-lg font-semibold text-[#0B1F4A]">
                  {lang === 'as'
                    ? activeLightboxItem.titleAs || activeLightboxItem.titleEn
                    : activeLightboxItem.titleEn}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.eventsGallerySection.categories[activeLightboxItem.category as FilterCategory] ||
                    activeLightboxItem.category}
                  {activeLightboxItem.subcategory ? ` · ${activeLightboxItem.subcategory}` : ''}
                  {activeLightboxItem.uploadedAt ? ` · ${activeLightboxItem.uploadedAt}` : ''}
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500">
                {lightboxIndex + 1} / {filtered.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function CampusLifeSection() {
  const { lang, t, siteContent } = useApp();
  const campus = siteContent?.campusLife;

  const cards = [
    {
      key: 'tour',
      icon: <Compass className="w-5 h-5" />,
      title:
        lang === 'as'
          ? campus?.tour.titleAs || 'বিদ্যালয় চৌহদ দৰ্শন'
          : campus?.tour.titleEn || 'Campus Tour',
      description:
        lang === 'as'
          ? campus?.tour.descriptionAs || campus?.tour.descriptionEn || ''
          : campus?.tour.descriptionEn || '',
      imageUrl: campus?.tour.imageUrl || null,
      emptyLabel: t.campusLifeSection.tourEmpty,
    },
    {
      key: 'green',
      icon: <Trees className="w-5 h-5" />,
      title:
        lang === 'as'
          ? campus?.greenCampus.titleAs || 'সেউজ বিদ্যালয় চৌহদ'
          : campus?.greenCampus.titleEn || 'Green Campus',
      description:
        lang === 'as'
          ? campus?.greenCampus.descriptionAs || campus?.greenCampus.descriptionEn || ''
          : campus?.greenCampus.descriptionEn || '',
      imageUrl: campus?.greenCampus.imageUrl || null,
      emptyLabel: t.campusLifeSection.greenEmpty,
    },
    {
      key: 'eco',
      icon: <Recycle className="w-5 h-5" />,
      title:
        lang === 'as'
          ? campus?.ecoWaste.titleAs || 'পৰিৱেশ আৰু আৱৰ্জনা ব্যৱস্থাপনা'
          : campus?.ecoWaste.titleEn || 'Eco & Waste Management',
      description:
        lang === 'as'
          ? campus?.ecoWaste.descriptionAs || campus?.ecoWaste.descriptionEn || ''
          : campus?.ecoWaste.descriptionEn || '',
      imageUrl: campus?.ecoWaste.imageUrl || null,
      emptyLabel: t.campusLifeSection.ecoEmpty,
    },
  ];

  return (
    <section id="campus-life" className="scroll-mt-16 bg-white border-y border-[#0B1F4A]/10 py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[#9A7A16]">
            {t.campusLifeSection.kicker}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F4A]">
            {t.campusLifeSection.heading}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.campusLifeSection.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {cards.map((card) => (
            <div
              key={card.key}
              className="rounded-2xl bg-[#F6F8FB] border border-[#0B1F4A]/10 p-5 space-y-4 flex flex-col"
            >
              <ImageSlot
                src={card.imageUrl}
                alt={card.title}
                emptyLabel={card.emptyLabel}
                aspectClass="aspect-[4/3]"
              />
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2.5 text-[#0B1F4A]">
                  <span className="text-[#C9A227]">{card.icon}</span>
                  <h3 className="font-display text-lg font-semibold">{card.title}</h3>
                </div>
                <p
                  className={`text-sm leading-relaxed ${
                    card.description ? 'text-slate-600' : 'text-slate-400 italic'
                  }`}
                >
                  {card.description || t.toBeUpdated}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SpecialCelebrationSection() {
  const { lang, t, navigate, siteContent } = useApp();
  const cel = siteContent?.specialCelebration;

  const kicker =
    lang === 'as'
      ? cel?.kickerAs || t.celebrationSection.kicker
      : cel?.kickerEn || t.celebrationSection.kicker;

  const title =
    lang === 'as' ? cel?.titleAs || cel?.titleEn : cel?.titleEn;
  const description =
    lang === 'as' ? cel?.descriptionAs || cel?.descriptionEn : cel?.descriptionEn;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="rounded-2xl bg-[#071535] text-white border border-[#C9A227]/35 p-6 sm:p-10 lg:p-12 overflow-hidden relative">
        <div className="absolute inset-0 bg-school-lattice opacity-55 pointer-events-none" />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-2.5 text-xs font-semibold tracking-wider text-[#E6D399]">
              <Award className="w-4 h-4 text-[#C9A227]" />
              <span>{kicker}</span>
              {cel?.date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{cel.date}</span>
                </>
              )}
            </div>

            <h2
              className="font-display text-2xl sm:text-3xl font-semibold text-white"
              style={{ textWrap: 'balance' }}
            >
              {title || t.celebrationSection.emptyTitle}
            </h2>

            <div className="h-px w-20 bg-[#C9A227]" />

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-prose">
              {description || t.celebrationSection.emptyDesc}
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => navigate('/notices')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b8921f] text-[#071535] font-semibold text-xs sm:text-sm transition-colors"
              >
                {t.quickLinks.noticesTitle}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ImageSlot
              src={cel?.imageUrl}
              alt={title || t.celebrationSection.heading}
              emptyLabel={t.celebrationSection.emptyPhoto}
              aspectClass="aspect-[4/3]"
              className="bg-[#0B1F4A] border-[#C9A227]/35"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
