import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type { PortalRole, PortalUserSession } from '../types/school';
import { SchoolCrest } from '../components/SchoolCrest';
import { LanguageSwitch } from '../components/Layout';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';

function getPasswordStrength(pw: string, lang: 'en' | 'as') {
  const checks = {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    digit: /\d/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label =
    lang === 'as'
      ? score <= 2
        ? 'দুৰ্বল'
        : score === 3
          ? 'মোটামুটি'
          : score === 4
            ? 'ভাল'
            : 'শক্তিশালী'
      : score <= 2
        ? 'Weak'
        : score === 3
          ? 'Fair'
          : score === 4
            ? 'Good'
            : 'Strong';
  return { checks, score, label, valid: score === 5 };
}

const PORTAL_TAB_LABELS: Record<string, { en: string; as: string }> = {
  fees: { en: 'Fee Receipt & Dues', as: 'মাচুল ৰচিদ আৰু বাকী তথ্য' },
  academics: { en: 'Results / Marks', as: 'পৰীক্ষাৰ ফলাফল / নম্বৰ' },
  attendance: { en: 'Attendance', as: 'উপস্থিতি' },
  timetable: { en: 'Timetable, Exam Routine & Admit Card', as: 'সময়সূচী, পৰীক্ষাৰ সূচী আৰু প্ৰৱেশ পত্ৰ' },
  homework: { en: 'Homework & Study Material', as: 'গৃহকৰ্ম আৰু অধ্যয়ন সামগ্ৰী' },
  certificates: { en: 'Certificate Request (TC, Bonafide)', as: 'প্ৰমাণপত্ৰ আবেদন (TC, ব’নাফাইড)' },
};

export function PortalAuthPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const { lang, t, navigate, routeSearch, siteContent, setPortalAuth } = useApp();
  const searchParams = useMemo(() => new URLSearchParams(routeSearch), [routeSearch]);
  const requestedMode = searchParams.get('mode');
  const requestedRole = searchParams.get('role');
  const requestedTab = searchParams.get('tab');

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(() =>
    requestedMode === 'forgot' ? 'forgot' : initialMode
  );

  useEffect(() => {
    setMode(requestedMode === 'forgot' ? 'forgot' : initialMode);
  }, [initialMode, requestedMode]);

  // Login State
  const [loginRole, setLoginRole] = useState<PortalRole>(() =>
    requestedRole === 'guardian' ? 'guardian' : 'student'
  );
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Registration State
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [role, setRole] = useState<PortalRole>(() =>
    requestedRole === 'student' ? 'student' : 'guardian'
  );

  useEffect(() => {
    if (requestedRole === 'student' || requestedRole === 'guardian') {
      setRole(requestedRole);
      setLoginRole(requestedRole);
    }
  }, [requestedRole]);
  const [admissionNo, setAdmissionNo] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [verifiedStudent, setVerifiedStudent] = useState<{
    admissionNo: string;
    name: string;
    className: string;
  } | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpTimer, setOtpTimer] = useState(0);
  const [assignedPortalId, setAssignedPortalId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  // Forgot Password State
  const [fpPortalId, setFpPortalId] = useState('');
  const [fpMobile, setFpMobile] = useState('');
  const [fpToken, setFpToken] = useState('');
  const [fpOtp, setFpOtp] = useState('');
  const [fpOtpVerified, setFpOtpVerified] = useState(false);
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpError, setFpError] = useState<string | null>(null);
  const [fpSuccess, setFpSuccess] = useState(false);
  const [fpLoading, setFpLoading] = useState(false);

  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = window.setInterval(() => setOtpTimer((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [otpTimer]);

  const strength = useMemo(() => getPasswordStrength(regPassword, lang), [regPassword, lang]);
  const fpStrength = useMemo(() => getPasswordStrength(fpNewPassword, lang), [fpNewPassword, lang]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalId: loginId, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || (lang === 'as' ? 'লগইন বিফল হৈছে।' : 'Sign in failed.'));
        return;
      }
      setPortalAuth(data.token, data.user as PortalUserSession);
      navigate(requestedTab ? `/portal?tab=${encodeURIComponent(requestedTab)}` : '/portal');
    } catch {
      setLoginError(t.common.errorRetry);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleVerifyStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegLoading(true);
    try {
      const res = await erpService.verifyStudent({
        role,
        admissionNo,
        dob,
        mobile,
      });
      if (!res.verified || !res.verificationToken) {
        setRegError(res.message);
        return;
      }
      setVerificationToken(res.verificationToken);
      setMaskedMobile(res.maskedMobile || '');
      setVerifiedStudent(res.studentSummary || null);
      setStep(3);
    } catch (err) {
      setRegError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'কোনো মিল থকা তথ্য পোৱা নগ’ল। অনুগ্ৰহ কৰি বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
            : 'No matching record found. Please contact the school office.'
      );
    } finally {
      setRegLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setRegError(null);
    setRegLoading(true);
    try {
      const res = await fetch('/api/portal/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(data.error || (lang === 'as' ? 'OTP পঠিয়াব পৰা নগ’ল।' : 'Unable to send OTP.'));
        return;
      }
      setOtpSent(true);
      setOtpTimer(data.expiresInSeconds || 300);
    } catch {
      setRegError(t.common.errorRetry);
    } finally {
      setRegLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegLoading(true);
    try {
      const res = await fetch('/api/portal/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationToken, otp: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(data.error || (lang === 'as' ? 'অবৈধ OTP।' : 'Invalid OTP.'));
        return;
      }
      setAssignedPortalId(data.assignedPortalIdPreview || 'GBSS-26-XXXX');
      setStep(4);
    } catch {
      setRegError(t.common.errorRetry);
    } finally {
      setRegLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!strength.valid) {
      setRegError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি সকলো চৰ্ত পূৰণ কৰা এটা শক্তিশালী পাছৱৰ্ড বাছনি কৰক।'
          : 'Please choose a stronger password meeting all criteria.'
      );
      return;
    }
    if (regPassword !== regConfirm) {
      setRegError(lang === 'as' ? 'পাছৱৰ্ড দুটা একে হোৱা নাই।' : 'Passwords do not match.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await fetch('/api/portal/complete-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationToken, password: regPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(
          data.error ||
            (lang === 'as' ? 'পঞ্জীয়ন সম্পূৰ্ণ কৰিব পৰা নগ’ল।' : 'Unable to complete registration.')
        );
        return;
      }
      setPortalAuth(data.token, data.user as PortalUserSession);
      navigate(requestedTab ? `/portal?tab=${encodeURIComponent(requestedTab)}` : '/portal');
    } catch {
      setRegError(t.common.errorRetry);
    } finally {
      setRegLoading(false);
    }
  };

  const handleForgotInit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError(null);
    setFpLoading(true);
    try {
      const res = await fetch('/api/portal/forgot-password/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalId: fpPortalId, mobile: fpMobile }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFpError(data.error || (lang === 'as' ? 'একাউণ্ট পোৱা নগ’ল।' : 'Account not found.'));
        return;
      }
      setFpToken(data.verificationToken);
    } catch {
      setFpError(t.common.errorRetry);
    } finally {
      setFpLoading(false);
    }
  };

  const handleForgotVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError(null);
    setFpLoading(true);
    try {
      const res = await fetch('/api/portal/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationToken: fpToken, otp: fpOtp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFpError(data.error || (lang === 'as' ? 'অবৈধ OTP।' : 'OTP invalid.'));
        return;
      }
      setFpOtpVerified(true);
    } catch {
      setFpError(t.common.errorRetry);
    } finally {
      setFpLoading(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError(null);
    if (!fpStrength.valid) {
      setFpError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি পাছৱৰ্ডৰ সকলো চৰ্ত পূৰণ কৰক।'
          : 'Please meet all password strength requirements.'
      );
      return;
    }
    setFpLoading(true);
    try {
      const res = await fetch('/api/portal/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationToken: fpToken, newPassword: fpNewPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFpError(data.error || (lang === 'as' ? 'পাছৱৰ্ড ৰিছেট বিফল হৈছে।' : 'Password reset failed.'));
        return;
      }
      setFpSuccess(true);
    } catch {
      setFpError(t.common.errorRetry);
    } finally {
      setFpLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6F8FB] py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Institutional Context Panel */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0B1F4A] text-white p-7 sm:p-9 space-y-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none" />
          <div className="relative space-y-6">
            <div className="flex items-center justify-between gap-4">
              <SchoolCrest
                logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                schoolName={SCHOOL_LOGO_ALT}
                size="md"
                lightOnDark
              />
              <LanguageSwitch compact variant="navy" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#E6D399]">{t.sessionBadge}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                {t.portal.loginTitle}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'as' ? siteContent?.school.nameAs || t.schoolName : siteContent?.school.nameEn || t.schoolName}
              </p>
            </div>

            <div className="pt-4 border-t border-white/15 space-y-3 text-xs text-slate-200 leading-relaxed">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                <p>{t.portal.childSafetyNote}</p>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                <p>
                  {lang === 'as'
                    ? 'পাছৱৰ্ড এনক্ৰিপ্ট কৰি ৰখা হয় আৰু নিষ্ক্ৰিয় হ’লে ১৫ মিনিটত স্বয়ংক্ৰিয়ভাৱে লগআউট হয়।'
                    : 'Passwords are encrypted on the server and sessions automatically sign out after 15 minutes of inactivity.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#E6D399] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.common.backHome}
            </button>
          </div>
        </div>

        {/* Right Interactive Auth / Registration Card */}
        <div className="lg:col-span-7 card-gradient-static card-theme-navy bg-white p-6 sm:p-9">
          <div className="flex justify-center mb-5">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="auth"
            />
          </div>
          {mode === 'login' && (
            <div className="space-y-6">
              {/* Student | Guardian Toggle */}
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2F8]"
                role="tablist"
                aria-label={lang === 'as' ? 'পৰ্টেল একাউণ্টৰ প্ৰকাৰ' : 'Portal account type'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginRole === 'student'}
                  onClick={() => {
                    setLoginRole('student');
                    setRole('student');
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                    loginRole === 'student'
                      ? 'bg-[#0B1F4A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F4A]'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>{lang === 'as' ? 'ছাত্ৰ' : 'Student'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginRole === 'guardian'}
                  onClick={() => {
                    setLoginRole('guardian');
                    setRole('guardian');
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                    loginRole === 'guardian'
                      ? 'bg-[#0B1F4A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F4A]'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{lang === 'as' ? 'অভিভাৱক' : 'Guardian'}</span>
                </button>
              </div>

              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                  {loginRole === 'student'
                    ? lang === 'as'
                      ? 'ছাত্ৰ পৰ্টেল লগইন'
                      : 'Student Portal Login'
                    : lang === 'as'
                      ? 'অভিভাৱক পৰ্টেল লগইন'
                      : 'Guardian Portal Login'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">{t.portal.loginSubtitle}</p>
              </div>

              {requestedTab && PORTAL_TAB_LABELS[requestedTab] && (
                <div className="rounded-xl bg-gradient-to-r from-[#EEF2FF] to-[#FEF9E7] border border-[#C9A227]/45 px-4 py-3 text-xs font-medium text-[#0B1F4A]">
                  {lang === 'as'
                    ? `প্ৰথমে লগইন কৰক: ${PORTAL_TAB_LABELS[requestedTab].as} চাবলৈ আপোনাৰ পৰ্টেল আইডি আৰু পাছৱৰ্ড ব্যৱহাৰ কৰক।`
                    : `Please sign in first to open: ${PORTAL_TAB_LABELS[requestedTab].en}. You will be taken directly there after signing in.`}
                </div>
              )}

              {loginError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.portal.portalId}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="GBSS-26-1001"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular uppercase focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t.portal.password}
                    </label>
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-xs font-semibold text-[#0B1F4A] hover:text-[#9A7A16]"
                    >
                      {t.portal.forgotPassword}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:border-[#0B1F4A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((s) => !s)}
                      aria-label={lang === 'as' ? 'পাছৱৰ্ড চাওক বা লুকুৱাওক' : 'Toggle password visibility'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="btn-pro btn-pro-navy w-full py-3 disabled:opacity-60 text-sm"
                >
                  {loginLoading ? t.common.loading : t.portal.signIn}
                </button>
              </form>

              <div className="pt-5 border-t border-slate-100 space-y-3 text-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-slate-600">
                    {lang === 'as' ? 'ইয়াত নতুন নেকি?' : 'New here?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRole(loginRole);
                      setStep(1);
                      setRegError(null);
                      setMode('register');
                      navigate('/portal/register');
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F4A] hover:text-[#9A7A16]"
                  >
                    <span>
                      {lang === 'as'
                        ? 'পৰ্টেল আইডি সৃষ্টি কৰক (পঞ্জীয়ন)'
                        : 'Create Portal ID (Register)'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <span className="text-slate-600">
                    {lang === 'as'
                      ? 'নামভৰ্তিৰ বাবে আবেদন কৰিছে নেকি?'
                      : 'Applied for admission?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/admission/track')}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#9A7A16] hover:text-[#0B1F4A]"
                  >
                    <span>
                      {lang === 'as' ? 'আবেদনৰ অৱস্থা চাওক' : 'Track Application'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                    {t.portal.registerTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'as' ? `পদক্ষেপ ${step} / ৪ · ` : `Step ${step} of 4 · `}
                    {step === 1
                      ? t.portal.step1
                      : step === 2
                      ? t.portal.step2
                      : step === 3
                      ? t.portal.step3
                      : t.portal.step4}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    navigate('/portal');
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-[#0B1F4A]"
                >
                  {t.hero.ctaLogin}
                </button>
              </div>

              {/* 4-Step Progress Bar */}
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 rounded-full transition-colors ${
                      n <= step ? 'bg-[#C9A227]' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>

              {regError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{regError}</span>
                </div>
              )}

              {/* Step 1: Choose Role */}
              {step === 1 && (
                <div className="space-y-5">
                  <p className="text-sm font-semibold text-slate-800">{t.portal.chooseRole}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setRole('guardian')}
                      className={`text-left rounded-2xl p-5 border transition-all ${
                        role === 'guardian'
                          ? 'border-[#0B1F4A] bg-[#0B1F4A]/[0.03] ring-1 ring-[#0B1F4A]'
                          : 'border-slate-200 hover:border-[#0B1F4A]/40'
                      }`}
                    >
                      <Users className="w-6 h-6 text-[#0B1F4A] mb-3" />
                      <p className="font-display text-base font-semibold text-[#0B1F4A]">
                        {t.portal.roleGuardian}
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {t.portal.roleGuardianDesc}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('student')}
                      className={`text-left rounded-2xl p-5 border transition-all ${
                        role === 'student'
                          ? 'border-[#0B1F4A] bg-[#0B1F4A]/[0.03] ring-1 ring-[#0B1F4A]'
                          : 'border-slate-200 hover:border-[#0B1F4A]/40'
                      }`}
                    >
                      <GraduationCap className="w-6 h-6 text-[#0B1F4A] mb-3" />
                      <p className="font-display text-base font-semibold text-[#0B1F4A]">
                        {t.portal.roleStudent}
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {t.portal.roleStudentDesc}
                      </p>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="btn-pro btn-pro-navy w-full py-3 text-sm group"
                  >
                    <span>
                      {lang === 'as' ? 'ERP সত্যাপনলৈ আগবাঢ়ক' : 'Continue to ERP Verification'}
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              )}

              {/* Step 2: Verify against School ERP */}
              {step === 2 && (
                <form onSubmit={handleVerifyStudent} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.admissionNo} *
                    </label>
                    <input
                      type="text"
                      required
                      value={admissionNo}
                      onChange={(e) => setAdmissionNo(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.dob} *
                    </label>
                    <input
                      type="date"
                      required
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.guardianMobile} *
                    </label>
                    <input
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      placeholder={lang === 'as' ? '১০টা সংখ্যাৰ পঞ্জীয়নভুক্ত ম’বাইল' : '10-digit registered mobile'}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {lang === 'as' ? 'পাছলৈ' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="flex-1 py-3 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] disabled:opacity-60 text-white font-semibold text-sm transition-colors"
                    >
                      {regLoading ? t.common.loading : t.portal.verifyBtn}
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: OTP Verification */}
              {step === 3 && (
                <div className="space-y-5">
                  {verifiedStudent && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        {lang === 'as' ? 'ERP তথ্য মিলিছে' : 'ERP Record Matched'}
                      </p>
                      <p className="text-xs">
                        {verifiedStudent.name} · {verifiedStudent.className} ·{' '}
                        {lang === 'as' ? 'নামভৰ্তি নং ' : 'Adm. No. '}
                        <span className="font-mono-tabular">{verifiedStudent.admissionNo}</span>
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl bg-[#F6F8FB] border border-slate-200 p-4">
                    <div className="flex items-center gap-3">
                      <Smartphone className="w-5 h-5 text-[#0B1F4A]" />
                      <div>
                        <p className="text-xs text-slate-500">
                          {lang === 'as' ? 'পঞ্জীয়নভুক্ত অভিভাৱকৰ ম’বাইল' : 'Registered Guardian Mobile'}
                        </p>
                        <p className="font-mono-tabular text-sm font-semibold text-[#0B1F4A]">
                          {maskedMobile}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={regLoading || otpTimer > 240}
                      className="px-4 py-2 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] disabled:opacity-60 text-white text-xs font-semibold"
                    >
                      {otpSent
                        ? otpTimer > 0
                          ? lang === 'as'
                            ? `পুনৰ পঠিয়াওক (${otpTimer}s)`
                            : `Resend (${otpTimer}s)`
                          : lang === 'as'
                            ? 'পুনৰ OTP পঠিয়াওক'
                            : 'Resend OTP'
                        : t.portal.sendOtpBtn}
                    </button>
                  </div>

                  {otpSent && (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {t.portal.enterOtp}
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          pattern="[0-9]{6}"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center tracking-[0.4em] text-lg font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={regLoading}
                        className="w-full py-3 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white font-semibold text-sm"
                      >
                        {regLoading ? t.common.loading : t.portal.verifyOtpBtn}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Step 4: Portal ID + Strong Password */}
              {step === 4 && (
                <form onSubmit={handleCompleteRegistration} className="space-y-5">
                  <div className="rounded-xl bg-[#0B1F4A] text-white p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[#E6D399]">{t.portal.assignedPortalId}</p>
                      <p className="font-mono-tabular text-xl font-semibold tracking-wide mt-0.5">
                        {assignedPortalId}
                      </p>
                    </div>
                    <KeyRound className="w-6 h-6 text-[#C9A227]" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.setPassword} *
                    </label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                    />

                    {/* Password Strength Meter */}
                    <div className="mt-2.5 space-y-2">
                      <div className="grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <div
                            key={i}
                            className={`h-1.5 rounded-full transition-colors ${
                              i <= strength.score
                                ? strength.score <= 2
                                  ? 'bg-red-500'
                                  : strength.score <= 4
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          {lang === 'as'
                            ? 'কমপক্ষে ৮টা আখৰ, ডাঙৰ-সৰু আখৰ, সংখ্যা আৰু বিশেষ চিহ্ন'
                            : 'Min 8 chars, uppercase, lowercase, digit & symbol'}
                        </span>
                        <span className="font-semibold text-[#0B1F4A]">{strength.label}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.confirmPassword} *
                    </label>
                    <input
                      type="password"
                      required
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={regLoading || !strength.valid}
                    className="btn-pro btn-pro-gold w-full py-3 disabled:opacity-50 text-sm"
                  >
                    {regLoading ? t.common.loading : t.portal.completeReg}
                  </button>
                </form>
              )}
            </div>
          )}

          {mode === 'forgot' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                  {t.portal.forgotPassword}
                </h2>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-xs font-semibold text-slate-600 hover:text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'লগইনলৈ উভতি যাওক' : 'Back to Login'}
                  </button>
                </div>

                {fpError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-700">
                    {fpError}
                  </div>
                )}

                {fpSuccess ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
                    <p className="text-sm font-semibold text-emerald-900">
                      {lang === 'as'
                        ? 'পাছৱৰ্ড সফলতাৰে আপডেট কৰা হৈছে।'
                        : 'Password updated successfully.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFpSuccess(false);
                        setFpToken('');
                        setFpOtpVerified(false);
                        setMode('login');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                    >
                      {lang === 'as' ? 'লগইন পৃষ্ঠালৈ যাওক' : 'Return to Sign In'}
                    </button>
                  </div>
              ) : !fpToken ? (
                <form onSubmit={handleForgotInit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.portalId}
                    </label>
                    <input
                      type="text"
                      required
                      value={fpPortalId}
                      onChange={(e) => setFpPortalId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.guardianMobile}
                    </label>
                    <input
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      value={fpMobile}
                      onChange={(e) => setFpMobile(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={fpLoading}
                    className="w-full py-3 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
                  >
                    {fpLoading ? t.common.loading : t.portal.sendOtpBtn}
                  </button>
                </form>
              ) : !fpOtpVerified ? (
                <form onSubmit={handleForgotVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.portal.enterOtp}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={fpOtp}
                      onChange={(e) => setFpOtp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center tracking-[0.3em] font-mono-tabular text-base"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={fpLoading}
                    className="w-full py-3 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
                  >
                    {t.portal.verifyOtpBtn}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleForgotReset} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'as' ? 'নতুন শক্তিশালী পাছৱৰ্ড' : 'New Strong Password'}
                    </label>
                    <input
                      type="password"
                      required
                      value={fpNewPassword}
                      onChange={(e) => setFpNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      {lang === 'as' ? 'শক্তি: ' : 'Strength: '}
                      <strong>{fpStrength.label}</strong>
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={fpLoading || !fpStrength.valid}
                    className="w-full py-3 rounded-xl bg-[#C9A227] text-[#071535] text-sm font-semibold"
                  >
                    {lang === 'as' ? 'পাছৱৰ্ড ৰিছেট কৰক' : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
