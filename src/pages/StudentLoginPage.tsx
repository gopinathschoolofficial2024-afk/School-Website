import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getAdmissionConfig,
  getCurrentStudentSession,
  getMockDemoLoginHint,
  studentLogin,
  type AdmissionConfig,
} from '../services/api';

export function StudentLoginPage() {
  const { lang, navigate, routeSearch } = useApp();
  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [admissionNo, setAdmissionNo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reason = new URLSearchParams(
    routeSearch || (typeof window !== 'undefined' ? window.location.search : '')
  ).get('reason');
  const demoHint = getMockDemoLoginHint();

  useEffect(() => {
    if (getCurrentStudentSession()) {
      navigate('/student/dashboard');
      return;
    }
    let active = true;
    getAdmissionConfig()
      .then((cfg) => {
        if (active) setConfig(cfg);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!admissionNo.trim() || !password) {
      setError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি নামভৰ্তি নম্বৰ আৰু পাছৱৰ্ড লিখক।'
          : 'Please enter both Admission No. (or Student ID) and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await studentLogin({
        admissionNo: admissionNo.trim(),
        password,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'নামভৰ্তি নম্বৰ বা পাছৱৰ্ড ভুল।'
            : 'Invalid Admission No. or password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-12 sm:py-16 text-[15px]">
      <div className="max-w-md mx-auto px-4 sm:px-6 space-y-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'as' ? 'মূল পৃষ্ঠালৈ উভতি যাওক' : 'Back to Home'}</span>
        </button>

        <section className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="text-center space-y-2">
            {config?.logoUrl && (
              <img
                src={config.logoUrl}
                alt={config.schoolNameEn}
                className="w-16 h-16 object-contain mx-auto"
              />
            )}
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'ছাত্ৰ লগইন' : 'Student Portal Login'}
            </h1>
            <p className="text-sm text-slate-600">
              {config
                ? lang === 'as'
                  ? config.schoolNameAs
                  : `${config.schoolNameEn}${config.schoolPlaceSuffix}`
                : lang === 'as'
                  ? 'আপোনাৰ নামভৰ্তি নম্বৰ আৰু পাছৱৰ্ডেৰে লগইন কৰক'
                  : 'Sign in with your Admission No. and password'}
            </p>
          </div>

          {reason === 'idle' && (
            <div
              className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm text-amber-900"
              role="status"
            >
              {lang === 'as'
                ? '৩০ মিনিট নিষ্ক্ৰিয় থকাৰ বাবে আপোনাৰ ছাত্ৰ পৰ্টেল স্বয়ংক্ৰিয়ভাৱে লগআউট কৰা হৈছে।'
                : 'You were logged out automatically after 30 minutes of inactivity. Please sign in again.'}
            </div>
          )}

          {error && (
            <div
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="student-login-id"
                className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
              >
                {lang === 'as'
                  ? 'নামভৰ্তি নম্বৰ / ছাত্ৰ আইডি *'
                  : 'Admission No. / Student ID *'}
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="student-login-id"
                  type="text"
                  autoComplete="username"
                  required
                  value={admissionNo}
                  onChange={(e) => setAdmissionNo(e.target.value)}
                  placeholder={lang === 'as' ? 'নামভৰ্তি নম্বৰ লিখক' : 'Enter Admission No.'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="student-login-password"
                className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
              >
                {lang === 'as' ? 'পাছৱৰ্ড *' : 'Password *'}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="student-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'as' ? 'পাছৱৰ্ড লিখক' : 'Enter password'}
                  className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? lang === 'as'
                        ? 'পাছৱৰ্ড লুকুৱাওক'
                        : 'Hide password'
                      : lang === 'as'
                        ? 'পাছৱৰ্ড চাওক'
                        : 'Show password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#0B1F4A] hover:bg-slate-100"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-pro btn-pro-gold w-full py-3 text-base font-bold disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'as'
                    ? 'লগইন হৈ আছে...'
                    : 'Signing in...'
                  : lang === 'as'
                    ? 'লগইন কৰক'
                    : 'Sign In'}
              </span>
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 pt-1">
            {lang === 'as'
              ? 'পাছৱৰ্ড পাহৰিলে নেকি? বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
              : 'Forgot password? Contact school office.'}
          </p>

          {demoHint && (
            <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600 text-center">
              {lang === 'as' ? 'নমুনা পূৰ্বদৰ্শন মোড · নমুনা আইডি: ' : 'Mock preview mode active · Sample ID: '}
              <span className="font-mono-tabular font-semibold text-[#0B1F4A]">
                {demoHint.admissionNo}
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
