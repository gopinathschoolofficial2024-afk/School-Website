import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService, type AdmissionCaptchaChallenge } from '../services/erp';
import {
  formatIndianRupees,
  getAdmissionClassFee,
  type AdmissionYearlyFeeResponse,
} from '../services/api';
import type {
  AdmissionApplicationRecord,
  AdmissionDocumentRecord,
  AdmissionDocumentType,
  AdmissionReceiptData,
  FeePaymentReceiptData,
  OpenAdmissionClass,
} from '../types/school';
import {
  AdmissionApplicationReceiptView,
  FeePaymentReceiptView,
} from '../components/AdmissionReceipts';
import { YearlyFeeCard } from '../components/YearlyFeeCard';

const DRAFT_STORAGE_KEY = 'gbss_admission_draft_v1';

interface WizardDraft {
  step: number;
  session: string;
  classId: string;
  className: string;
  stream: string;
  studentName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  bloodGroup: string;
  religionOrCategory: string;
  nationality: string;
  presentAddress: string;
  permanentAddress: string;
  sameAddress: boolean;
  previousSchool: string;
  previousClass: string;
  previousMarks: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianOccupation: string;
  guardianMobile: string;
  guardianEmail: string;
  guardianRelation: string;
}

const EMPTY_DRAFT: WizardDraft = {
  step: 1,
  session: '',
  classId: '',
  className: '',
  stream: '',
  studentName: '',
  dob: '',
  gender: '',
  bloodGroup: '',
  religionOrCategory: '',
  nationality: 'Indian',
  presentAddress: '',
  permanentAddress: '',
  sameAddress: false,
  previousSchool: '',
  previousClass: '',
  previousMarks: '',
  fatherName: '',
  motherName: '',
  guardianName: '',
  guardianOccupation: '',
  guardianMobile: '',
  guardianEmail: '',
  guardianRelation: 'Father',
};

function readSavedDraft(): WizardDraft {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return EMPTY_DRAFT;
    const parsed = JSON.parse(raw) as Partial<WizardDraft>;
    return {
      ...EMPTY_DRAFT,
      ...parsed,
      step: typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 5 ? parsed.step : 1,
    };
  } catch {
    return EMPTY_DRAFT;
  }
}

async function compressImageFile(file: File): Promise<{ blob: Blob; mimeType: string; name: string }> {
  if (file.type === 'application/pdf') {
    return { blob: file, mimeType: 'application/pdf', name: file.name };
  }
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error('Only JPG, PNG, and PDF files are accepted.');
  }
  if (file.size <= 350 * 1024) {
    return { blob: file, mimeType: file.type, name: file.name };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1500;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objUrl);
          resolve({ blob: file, mimeType: file.type, name: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' && file.size < 1.2 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objUrl);
            if (!blob) {
              resolve({ blob: file, mimeType: file.type, name: file.name });
              return;
            }
            resolve({
              blob: blob.size < file.size ? blob : file,
              mimeType: blob.size < file.size ? outMime : file.type,
              name: file.name,
            });
          },
          outMime,
          0.82
        );
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Selected image could not be decoded.'));
    };
    img.src = objUrl;
  });
}

function maskAadhaarDisplay(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 12);
  if (digits.length <= 4) return digits;
  const hiddenLen = digits.length - 4;
  return `${'*'.repeat(hiddenLen)}${digits.slice(-4)}`.replace(/(.{4})/g, '$1-').replace(/-$/, '');
}

export function AdmissionApplyPage() {
  const { lang, t, navigate } = useApp();

  const [loadingOpen, setLoadingOpen] = useState(true);
  const [activeSession, setActiveSession] = useState('');
  const [openClasses, setOpenClasses] = useState<OpenAdmissionClass[]>([]);

  const [draft, setDraft] = useState<WizardDraft>(() => readSavedDraft());
  // Sensitive fields kept strictly in React state (never localStorage)
  const [aadhaar, setAadhaar] = useState('');
  const [showAadhaar, setShowAadhaar] = useState(false);

  // Yearly Fee from ERP
  const [feeState, setFeeState] = useState<{
    status: 'idle' | 'loading' | 'loaded' | 'error';
    classId: string;
    data: AdmissionYearlyFeeResponse | null;
  }>({ status: 'idle', classId: '', data: null });
  const [feeRetryNonce, setFeeRetryNonce] = useState(0);

  // OTP state (Step 3)
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [verifiedMobile, setVerifiedMobile] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  // Documents (Step 4)
  const [documents, setDocuments] = useState<AdmissionDocumentRecord[]>([]);
  const [uploadingDocType, setUploadingDocType] = useState<AdmissionDocumentType | null>(null);

  // Review, CAPTCHA & Consent (Step 5)
  const [captcha, setCaptcha] = useState<AdmissionCaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Step 6: Submitted Application, Fee Payment & Receipts
  const [submittedApp, setSubmittedApp] = useState<AdmissionApplicationRecord | null>(null);
  const [appAccessToken, setAppAccessToken] = useState<string | null>(null);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);
  const [activeReceiptTab, setActiveReceiptTab] = useState<'application' | 'fee'>('application');
  const [appReceipt, setAppReceipt] = useState<AdmissionReceiptData | null>(null);
  const [feeReceipt, setFeeReceipt] = useState<FeePaymentReceiptData | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingOpen(true);
    erpService
      .getOpenClasses()
      .then((res) => {
        if (!active) return;
        setActiveSession(res.activeSession || '');
        setOpenClasses(res.classes || []);
        if (res.activeSession) {
          setDraft((prev) => ({ ...prev, session: res.activeSession }));
        }
      })
      .catch(() => {
        if (!active) return;
        setOpenClasses([]);
      })
      .finally(() => {
        if (active) setLoadingOpen(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist non-sensitive draft fields
  useEffect(() => {
    if (submittedApp) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft, submittedApp]);

  const selectedClassObj = useMemo(
    () => openClasses.find((c) => c.id === draft.classId || c.nameEn === draft.className) || null,
    [openClasses, draft.classId, draft.className]
  );

  // Fetch ERP yearly fee when class changes
  useEffect(() => {
    if (!draft.classId) {
      setFeeState({ status: 'idle', classId: '', data: null });
      return;
    }
    const controller = new AbortController();
    let active = true;
    const targetId = draft.classId;
    setFeeState({ status: 'loading', classId: targetId, data: null });

    getAdmissionClassFee(targetId, controller.signal)
      .then((res) => {
        if (active) setFeeState({ status: 'loaded', classId: targetId, data: res });
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setFeeState({ status: 'error', classId: targetId, data: null });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [draft.classId, feeRetryNonce]);

  const effectiveFeeStatus: 'idle' | 'loading' | 'loaded' | 'error' = !draft.classId
    ? 'idle'
    : feeState.classId !== draft.classId
      ? 'loading'
      : feeState.status;
  const activeYearlyFee =
    draft.classId && feeState.classId === draft.classId ? feeState.data : null;

  const loadCaptcha = async () => {
    try {
      const challenge = await erpService.getAdmissionCaptcha();
      setCaptcha(challenge);
      setCaptchaAnswer('');
    } catch {
      setCaptcha(null);
    }
  };

  useEffect(() => {
    if (draft.step === 5 && !captcha) {
      loadCaptcha();
    }
  }, [draft.step, captcha]);

  const loadReceipts = async (appNo: string, token: string) => {
    try {
      const [aRes, fRes] = await Promise.all([
        erpService.getReceipt(appNo, 'application', token),
        erpService.getReceipt(appNo, 'fee', token),
      ]);
      setAppReceipt(aRes.receipt as AdmissionReceiptData);
      setFeeReceipt(fRes.receipt as FeePaymentReceiptData);
    } catch {
      // Non-blocking
    }
  };

  const updateDraft = (patch: Partial<WizardDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const stepLabels = [
    { num: 1, en: 'Class & Session', as: 'শ্ৰেণী আৰু শিক্ষাবৰ্ষ' },
    { num: 2, en: 'Student Details', as: 'ছাত্ৰ-ছাত্ৰীৰ তথ্য' },
    { num: 3, en: 'Guardian & OTP', as: 'অভিভাৱক আৰু OTP' },
    { num: 4, en: 'Documents', as: 'নথিপত্ৰ' },
    { num: 5, en: 'Review & Submit', as: 'পৰ্যালোচনা আৰু দাখিল' },
    { num: 6, en: 'Fee & Receipt', as: 'মাচুল আৰু ৰচিদ' },
  ];

  const handleNextStep = () => {
    setError(null);
    if (draft.step === 1) {
      if (!draft.session || !draft.classId || !draft.className) {
        setError('Please select a class open for admission.');
        return;
      }
      if (selectedClassObj?.requiresStream && !draft.stream) {
        setError('Please choose an academic stream for Higher Secondary admission.');
        return;
      }
      updateDraft({ step: 2 });
      return;
    }

    if (draft.step === 2) {
      if (draft.studentName.trim().length < 2) {
        setError('Please enter the student full name.');
        return;
      }
      if (!draft.dob || new Date(draft.dob).getTime() > Date.now()) {
        setError('Please enter a valid Date of Birth.');
        return;
      }
      if (!draft.gender) {
        setError('Please select gender.');
        return;
      }
      const cleanAadhaar = aadhaar.replace(/\D/g, '');
      if (cleanAadhaar && cleanAadhaar.length !== 12) {
        setError('Aadhaar number must be exactly 12 digits if entered.');
        return;
      }
      if (draft.presentAddress.trim().length < 5 || draft.permanentAddress.trim().length < 5) {
        setError('Present and permanent addresses are required.');
        return;
      }
      updateDraft({ step: 3 });
      return;
    }

    if (draft.step === 3) {
      if (
        draft.fatherName.trim().length < 2 ||
        draft.motherName.trim().length < 2 ||
        draft.guardianName.trim().length < 2
      ) {
        setError('Please enter Father, Mother, and Guardian names.');
        return;
      }
      const cleanMob = draft.guardianMobile.replace(/\D/g, '');
      if (cleanMob.length !== 10) {
        setError('Please enter a valid 10-digit guardian mobile number.');
        return;
      }
      if (!otpToken || verifiedMobile !== cleanMob) {
        setError('Please complete guardian mobile OTP verification before proceeding.');
        return;
      }
      updateDraft({ step: 4 });
      return;
    }

    if (draft.step === 4) {
      if (!documents.some((d) => d.docType === 'photo')) {
        setError('Please upload the applicant’s passport photograph before continuing.');
        return;
      }
      updateDraft({ step: 5 });
      return;
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    setOtpMessage(null);
    const cleanMob = draft.guardianMobile.replace(/\D/g, '');
    if (cleanMob.length !== 10) {
      setError('Enter a valid 10-digit guardian mobile number first.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await erpService.sendAdmissionOtp(cleanMob, 'apply');
      setOtpChallengeId(res.challengeId);
      setOtpCode('');
      setOtpToken(null);
      setVerifiedMobile(null);
      setOtpMessage(`6-digit verification OTP sent to ${res.maskedMobile}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpChallengeId || otpCode.trim().length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }
    setError(null);
    setOtpVerifying(true);
    try {
      const res = await erpService.verifyAdmissionOtp(otpChallengeId, otpCode.trim());
      if (res.verified && res.otpToken) {
        setOtpToken(res.otpToken);
        setVerifiedMobile(draft.guardianMobile.replace(/\D/g, ''));
        setOtpMessage('Guardian mobile number verified successfully.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleUploadDoc = async (docType: AdmissionDocumentType, file: File | null) => {
    if (!file) return;
    setError(null);
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setError('Only JPG, PNG, and PDF files are permitted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Maximum allowed file size is 5 MB.');
      return;
    }

    setUploadingDocType(docType);
    try {
      const compressed = await compressImageFile(file);
      const res = await erpService.uploadDocument(
        compressed.blob,
        compressed.name,
        compressed.mimeType,
        docType
      );
      setDocuments((prev) => [
        ...prev.filter((d) => d.docType !== docType || docType === 'other'),
        res.document,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setUploadingDocType(null);
    }
  };

  const handleSubmitApplication = async () => {
    setError(null);
    if (!otpToken) {
      setError('Guardian mobile OTP verification is required.');
      return;
    }
    if (!captcha?.captchaId || !captchaAnswer.trim()) {
      setError('Please solve the CAPTCHA security challenge.');
      return;
    }
    if (!consentAccepted) {
      setError('Please confirm the Minor Data Privacy & Declaration checkbox.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await erpService.submitApplication({
        session: draft.session,
        classId: draft.classId,
        className: draft.className,
        stream: draft.stream || undefined,
        studentName: draft.studentName.trim(),
        dob: draft.dob,
        gender: draft.gender,
        bloodGroup: draft.bloodGroup || undefined,
        religionOrCategory: draft.religionOrCategory || undefined,
        nationality: draft.nationality.trim() || 'Indian',
        aadhaar: aadhaar.replace(/\D/g, '') || undefined,
        presentAddress: draft.presentAddress.trim(),
        permanentAddress: draft.permanentAddress.trim(),
        previousSchool: draft.previousSchool.trim() || undefined,
        previousClass: draft.previousClass.trim() || undefined,
        previousMarks: draft.previousMarks.trim() || undefined,
        fatherName: draft.fatherName.trim(),
        motherName: draft.motherName.trim(),
        guardianName: draft.guardianName.trim(),
        guardianOccupation: draft.guardianOccupation.trim() || undefined,
        guardianMobile: draft.guardianMobile.replace(/\D/g, ''),
        guardianEmail: draft.guardianEmail.trim() || undefined,
        guardianRelation: draft.guardianRelation,
        documents,
        otpToken,
        captchaId: captcha.captchaId,
        captchaAnswer: captchaAnswer.trim(),
        consentAccepted,
      });

      setSubmittedApp(res.application);
      setAppAccessToken(res.accessToken);
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      updateDraft({ step: 6 });
      await loadReceipts(res.applicationNo, res.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application.');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePayment = async (mode: 'Online' | 'School Office') => {
    if (!submittedApp || !appAccessToken) return;
    setError(null);
    setPaymentMessage(null);
    setPaymentProcessing(true);

    try {
      const res = await erpService.createPayment(submittedApp.applicationNo, mode, appAccessToken);
      setSubmittedApp(res.application);
      setPaymentMessage(res.message);

      if (mode === 'Online' && res.gatewayConfigured && res.orderId) {
        // Trigger Razorpay Checkout if loaded by school integration, otherwise verify hook
        const win = window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        };
        if (win.Razorpay && res.keyId) {
          const rzp = new win.Razorpay({
            key: res.keyId,
            amount: res.amountPaise,
            currency: res.currency || 'INR',
            name: 'Gopinath Bordoloi Sr. Sec. School, Paglahat',
            description: `Yearly Fee - ${submittedApp.applicationNo}`,
            order_id: res.orderId,
            prefill: {
              name: submittedApp.guardianName,
              contact: submittedApp.guardianMobile,
              email: submittedApp.guardianEmail || undefined,
            },
            handler: async (gwResponse: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              const verified = await erpService.verifyPayment({
                applicationNo: submittedApp.applicationNo,
                accessToken: appAccessToken,
                gatewayOrderId: gwResponse.razorpay_order_id,
                gatewayPaymentId: gwResponse.razorpay_payment_id,
                gatewaySignature: gwResponse.razorpay_signature,
              });
              setSubmittedApp(verified.application);
              setPaymentMessage(verified.message);
              await loadReceipts(submittedApp.applicationNo, appAccessToken);
              setActiveReceiptTab('fee');
            },
          });
          rzp.open();
        }
      }

      await loadReceipts(submittedApp.applicationNo, appAccessToken);
      if (mode === 'School Office') {
        setActiveReceiptTab('fee');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate fee payment.');
    } finally {
      setPaymentProcessing(false);
    }
  };

  // Loading state
  if (loadingOpen) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-10 h-10 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium text-slate-600">{t.common.loading}</p>
      </div>
    );
  }

  // Closed Admissions Empty State (ZERO FAKE DATA)
  if (openClasses.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="card-gradient-static card-theme-navy bg-white p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center mx-auto">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? 'বৰ্তমান নামভৰ্তি বন্ধ আছে'
                : 'Admissions Are Currently Closed'}
            </h1>
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              {lang === 'as'
                ? 'বিদ্যালয় কৰ্তৃপক্ষই শ্ৰেণীসমূহ মুকলি কৰিলে ইয়াত অনলাইন আবেদন উপলব্ধ হ’ব।'
                : 'No classes are currently open for online admission. Please check back once the school office opens admissions for the session.'}
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/admission')}
              className="btn-pro btn-pro-gold px-5 py-2.5 text-sm"
            >
              <span>{lang === 'as' ? 'নামভৰ্তি পৃষ্ঠা' : 'Admission Page'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-pro btn-pro-outline px-4 py-2.5 text-sm"
            >
              <span>{t.common.backHome}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Page Banner */}
        <div className="no-print card-gradient-static card-theme-gold bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
              {activeSession || draft.session}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A] mt-0.5">
              {t.admissionPortal.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {t.admissionPortal.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/admission/track')}
              className="btn-pro btn-pro-outline px-3.5 py-2 text-xs"
            >
              <span>{lang === 'as' ? 'আবেদন ট্ৰেক' : 'Track Application'}</span>
            </button>
          </div>
        </div>

        {/* 6-Step Progress Bar */}
        <div className="no-print bg-white rounded-2xl border border-[#0B1F4A]/10 p-4 overflow-x-auto">
          <div className="grid grid-cols-6 gap-2 min-w-[640px]">
            {stepLabels.map((st) => {
              const active = draft.step === st.num;
              const done = draft.step > st.num;
              return (
                <div
                  key={st.num}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 border transition-colors ${
                    active
                      ? 'bg-[#0B1F4A] text-white border-[#0B1F4A]'
                      : done
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#C9A227] text-[#071535]'
                        : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {done ? '✓' : st.num}
                  </span>
                  <span className="text-[11px] font-semibold leading-tight">
                    {lang === 'as' ? st.as : st.en}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: CLASS & SESSION */}
        {draft.step === 1 && (
          <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? 'পৰ্যায় ১: শিক্ষাবৰ্ষ আৰু শ্ৰেণী বাছনি'
                : 'Step 1: Class & Academic Session'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'as' ? 'সক্ৰিয় শিক্ষাবৰ্ষ' : 'Active Session (from ERP)'}
                </label>
                <input
                  type="text"
                  readOnly
                  value={draft.session || activeSession}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono-tabular font-semibold text-[#0B1F4A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'as' ? 'নামভৰ্তি বিচৰা শ্ৰেণী *' : 'Class Applying For *'}
                </label>
                <select
                  value={draft.classId}
                  onChange={(e) => {
                    const cls = openClasses.find((c) => c.id === e.target.value);
                    updateDraft({
                      classId: cls?.id || '',
                      className: cls?.nameEn || '',
                      stream: '',
                    });
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Select Open Class --</option>
                  {openClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'as' && c.nameAs ? `${c.nameAs} (${c.nameEn})` : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedClassObj?.requiresStream && (
              <div className="max-w-md">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'as' ? 'উচ্চতৰ মাধ্যমিক শাখা (Stream) *' : 'Higher Secondary Stream *'}
                </label>
                <select
                  value={draft.stream}
                  onChange={(e) => updateDraft({ stream: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Select Stream --</option>
                  {(selectedClassObj.streams && selectedClassObj.streams.length > 0
                    ? selectedClassObj.streams
                    : ['Arts', 'Science', 'Commerce']
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Live ERP Yearly Fee Preview */}
            {draft.classId && (
              <YearlyFeeCard
                lang={lang}
                classNameEn={selectedClassObj?.nameEn || draft.className}
                classNameAs={selectedClassObj?.nameAs}
                session={draft.session || activeSession}
                status={effectiveFeeStatus}
                fee={activeYearlyFee}
                onRetry={() => setFeeRetryNonce((n) => n + 1)}
              />
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNextStep}
                className="btn-pro btn-pro-gold px-6 py-2.5 text-sm"
              >
                <span>{lang === 'as' ? 'পৰৱৰ্তী পৰ্যায়' : 'Save & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: STUDENT DETAILS */}
        {draft.step === 2 && (
          <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'পৰ্যায় ২: ছাত্ৰ-ছাত্ৰীৰ সবিশেষ' : 'Step 2: Student Details'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ সম্পূৰ্ণ নাম *' : 'Student Full Name *'}
                </label>
                <input
                  type="text"
                  value={draft.studentName}
                  onChange={(e) => updateDraft({ studentName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'জন্ম তাৰিখ *' : 'Date of Birth *'}
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={draft.dob}
                  onChange={(e) => updateDraft({ dob: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'লিংগ *' : 'Gender *'}
                </label>
                <select
                  value={draft.gender}
                  onChange={(e) =>
                    updateDraft({ gender: e.target.value as WizardDraft['gender'] })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Select --</option>
                  <option value="Male">Male / পুৰুষ</option>
                  <option value="Female">Female / মহিলা</option>
                  <option value="Other">Other / অন্যান্য</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'তেজৰ গ্ৰুপ (বৈকল্পিক)' : 'Blood Group (Optional)'}
                </label>
                <select
                  value={draft.bloodGroup}
                  onChange={(e) => updateDraft({ bloodGroup: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Optional --</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'ধৰ্ম / শ্ৰেণী (বৈকল্পিক)' : 'Religion / Category (Optional)'}
                </label>
                <input
                  type="text"
                  value={draft.religionOrCategory}
                  onChange={(e) => updateDraft({ religionOrCategory: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'ৰাষ্ট্ৰীয়তা *' : 'Nationality *'}
                </label>
                <input
                  type="text"
                  value={draft.nationality}
                  onChange={(e) => updateDraft({ nationality: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as'
                    ? 'আধাৰ নম্বৰ (বৈকল্পিক — এনক্ৰিপ্ট কৰি ৰখা হ’ব)'
                    : 'Aadhaar Number (Optional — Encrypted at rest)'}
                </label>
                <div className="relative">
                  <input
                    type={showAadhaar ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12-digit Aadhaar (optional)"
                    value={aadhaar}
                    onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-24 text-sm font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAadhaar((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-[#0B1F4A] inline-flex items-center gap-1"
                  >
                    {showAadhaar ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showAadhaar ? 'Hide' : 'Show'}
                  </button>
                </div>
                {aadhaar && (
                  <p className="text-[11px] text-slate-500 font-mono-tabular mt-1">
                    Masked view: {maskAadhaarDisplay(aadhaar)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'বৰ্তমানৰ ঠিকনা *' : 'Present Address *'}
                </label>
                <textarea
                  rows={2}
                  value={draft.presentAddress}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft({
                      presentAddress: val,
                      ...(draft.sameAddress ? { permanentAddress: val } : {}),
                    });
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'as' ? 'স্থায়ী ঠিকনা *' : 'Permanent Address *'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#0B1F4A] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.sameAddress}
                      onChange={(e) =>
                        updateDraft({
                          sameAddress: e.target.checked,
                          ...(e.target.checked ? { permanentAddress: draft.presentAddress } : {}),
                        })
                      }
                    />
                    <span>Same as present</span>
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={draft.permanentAddress}
                  onChange={(e) =>
                    updateDraft({ permanentAddress: e.target.value, sameAddress: false })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'পূৰ্বৰ বিদ্যালয় (যদি প্ৰযোজ্য)' : 'Previous School (if applicable)'}
                </label>
                <input
                  type="text"
                  value={draft.previousSchool}
                  onChange={(e) => updateDraft({ previousSchool: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'পূৰ্বৰ শ্ৰেণী' : 'Previous Class'}
                </label>
                <input
                  type="text"
                  value={draft.previousClass}
                  onChange={(e) => updateDraft({ previousClass: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'প্ৰাপ্ত নম্বৰ / শতাংশ' : 'Previous Marks / %'}
                </label>
                <input
                  type="text"
                  value={draft.previousMarks}
                  onChange={(e) => updateDraft({ previousMarks: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: 1 })}
                className="btn-pro btn-pro-outline px-4 py-2 text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={handleNextStep}
                className="btn-pro btn-pro-gold px-6 py-2.5 text-sm"
              >
                <span>Save &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PARENT / GUARDIAN DETAILS + OTP */}
        {draft.step === 3 && (
          <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? 'পৰ্যায় ৩: পিতৃ-মাতৃ / অভিভাৱকৰ তথ্য আৰু মোবাইল OTP'
                : 'Step 3: Parent / Guardian Details & Mobile Verification'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'পিতাৰ নাম *' : "Father's Name *"}
                </label>
                <input
                  type="text"
                  value={draft.fatherName}
                  onChange={(e) => updateDraft({ fatherName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'মাতাৰ নাম *' : "Mother's Name *"}
                </label>
                <input
                  type="text"
                  value={draft.motherName}
                  onChange={(e) => updateDraft({ motherName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'অভিভাৱকৰ নাম *' : 'Guardian Name *'}
                </label>
                <input
                  type="text"
                  value={draft.guardianName}
                  onChange={(e) => updateDraft({ guardianName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'ছাত্ৰৰ সৈতে সম্পৰ্ক *' : 'Relation to Student *'}
                </label>
                <select
                  value={draft.guardianRelation}
                  onChange={(e) => updateDraft({ guardianRelation: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  {['Father', 'Mother', 'Uncle / Aunt', 'Sibling', 'Legal Guardian'].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'বৃত্তি (বৈকল্পিক)' : 'Occupation (Optional)'}
                </label>
                <input
                  type="text"
                  value={draft.guardianOccupation}
                  onChange={(e) => updateDraft({ guardianOccupation: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'as' ? 'ইমেইল (বৈকল্পিক)' : 'Email Address (Optional)'}
                </label>
                <input
                  type="email"
                  value={draft.guardianEmail}
                  onChange={(e) => updateDraft({ guardianEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Guardian Mobile + OTP Box */}
            <div className="rounded-2xl bg-[#F4F7FB] border border-[#0B1F4A]/15 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'as'
                      ? 'অভিভাৱকৰ মোবাইল নম্বৰ (OTP সত্যাপিত) *'
                      : 'Guardian Mobile Number (10 digits, OTP Verified) *'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={draft.guardianMobile}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      updateDraft({ guardianMobile: val });
                      if (verifiedMobile !== val) {
                        setOtpToken(null);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpSending}
                  className="btn-pro btn-pro-navy px-5 py-2.5 text-xs shrink-0 disabled:opacity-60"
                >
                  <span>{otpSending ? 'Sending...' : 'Send OTP'}</span>
                </button>
              </div>

              {otpChallengeId && !otpToken && (
                <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-2 border-t border-slate-200">
                  <div className="flex-1 max-w-xs">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Enter 6-digit OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="6-digit OTP"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono-tabular tracking-widest"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={otpVerifying}
                    className="btn-pro btn-pro-gold px-5 py-2 text-xs shrink-0 disabled:opacity-60"
                  >
                    <span>{otpVerifying ? 'Verifying...' : 'Verify OTP'}</span>
                  </button>
                </div>
              )}

              {otpMessage && (
                <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{otpMessage}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: 2 })}
                className="btn-pro btn-pro-outline px-4 py-2 text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={handleNextStep}
                className="btn-pro btn-pro-gold px-6 py-2.5 text-sm"
              >
                <span>Save &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: DOCUMENTS UPLOAD */}
        {draft.step === 4 && (
          <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'পৰ্যায় ৪: নথিপত্ৰ আপলোড' : 'Step 4: Documents Upload'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Accepted formats: JPG, PNG, PDF (max 5 MB each). Images are automatically compressed before secure upload.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {(
                [
                  {
                    type: 'photo' as const,
                    title: 'Passport Photograph *',
                    accept: 'image/jpeg,image/png',
                    required: true,
                  },
                  {
                    type: 'birth_certificate' as const,
                    title: 'Birth Certificate',
                    accept: 'image/jpeg,image/png,application/pdf',
                    required: false,
                  },
                  {
                    type: 'marksheet_tc' as const,
                    title: 'Previous Marksheet / Transfer Certificate',
                    accept: 'image/jpeg,image/png,application/pdf',
                    required: false,
                  },
                  {
                    type: 'other' as const,
                    title: 'Other Supporting Document',
                    accept: 'image/jpeg,image/png,application/pdf',
                    required: false,
                  },
                ]
              ).map((slot) => {
                const uploaded = documents.find((d) => d.docType === slot.type);
                const busy = uploadingDocType === slot.type;
                return (
                  <div
                    key={slot.type}
                    className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-[#F8FAFD]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#0B1F4A]">{slot.title}</p>
                      {uploaded && (
                        <button
                          type="button"
                          onClick={() =>
                            setDocuments((prev) => prev.filter((d) => d.docId !== uploaded.docId))
                          }
                          className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>

                    {uploaded ? (
                      <div className="flex items-center gap-3 bg-white rounded-xl border border-emerald-200 p-2.5">
                        {uploaded.mimeType.startsWith('image/') ? (
                          <img
                            src={uploaded.accessUrl}
                            alt={uploaded.originalName}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 text-xs">
                          <p className="font-semibold text-emerald-800 truncate">
                            {uploaded.originalName}
                          </p>
                          <p className="text-slate-500 font-mono-tabular">
                            {Math.round(uploaded.sizeBytes / 1024)} KB · Uploaded
                          </p>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-[#C9A227] p-4 text-center cursor-pointer transition-colors">
                        <Upload className="w-5 h-5 text-[#0B1F4A] mb-1.5" />
                        <span className="text-xs font-semibold text-[#0B1F4A]">
                          {busy ? 'Compressing & Uploading...' : 'Choose File to Upload'}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          JPG, PNG or PDF · Max 5 MB
                        </span>
                        <input
                          type="file"
                          accept={slot.accept}
                          disabled={busy}
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            handleUploadDoc(slot.type, f);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: 3 })}
                className="btn-pro btn-pro-outline px-4 py-2 text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={handleNextStep}
                className="btn-pro btn-pro-gold px-6 py-2.5 text-sm"
              >
                <span>Review Application</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: REVIEW, CAPTCHA & DECLARATION */}
        {draft.step === 5 && (
          <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'পৰ্যায় ৫: পৰ্যালোচনা আৰু ঘোষণা' : 'Step 5: Review & Declaration'}
            </h2>

            {/* Summary Sections with Edit Buttons */}
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                    Class &amp; Session
                  </p>
                  <button
                    type="button"
                    onClick={() => updateDraft({ step: 1 })}
                    className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Edit
                  </button>
                </div>
                <p className="text-sm text-slate-800">
                  {draft.session} · <strong>{draft.className}</strong>
                  {draft.stream ? ` (${draft.stream})` : ''}
                </p>
                {activeYearlyFee?.feeSet && (
                  <div className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-700">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-bold text-[#0B1F4A]">Total Yearly Fee</span>
                      <span className="font-bold text-[#0B1F4A] tabular-nums">
                        {activeYearlyFee.totalYearlyFee !== null
                          ? formatIndianRupees(activeYearlyFee.totalYearlyFee)
                          : '—'}
                      </span>
                    </div>
                    {activeYearlyFee.payableAtAdmission !== null &&
                      activeYearlyFee.payableAtAdmission !== undefined && (
                        <div className="flex items-center justify-between gap-4">
                          <span>Amount payable at admission</span>
                          <span className="font-semibold text-[#0B1F4A] tabular-nums">
                            {formatIndianRupees(activeYearlyFee.payableAtAdmission)}
                          </span>
                        </div>
                      )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                    Student Particulars
                  </p>
                  <button
                    type="button"
                    onClick={() => updateDraft({ step: 2 })}
                    className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Edit
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  <p>Name: <strong>{draft.studentName}</strong></p>
                  <p>DOB: <strong className="font-mono-tabular">{draft.dob}</strong></p>
                  <p>Gender: <strong>{draft.gender}</strong></p>
                  <p>Nationality: <strong>{draft.nationality}</strong></p>
                  {aadhaar && (
                    <p>Aadhaar: <strong className="font-mono-tabular">{maskAadhaarDisplay(aadhaar)}</strong></p>
                  )}
                  <p className="sm:col-span-2">Present Address: {draft.presentAddress}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                    Parent / Guardian &amp; Documents
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => updateDraft({ step: 3 })}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Edit Guardian
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ step: 4 })}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Edit Docs
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  <p>Father: <strong>{draft.fatherName}</strong></p>
                  <p>Mother: <strong>{draft.motherName}</strong></p>
                  <p>Guardian: <strong>{draft.guardianName}</strong> ({draft.guardianRelation})</p>
                  <p>Mobile (Verified): <strong className="font-mono-tabular">{draft.guardianMobile}</strong></p>
                  <p className="sm:col-span-2">
                    Attached Documents: {documents.map((d) => d.originalName).join(', ')}
                  </p>
                </div>
              </div>
            </div>

            {/* Minor Data Privacy Notice */}
            <div className="rounded-xl bg-[#FEF9E7] border border-[#C9A227]/45 p-4 text-xs text-slate-700 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#9A7A16] shrink-0 mt-0.5" />
              <span>{t.admissionPortal.privacyNotice}</span>
            </div>

            {/* CAPTCHA Verification */}
            <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold text-[#0B1F4A]">Security Verification (CAPTCHA) *</p>
              <div className="flex flex-wrap items-center gap-3">
                {captcha?.svgDataUri && (
                  <img
                    src={captcha.svgDataUri}
                    alt={captcha.accessiblePrompt}
                    className="h-12 rounded-lg border border-slate-300"
                  />
                )}
                <button
                  type="button"
                  onClick={loadCaptcha}
                  aria-label="Refresh CAPTCHA"
                  className="p-2.5 rounded-xl border border-slate-300 bg-white text-[#0B1F4A] hover:bg-slate-50"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter result"
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  className="w-36 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>
            </div>

            {/* Consent Checkbox */}
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.admissionPortal.consentLabel}</span>
            </label>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: 4 })}
                className="btn-pro btn-pro-outline px-4 py-2 text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitApplication}
                className="btn-pro btn-pro-gold px-6 py-2.5 text-sm disabled:opacity-60"
              >
                <span>{submitting ? 'Submitting Application...' : 'Submit Admission Application'}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: FEE PAYMENT & PRINTABLE RECEIPTS */}
        {draft.step === 6 && submittedApp && (
          <div className="space-y-6">
            <div className="no-print card-gradient-static card-theme-teal bg-white p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                      Application Submitted Successfully
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Application No.:{' '}
                      <span className="font-mono-tabular font-bold text-[#0B1F4A]">
                        {submittedApp.applicationNo}
                      </span>{' '}
                      · Status: <strong>{submittedApp.status}</strong>
                    </p>
                  </div>
                </div>
                {submittedApp.feeAmount !== null && submittedApp.feeAmount > 0 && (
                  <span
                    className={`px-3 py-1 rounded-md text-xs font-bold uppercase ${
                      submittedApp.paymentStatus === 'Paid'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    Fee Status: {submittedApp.paymentStatus}
                  </span>
                )}
              </div>

              {/* Payment Options Box (skipped automatically when feeAmount is not configured) */}
              {submittedApp.feeAmount !== null &&
                submittedApp.feeAmount > 0 &&
                submittedApp.paymentStatus !== 'Paid' && (
                  <div className="rounded-2xl bg-[#F4F7FB] border border-[#0B1F4A]/15 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                          Yearly Fee Payment
                        </p>
                        <p className="text-sm font-semibold text-slate-800 mt-0.5 tabular-nums">
                          {`Total Payable: ${formatIndianRupees(
                            submittedApp.payableAtAdmission !== null &&
                              submittedApp.payableAtAdmission !== undefined
                              ? submittedApp.payableAtAdmission
                              : submittedApp.feeAmount
                          )}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={paymentProcessing}
                          onClick={() => handleCreatePayment('Online')}
                          className="btn-pro btn-pro-gold px-4 py-2 text-xs disabled:opacity-60"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>{paymentProcessing ? 'Processing...' : 'Pay Online'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={paymentProcessing}
                          onClick={() => handleCreatePayment('School Office')}
                          className="btn-pro btn-pro-navy px-4 py-2 text-xs disabled:opacity-60"
                        >
                          <Building2 className="w-4 h-4" />
                          <span>Pay at School Office</span>
                        </button>
                      </div>
                    </div>

                    {paymentMessage && (
                      <p className="text-xs font-semibold text-[#0B1F4A] bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
                        {paymentMessage}
                      </p>
                    )}
                  </div>
                )}

              {(submittedApp.feeAmount === null || submittedApp.feeAmount <= 0) && (
                <p className="text-xs text-slate-600 bg-[#F4F7FB] border border-slate-200 rounded-xl px-4 py-3">
                  {lang === 'as'
                    ? 'এই শ্ৰেণীৰ বাবে মাচুল এতিয়াও নিৰ্ধাৰণ কৰা হোৱা নাই। অনুগ্ৰহ কৰি বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
                    : 'Fee for this class has not been set yet. Please contact the school office.'}
                </p>
              )}

              {/* Receipt View Switcher */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveReceiptTab('application')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-2 ${
                    activeReceiptTab === 'application'
                      ? 'bg-[#0B1F4A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Application Receipt</span>
                </button>
                {submittedApp.feeAmount !== null && submittedApp.feeAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveReceiptTab('fee')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-2 ${
                      activeReceiptTab === 'fee'
                        ? 'bg-[#0B1F4A] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Fee Payment Receipt</span>
                  </button>
                )}
              </div>
            </div>

            {activeReceiptTab === 'application' && appReceipt && (
              <AdmissionApplicationReceiptView receipt={appReceipt} />
            )}
            {activeReceiptTab === 'fee' && feeReceipt && (
              <FeePaymentReceiptView receipt={feeReceipt} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
