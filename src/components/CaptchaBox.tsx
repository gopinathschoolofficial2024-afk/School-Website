import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';

interface CaptchaBoxProps {
  verified: boolean;
  onVerifyChange: (token: string | null) => void;
  lang?: 'en' | 'as';
  error?: string | null;
}

/**
 * Placeholder human verification widget for Phase 2 (mock mode always passes when checked).
 * Replace this component's internals with Cloudflare Turnstile (or equivalent) when connecting the PHP REST API.
 */
export function CaptchaBox({
  verified,
  onVerifyChange,
  lang = 'en',
  error,
}: CaptchaBoxProps) {
  const handleToggle = (checked: boolean) => {
    if (checked) {
      onVerifyChange(`mock-turnstile-token-${Date.now()}`);
    } else {
      onVerifyChange(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        className={`rounded-xl border-2 p-4 flex items-center justify-between gap-4 transition-colors ${
          error
            ? 'border-red-400 bg-red-50/40'
            : verified
              ? 'border-emerald-500/70 bg-emerald-50/50'
              : 'border-slate-300 bg-[#F4F7FB]'
        }`}
      >
        <label className="flex items-center gap-3 cursor-pointer select-none min-h-[28px]">
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => handleToggle(e.target.checked)}
            className="w-5 h-5 rounded border-slate-400 text-[#0B1F4A] focus:ring-2 focus:ring-[#C9A227] focus:ring-offset-1 cursor-pointer"
          />
          <span
            {...(lang === 'as' ? { lang: 'as' as const } : {})}
            className={`text-sm font-semibold text-[#0B1F4A] ${
              lang === 'as' ? 'font-assamese' : ''
            }`}
          >
            {verified
              ? lang === 'as'
                ? 'মানৱ সত্যাপন সম্পূৰ্ণ হৈছে'
                : 'Verification passed'
              : lang === 'as'
                ? 'মই ৰবট নহয় (সত্যাপন কৰক)'
                : 'I am not a robot'}
          </span>
        </label>

        <div className="flex items-center gap-2 shrink-0 text-right">
          {verified ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#0B1F4A]/70" aria-hidden="true" />
          )}
          <div className="leading-tight" {...(lang === 'as' ? { lang: 'as' as const } : {})}>
            <p
              className={`text-[11px] font-bold text-[#0B1F4A] uppercase tracking-wide ${
                lang === 'as' ? 'font-assamese' : ''
              }`}
            >
              {lang === 'as' ? 'নিৰাপত্তা পৰীক্ষা' : 'Security Check'}
            </p>
            <p className={`text-[10px] text-slate-500 ${lang === 'as' ? 'font-assamese' : ''}`}>
              {lang === 'as' ? 'সুৰক্ষিত' : 'Protected'}
            </p>
          </div>
        </div>
      </div>
      {error && (
        <p className="text-sm text-red-700 font-medium" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
