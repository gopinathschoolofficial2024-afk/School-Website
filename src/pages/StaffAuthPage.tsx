import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cmsService, type StaffAuthStatus } from '../services/cms';
import { SchoolCrest } from '../components/SchoolCrest';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';

export function StaffAuthPage() {
  const { navigate, siteContent, setStaffAuth, staffUser } = useApp();

  const [status, setStatus] = useState<StaffAuthStatus | null>(null);
  const [mode, setMode] = useState<'login' | 'otp_2fa' | 'forgot' | 'reset_otp' | 'bootstrap'>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Bootstrap state
  const [bootName, setBootName] = useState('');
  const [bootStaffId, setBootStaffId] = useState('PRIN-01');
  const [bootEmail, setBootEmail] = useState('');
  const [bootMobile, setBootMobile] = useState('');
  const [bootPassword, setBootPassword] = useState('');

  // OTP / Reset state
  const [challengeId, setChallengeId] = useState('');
  const [maskedDestination, setMaskedDestination] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    cmsService
      .getAuthStatus()
      .then((res) => {
        setStatus(res);
        if (res.needsBootstrap) {
          setMode('bootstrap');
        }
      })
      .catch(() => {
        setStatus({
          needsBootstrap: false,
          emailOtpConfigured: false,
          smsOtpConfigured: false,
          erpConnected: false,
        });
      });
  }, []);

  useEffect(() => {
    if (staffUser) {
      navigate('/staff-portal');
    }
  }, [staffUser, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await cmsService.login(identifier.trim(), password);
      if (res.requiresOtp && res.challengeId) {
        setChallengeId(res.challengeId);
        setMaskedDestination(res.maskedDestination || 'your registered contact');
        setMode('otp_2fa');
      } else if (res.user) {
        setStaffAuth(res.user, res.csrfToken || null);
        navigate('/staff-portal');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await cmsService.verifyLoginOtp(challengeId, otpInput.trim());
      setStaffAuth(res.user, res.csrfToken);
      navigate('/staff-portal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await cmsService.bootstrapSuperAdmin({
        name: bootName.trim(),
        staffId: bootStaffId.trim(),
        email: bootEmail.trim(),
        mobile: bootMobile.trim(),
        password: bootPassword,
      });
      setStaffAuth(res.user, res.csrfToken);
      navigate('/staff-portal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await cmsService.forgotPassword(identifier.trim());
      setChallengeId(res.challengeId);
      setMaskedDestination(res.maskedDestination);
      setMode('reset_otp');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send OTP. Contact your Super Admin for assistance.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await cmsService.resetPassword(challengeId, otpInput.trim(), newPassword);
      setNotice(res.message);
      setPassword('');
      setOtpInput('');
      setNewPassword('');
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const pwChecks = {
    len: (mode === 'bootstrap' ? bootPassword : newPassword).length >= 8,
    upper: /[A-Z]/.test(mode === 'bootstrap' ? bootPassword : newPassword),
    lower: /[a-z]/.test(mode === 'bootstrap' ? bootPassword : newPassword),
    num: /\d/.test(mode === 'bootstrap' ? bootPassword : newPassword),
    sym: /[^A-Za-z0-9]/.test(mode === 'bootstrap' ? bootPassword : newPassword),
  };

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-[#F4F7FB] py-12 px-4 flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl bg-white border border-[#0B1F4A]/10 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#0B1F4A]" />
        <div className="p-7 sm:p-9 space-y-6">
          {/* Centred School Logo & Header */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <SchoolCrest
                logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                schoolName={SCHOOL_LOGO_ALT}
                size="auth"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9A7A16]">
                Authorized Staff &amp; Website CMS
              </p>
              <h1 className="font-display text-2xl font-bold text-[#0B1F4A] mt-1">
                {mode === 'bootstrap'
                  ? 'Super Admin Setup'
                  : mode === 'forgot' || mode === 'reset_otp'
                    ? 'Staff Password Reset'
                    : mode === 'otp_2fa'
                      ? '2-Step Verification'
                      : 'School Staff Login'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Gopinath Bordoloi Sr. Sec. School, Paglahat
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'bootstrap' && (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="rounded-xl bg-[#FBF6E8] border border-[#C9A227]/40 p-3 text-xs text-[#0B1F4A]">
                Create the initial <strong>Super Admin</strong> (Principal / IT In-charge) account to manage website content and staff roles.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={bootName}
                  onChange={(e) => setBootName(e.target.value)}
                  placeholder="Principal / IT Administrator"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Staff ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={bootStaffId}
                    onChange={(e) => setBootStaffId(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile (Optional)
                  </label>
                  <input
                    type="tel"
                    value={bootMobile}
                    onChange={(e) => setBootMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email *
                </label>
                <input
                  type="email"
                  required
                  value={bootEmail}
                  onChange={(e) => setBootEmail(e.target.value)}
                  placeholder="staff@school.edu.in"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Strong Password *
                </label>
                <input
                  type="password"
                  required
                  value={bootPassword}
                  onChange={(e) => setBootPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                />
                <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-slate-500">
                  <span className={pwChecks.len ? 'text-emerald-700 font-medium' : ''}>
                    • 8+ characters
                  </span>
                  <span className={pwChecks.upper ? 'text-emerald-700 font-medium' : ''}>
                    • Uppercase letter
                  </span>
                  <span className={pwChecks.lower ? 'text-emerald-700 font-medium' : ''}>
                    • Lowercase letter
                  </span>
                  <span className={pwChecks.num && pwChecks.sym ? 'text-emerald-700 font-medium' : ''}>
                    • Number &amp; symbol
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <UserCog className="w-4 h-4 text-[#C9A227]" />
                {loading ? 'Creating Super Admin...' : 'Create Super Admin & Continue'}
              </button>
            </form>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Staff ID or Official Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. PRIN-01 or staff@school.edu"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      setMode('forgot');
                    }}
                    className="text-xs font-semibold text-[#9A7A16] hover:text-[#0B1F4A]"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In to Staff Portal'}
              </button>
            </form>
          )}

          {mode === 'otp_2fa' && (
            <form onSubmit={handleVerify2Fa} className="space-y-4">
              <p className="text-xs text-slate-600 text-center">
                Enter the 6-digit verification code sent to <strong>{maskedDestination}</strong>.
              </p>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="6-digit OTP"
                className="w-full text-center tracking-[0.4em] font-mono-tabular text-lg rounded-xl border border-slate-300 py-3 focus:outline-none focus:border-[#0B1F4A]"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                {loading ? 'Verifying...' : 'Verify & Open Dashboard'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setOtpInput('');
                }}
                className="w-full text-xs text-slate-500 hover:text-[#0B1F4A]"
              >
                Back to sign in
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              {status && !status.emailOtpConfigured && !status.smsOtpConfigured && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  OTP Gateway status: <strong>Not connected</strong>. Configure Email/SMS OTP in server environment or ask your Super Admin to reset your password.
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Staff ID or Registered Email
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4 text-[#C9A227]" />
                {loading ? 'Requesting OTP...' : 'Send Reset OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
                className="w-full text-xs text-slate-500 hover:text-[#0B1F4A]"
              >
                Back to Staff Login
              </button>
            </form>
          )}

          {mode === 'reset_otp' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <p className="text-xs text-slate-600">
                Verification code sent to <strong>{maskedDestination}</strong>.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  6-Digit OTP
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Strong Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>
          )}

          {/* Footer Separation Notice */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1 hover:text-[#0B1F4A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Website
            </button>
            <button
              type="button"
              onClick={() => navigate('/portal')}
              className="inline-flex items-center gap-1 text-[#0B1F4A] font-medium hover:underline"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227]" />
              Student / Guardian Portal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
