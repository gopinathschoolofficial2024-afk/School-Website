import React, { useState } from 'react';
import { FileQuestion, Image as ImageIcon } from 'lucide-react';
import {
  SCHOOL_LOGO,
  SCHOOL_LOGO_ALT,
  SCHOOL_LOGO_HEIGHT,
  SCHOOL_LOGO_WIDTH,
} from '../config/branding';

interface SchoolCrestProps {
  logoUrl?: string | null;
  schoolName?: string;
  size?: 'sm' | 'md' | 'lg' | 'header' | 'auth';
  lightOnDark?: boolean;
  className?: string;
}

export function SchoolCrest({
  logoUrl,
  schoolName,
  size = 'md',
  lightOnDark = false,
  className = '',
}: SchoolCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = (!imgFailed && logoUrl) || SCHOOL_LOGO;

  const imgHeightClass =
    size === 'sm'
      ? 'h-10 w-auto'
      : size === 'lg'
        ? 'h-24 w-auto'
        : size === 'auth'
          ? 'h-24 w-auto'
          : size === 'header'
            ? 'h-[52px] sm:h-[58px] lg:h-[58px] w-auto'
            : 'h-14 w-auto';

  const shadowClass = lightOnDark
    ? 'drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]'
    : 'drop-shadow-[0_2px_6px_rgba(11,31,74,0.16)]';

  return (
    <img
      src={src}
      alt={schoolName || SCHOOL_LOGO_ALT}
      width={SCHOOL_LOGO_WIDTH}
      height={SCHOOL_LOGO_HEIGHT}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${imgHeightClass} object-contain ${shadowClass} select-none ${className}`}
    />
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
  accent?: 'navy' | 'gold' | 'teal' | 'indigo' | 'orange' | 'rose';
}

const EMPTY_ACCENTS: Record<
  NonNullable<EmptyStateProps['accent']>,
  { border: string; iconBg: string }
> = {
  navy: {
    border: 'border-[#1D4ED8]/30 bg-gradient-to-br from-[#F4F7FF] via-white to-[#FDF9EE]',
    iconBg: 'bg-[#0B1F4A]/10 text-[#0B1F4A]',
  },
  gold: {
    border: 'border-[#C9A227]/45 bg-gradient-to-br from-[#FEF9E7] via-white to-[#F4F7FF]',
    iconBg: 'bg-[#C9A227]/15 text-[#9A7A16]',
  },
  teal: {
    border: 'border-[#0F766E]/35 bg-gradient-to-br from-[#F0FDFA] via-white to-[#F4F7FB]',
    iconBg: 'bg-[#0F766E]/10 text-[#0F766E]',
  },
  indigo: {
    border: 'border-[#4338CA]/30 bg-gradient-to-br from-[#EEF2FF] via-white to-[#F4F7FB]',
    iconBg: 'bg-[#4338CA]/10 text-[#3730A3]',
  },
  orange: {
    border: 'border-[#EA580C]/35 bg-gradient-to-br from-[#FFF7ED] via-white to-[#F4F7FB]',
    iconBg: 'bg-[#EA580C]/10 text-[#C2410C]',
  },
  rose: {
    border: 'border-[#E11D48]/30 bg-gradient-to-br from-[#FFF1F2] via-white to-[#F4F7FB]',
    iconBg: 'bg-[#E11D48]/10 text-[#9F1239]',
  },
};

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
  accent = 'navy',
}: EmptyStateProps) {
  const palette = EMPTY_ACCENTS[accent];
  return (
    <div
      className={`rounded-2xl border-[1.5px] border-dashed text-center flex flex-col items-center justify-center ${palette.border} ${
        compact ? 'px-5 py-7' : 'px-6 py-12'
      }`}
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${palette.iconBg}`}>
        {icon || <FileQuestion className="w-5 h-5" />}
      </div>
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && (
        <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ImageSlotProps {
  src?: string | null;
  alt: string;
  emptyLabel: string;
  aspectClass?: string;
  className?: string;
}

export function ImageSlot({
  src,
  alt,
  emptyLabel,
  aspectClass = 'aspect-[4/3]',
  className = '',
}: ImageSlotProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div className={`${aspectClass} rounded-2xl overflow-hidden bg-slate-100 border-[1.5px] border-[#1D4ED8]/25 ${className}`}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${aspectClass} rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-white to-[#FEF9E7] border-[1.5px] border-dashed border-[#C9A227]/45 flex flex-col items-center justify-center p-6 text-center ${className}`}
    >
      <div className="w-11 h-11 rounded-xl bg-white border border-[#C9A227]/35 text-[#0B1F4A]/70 flex items-center justify-center mb-3 shadow-xs">
        <ImageIcon className="w-5 h-5" />
      </div>
      <p className="text-xs font-medium text-slate-500 max-w-[220px] leading-relaxed">{emptyLabel}</p>
    </div>
  );
}
