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
            ? 'h-[60px] lg:h-[84px] w-auto -ml-1.5 -my-1'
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
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-[#0B1F4A]/15 bg-white/80 text-center flex flex-col items-center justify-center ${
        compact ? 'px-5 py-7' : 'px-6 py-12'
      }`}
    >
      <div className="w-11 h-11 rounded-xl bg-[#0B1F4A]/[0.05] text-[#0B1F4A] flex items-center justify-center mb-3">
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
      <div className={`${aspectClass} rounded-2xl overflow-hidden bg-slate-100 border border-[#0B1F4A]/10 ${className}`}>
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
      className={`${aspectClass} rounded-2xl bg-gradient-to-br from-[#0B1F4A]/[0.03] to-[#C9A227]/[0.08] border border-dashed border-[#0B1F4A]/18 flex flex-col items-center justify-center p-6 text-center ${className}`}
    >
      <div className="w-11 h-11 rounded-xl bg-white border border-[#0B1F4A]/10 text-[#0B1F4A]/65 flex items-center justify-center mb-3 shadow-xs">
        <ImageIcon className="w-5 h-5" />
      </div>
      <p className="text-xs font-medium text-slate-500 max-w-[220px] leading-relaxed">{emptyLabel}</p>
    </div>
  );
}
