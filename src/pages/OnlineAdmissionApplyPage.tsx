import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  FileText,
  GraduationCap,
  Lock,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CaptchaBox } from '../components/CaptchaBox';
import { YearlyFeeCard } from '../components/YearlyFeeCard';
import { AdmissionSuccessModal } from '../components/AdmissionSuccessModal';
import {
  INDIAN_STATES_AND_UTS,
  checkDuplicateApplication,
  createEmptyStructuredAddress,
  formatFeeUpdatedDate,
  formatIndianRupees,
  formatStructuredAddress,
  getAdmissionClassFee,
  getAdmissionConfig,
  normalizeAdmissionClassId,
  normalizeAdmissionClassName,
  normalizeStructuredAddress,
  sanitizeMobile,
  submitApplication,
  validateAddressTextField,
  validateOptionalPinCode,
  type AdmissionConfig,
  type AdmissionDraftData,
  type AdmissionYearlyFeeResponse,
  type DuplicateMatchSummary,
  type StructuredAddress,
  type SubmittedApplication,
} from '../services/api';
import {
  formatFileSize,
  prepareAdmissionDocument,
  preparePassportPhoto,
} from '../utils/fileUpload';

const DRAFT_KEY = 'gbss_phase2_admission_draft_v1';

const STEP_LABELS = [
  { step: 1, en: 'Class', as: 'শ্ৰেণী' },
  { step: 2, en: 'Student', as: 'ছাত্ৰ-ছাত্ৰী' },
  { step: 3, en: 'Parents', as: 'অভিভাৱক' },
  { step: 4, en: 'Address', as: 'ঠিকনা' },
  { step: 5, en: 'School & Docs', as: 'নথিপত্ৰ' },
  { step: 6, en: 'Review', as: 'পৰ্যালোচনা' },
] as const;

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const CATEGORIES: AdmissionDraftData['category'][] = [
  'General',
  'OBC',
  'MOBC',
  'SC',
  'ST(P)',
  'ST(H)',
  'EWS',
];

function createInitialDraft(): AdmissionDraftData {
  return {
    step: 1,
    classId: '',
    stream: '',
    studentName: '',
    gender: '',
    dob: '',
    bloodGroup: '',
    religion: '',
    category: '',
    nationality: 'Indian',
    photo: null,
    fatherName: '',
    fatherOccupation: '',
    fatherMobile: '',
    motherName: '',
    motherOccupation: '',
    guardianName: '',
    email: '',
    alternateMobile: '',
    current_address: createEmptyStructuredAddress(),
    sameAsCurrent: false,
    permanent_address: createEmptyStructuredAddress(),
    previousSchoolName: '',
    previousClass: '',
    tcNumber: '',
    documents: {},
    declarationAccepted: false,
  };
}

function loadSavedDraft(): { draft: AdmissionDraftData; restored: boolean } {
  if (typeof window === 'undefined') {
    return { draft: createInitialDraft(), restored: false };
  }
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return { draft: createInitialDraft(), restored: false };
    const parsed = JSON.parse(raw) as Partial<AdmissionDraftData>;
    const legacyPin = typeof parsed.pinCode === 'string' ? parsed.pinCode : '';
    const legacyDistrict = typeof parsed.district === 'string' ? parsed.district : '';
    const legacyState = typeof parsed.state === 'string' && parsed.state.trim() ? parsed.state : 'Assam';

    const curAddr: StructuredAddress = parsed.current_address
      ? {
          ...createEmptyStructuredAddress(),
          ...parsed.current_address,
          state: parsed.current_address.state || 'Assam',
          pin_code: parsed.current_address.pin_code ?? '',
        }
      : {
          ...createEmptyStructuredAddress(),
          village: typeof parsed.currentAddress === 'string' ? parsed.currentAddress : '',
          district: legacyDistrict,
          state: legacyState,
          pin_code: legacyPin,
        };

    const permAddr: StructuredAddress = parsed.sameAsCurrent
      ? { ...curAddr }
      : parsed.permanent_address
        ? {
            ...createEmptyStructuredAddress(),
            ...parsed.permanent_address,
            state: parsed.permanent_address.state || 'Assam',
            pin_code: parsed.permanent_address.pin_code ?? '',
          }
        : {
            ...createEmptyStructuredAddress(),
            village: typeof parsed.permanentAddress === 'string' ? parsed.permanentAddress : '',
            district: legacyDistrict,
            state: legacyState,
            pin_code: legacyPin,
          };

    const merged: AdmissionDraftData = {
      ...createInitialDraft(),
      ...parsed,
      classId: normalizeAdmissionClassId(parsed.classId),
      current_address: curAddr,
      permanent_address: permAddr,
      step:
        typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 6
          ? parsed.step
          : 1,
      documents: parsed.documents && typeof parsed.documents === 'object' ? parsed.documents : {},
    };
    const hasContent = Boolean(
      merged.classId ||
        merged.studentName ||
        merged.fatherName ||
        merged.current_address.village ||
        merged.current_address.district
    );
    return { draft: merged, restored: hasContent };
  } catch {
    return { draft: createInitialDraft(), restored: false };
  }
}

function calculateAgeYears(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function OnlineAdmissionApplyPage() {
  const { lang, navigate } = useApp();

  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const initial = useMemo(() => loadSavedDraft(), []);
  const [draft, setDraft] = useState<AdmissionDraftData>(initial.draft);
  const [draftRestoredBanner, setDraftRestoredBanner] = useState(initial.restored);
  const [isDirty, setIsDirty] = useState(initial.restored);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [fileBusyId, setFileBusyId] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateMatchSummary | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [dupRequiresCaptcha, setDupRequiresCaptcha] = useState(false);
  const [dupCaptchaToken, setDupCaptchaToken] = useState<string | null>(null);
  const [duplicateCheckError, setDuplicateCheckError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successModalRecord, setSuccessModalRecord] = useState<SubmittedApplication | null>(null);
  const [showLeavePrompt, setShowLeavePrompt] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const submittedRef = useRef(false);
  const [feeState, setFeeState] = useState<{
    status: 'idle' | 'loading' | 'loaded' | 'error';
    classId: string;
    data: AdmissionYearlyFeeResponse | null;
  }>({ status: 'idle', classId: '', data: null });
  const [feeRetryNonce, setFeeRetryNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingConfig(true);
    getAdmissionConfig()
      .then((res) => {
        if (active) setConfig(res);
      })
      .catch((err) => {
        if (active) {
          setConfigError(
            err instanceof Error
              ? err.message
              : lang === 'as'
                ? 'নামভৰ্তিৰ বিন্যাস লোড কৰিব পৰা নগ’ল।'
                : 'Unable to load admission configuration.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Autosave draft to localStorage
  useEffect(() => {
    if (submittedRef.current) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // If data URLs exceed storage quota, fall back to saving text fields only
      try {
        const textOnly = { ...draft, photo: null, documents: {} };
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(textOnly));
      } catch {
        // Ignore
      }
    }
  }, [draft]);

  // Warn before browser refresh / tab close if unsaved data exists
  useEffect(() => {
    if (!isDirty || submittedRef.current) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const runDuplicateCheck = useCallback(
    async (
      source: 'parents_step' | 'review_step',
      overrideToken?: string | null
    ): Promise<boolean> => {
      setCheckingDuplicate(true);
      setDuplicateCheckError(null);
      try {
        const res = await checkDuplicateApplication({
          studentName: draft.studentName,
          dob: draft.dob,
          fatherMobile: draft.fatherMobile,
          session: config?.session,
          source,
          captchaToken: overrideToken ?? dupCaptchaToken ?? captchaToken,
        });
        if (res.requiresCaptcha) {
          setDupRequiresCaptcha(true);
          setDuplicateMatch(null);
          return true;
        }
        setDupRequiresCaptcha(false);
        if (res.duplicate && res.match) {
          setDuplicateMatch(res.match);
          return true;
        }
        setDuplicateMatch(null);
        return false;
      } catch (err) {
        setDuplicateCheckError(
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'এই মুহূৰ্তত পূৰ্বৰ আবেদন পৰীক্ষা কৰিব পৰা নগ’ল।'
              : 'Unable to verify duplicate applications right now.'
        );
        return true;
      } finally {
        setCheckingDuplicate(false);
      }
    },
    [draft.studentName, draft.dob, draft.fatherMobile, config?.session, dupCaptchaToken, captchaToken]
  );

  // Check duplicate when arriving at Step 6 (Review)
  useEffect(() => {
    if (draft.step !== 6) return;
    let active = true;
    setCheckingDuplicate(true);
    setDuplicateCheckError(null);
    checkDuplicateApplication({
      studentName: draft.studentName,
      dob: draft.dob,
      fatherMobile: draft.fatherMobile,
      session: config?.session,
      source: 'review_step',
      captchaToken: dupCaptchaToken ?? captchaToken,
    })
      .then((res) => {
        if (!active) return;
        if (res.requiresCaptcha) {
          setDupRequiresCaptcha(true);
          setDuplicateMatch(null);
          return;
        }
        setDupRequiresCaptcha(false);
        setDuplicateMatch(res.duplicate && res.match ? res.match : null);
      })
      .catch((err) => {
        if (!active) return;
        setDuplicateCheckError(
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'এই মুহূৰ্তত পূৰ্বৰ আবেদন পৰীক্ষা কৰিব পৰা নগ’ল।'
              : 'Unable to verify duplicate applications right now.'
        );
      })
      .finally(() => {
        if (active) setCheckingDuplicate(false);
      });
    return () => {
      active = false;
    };
  }, [
    draft.step,
    draft.studentName,
    draft.dob,
    draft.fatherMobile,
    config?.session,
    dupCaptchaToken,
    captchaToken,
  ]);

  const dropdownClasses = useMemo(
    () =>
      config
        ? config.classes.filter((c) => c.open !== false && (c.status === 'Open' || Boolean(c.seatsFull)))
        : [],
    [config]
  );

  const openClasses = useMemo(
    () =>
      config
        ? config.classes.filter((c) => c.open !== false && c.status === 'Open' && !c.seatsFull)
        : [],
    [config]
  );

  const selectedClass = useMemo(
    () => openClasses.find((c) => c.id === draft.classId) || null,
    [openClasses, draft.classId]
  );

  useEffect(() => {
    if (!selectedClass) {
      setFeeState({ status: 'idle', classId: '', data: null });
      return;
    }

    const controller = new AbortController();
    let active = true;
    const targetClassId = selectedClass.id;
    setFeeState({ status: 'loading', classId: targetClassId, data: null });

    getAdmissionClassFee(targetClassId, controller.signal)
      .then((res) => {
        if (!active) return;
        setFeeState({ status: 'loaded', classId: targetClassId, data: res });
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setFeeState({ status: 'error', classId: targetClassId, data: null });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedClass, feeRetryNonce]);

  const effectiveFeeStatus: 'idle' | 'loading' | 'loaded' | 'error' = !selectedClass
    ? 'idle'
    : feeState.classId !== selectedClass.id
      ? 'loading'
      : feeState.status;
  const activeYearlyFee =
    selectedClass && feeState.classId === selectedClass.id ? feeState.data : null;

  const computedAge = useMemo(() => calculateAgeYears(draft.dob), [draft.dob]);

  const ageHint = useMemo(() => {
    if (!selectedClass || computedAge === null) return null;
    const classLabelEn = selectedClass.name || selectedClass.nameEn;
    if (
      typeof selectedClass.minAgeYears === 'number' &&
      computedAge < selectedClass.minAgeYears
    ) {
      return lang === 'as'
        ? `ইংগিত: ${selectedClass.nameAs} ৰ বাবে সাধাৰণ বয়স ${selectedClass.minAgeYears}–${selectedClass.maxAgeYears} বছৰ (বৰ্তমান বয়স: ${computedAge} বছৰ)।`
        : `Hint: Typical age for ${classLabelEn} is ${selectedClass.minAgeYears}–${selectedClass.maxAgeYears} years (entered DOB is ${computedAge} yrs).`;
    }
    if (
      typeof selectedClass.maxAgeYears === 'number' &&
      computedAge > selectedClass.maxAgeYears
    ) {
      return lang === 'as'
        ? `ইংগিত: ${selectedClass.nameAs} ৰ বাবে সাধাৰণ বয়স ${selectedClass.minAgeYears}–${selectedClass.maxAgeYears} বছৰ (বৰ্তমান বয়স: ${computedAge} বছৰ)।`
        : `Hint: Typical age for ${classLabelEn} is ${selectedClass.minAgeYears}–${selectedClass.maxAgeYears} years (entered DOB is ${computedAge} yrs).`;
    }
    return null;
  }, [selectedClass, computedAge, lang]);

  const patchDraft = (patch: Partial<AdmissionDraftData>) => {
    setIsDirty(true);
    if ('studentName' in patch || 'dob' in patch || 'fatherMobile' in patch) {
      setDuplicateMatch(null);
      setDuplicateCheckError(null);
      setDupRequiresCaptcha(false);
    }
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      if (next.sameAsCurrent) {
        next.permanent_address = { ...next.current_address };
      }
      return next;
    });
  };

  const updateAddressField = (
    target: 'current_address' | 'permanent_address',
    field: keyof StructuredAddress,
    value: string
  ) => {
    setIsDirty(true);
    setDraft((prev) => {
      const updatedBlock: StructuredAddress = {
        ...prev[target],
        [field]: value,
      };
      const next: AdmissionDraftData = {
        ...prev,
        [target]: updatedBlock,
      };
      if (target === 'current_address' && prev.sameAsCurrent) {
        next.permanent_address = { ...updatedBlock };
      }
      return next;
    });
    const prefix = target === 'current_address' ? 'cur' : 'perm';
    clearFieldError(`${prefix}_${field}`);
  };

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const validateAddressBlock = (
    addr: StructuredAddress,
    prefix: 'cur' | 'perm',
    errs: Record<string, string>
  ) => {
    const vErr = validateAddressTextField(
      addr.village || '',
      'Village / Town / Ward',
      'গাঁও / চহৰ / ৱাৰ্ড',
      lang
    );
    if (vErr) errs[`${prefix}_village`] = vErr;

    const poErr = validateAddressTextField(
      addr.post_office || '',
      'Post Office',
      'ডাকঘৰ',
      lang
    );
    if (poErr) errs[`${prefix}_post_office`] = poErr;

    const psErr = validateAddressTextField(
      addr.police_station || '',
      'Police Station',
      'থানা',
      lang
    );
    if (psErr) errs[`${prefix}_police_station`] = psErr;

    const distErr = validateAddressTextField(
      addr.district || '',
      'District',
      'জিলা',
      lang
    );
    if (distErr) errs[`${prefix}_district`] = distErr;

    const stateErr = validateAddressTextField(
      addr.state || '',
      'State',
      'ৰাজ্য',
      lang
    );
    if (stateErr) errs[`${prefix}_state`] = stateErr;

    const pinErr = validateOptionalPinCode(addr.pin_code, lang);
    if (pinErr) errs[`${prefix}_pin_code`] = pinErr;
  };

  const validateStep = (step: number): Record<string, string> => {
    const errs: Record<string, string> = {};

    if (step === 1) {
      if (!draft.classId || !selectedClass) {
        errs.classId =
          lang === 'as'
            ? 'অনুগ্ৰহ কৰি এটা মুকলি শ্ৰেণী বাছনি কৰক।'
            : 'Please select an open class to apply for.';
      } else if (selectedClass.requiresStream && !draft.stream) {
        errs.stream =
          lang === 'as'
            ? 'অনুগ্ৰহ কৰি শাখা বাছনি কৰক।'
            : 'Please select a stream for Higher Secondary admission.';
      }
    }

    if (step === 2) {
      if (draft.studentName.trim().length < 2) {
        errs.studentName =
          lang === 'as'
            ? 'ছাত্ৰ-ছাত্ৰীৰ সম্পূৰ্ণ নাম লিখক।'
            : 'Please enter the student’s full name.';
      }
      if (!draft.gender) {
        errs.gender =
          lang === 'as' ? 'লিংগ বাছনি কৰক।' : 'Please select gender.';
      }
      if (!draft.dob) {
        errs.dob =
          lang === 'as' ? 'জন্মৰ তাৰিখ দিয়ক।' : 'Please enter date of birth.';
      } else if (new Date(draft.dob) > new Date()) {
        errs.dob =
          lang === 'as'
            ? 'জন্মৰ তাৰিখ ভৱিষ্যতৰ হ’ব নোৱাৰে।'
            : 'Date of birth cannot be in the future.';
      }
      if (!draft.nationality.trim()) {
        errs.nationality =
          lang === 'as' ? 'জাতীয়তা লিখক।' : 'Please enter nationality.';
      }
      if (!draft.photo) {
        errs.photo =
          lang === 'as'
            ? 'পাছপ’ৰ্ট আকাৰৰ ফটো আপলোড কৰক (সৰ্বাধিক ১০০ KB)।'
            : 'Please upload a passport photograph (max 100 KB).';
      }
    }

    if (step === 3) {
      if (draft.fatherName.trim().length < 2) {
        errs.fatherName =
          lang === 'as' ? 'পিতৃৰ নাম লিখক।' : 'Please enter father’s name.';
      }
      const cleanMobile = sanitizeMobile(draft.fatherMobile);
      if (cleanMobile.length !== 10 || !/^[6-9]\d{9}$/.test(cleanMobile)) {
        errs.fatherMobile =
          lang === 'as'
            ? 'বৈধ ১০টা সংখ্যাৰ ম’বাইল নম্বৰ লিখক।'
            : 'Please enter a valid 10-digit Indian mobile number.';
      }
      if (draft.motherName.trim().length < 2) {
        errs.motherName =
          lang === 'as' ? 'মাতৃৰ নাম লিখক।' : 'Please enter mother’s name.';
      }
      if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        errs.email =
          lang === 'as' ? 'বৈধ ইমেইল ঠিকনা লিখক।' : 'Please enter a valid email address.';
      }
      if (
        draft.alternateMobile.trim() &&
        sanitizeMobile(draft.alternateMobile).length !== 10
      ) {
        errs.alternateMobile =
          lang === 'as'
            ? 'বিকল্প নম্বৰ ১০টা সংখ্যাৰ হ’ব লাগিব।'
            : 'Alternate mobile must be 10 digits.';
      }
    }

    if (step === 4) {
      validateAddressBlock(draft.current_address, 'cur', errs);
      if (!draft.sameAsCurrent) {
        validateAddressBlock(draft.permanent_address, 'perm', errs);
      }
    }

    if (step === 5 && config) {
      for (const reqDoc of config.requiredDocuments) {
        if (reqDoc.required && !draft.documents[reqDoc.id]) {
          errs[`doc_${reqDoc.id}`] =
            lang === 'as'
              ? `${reqDoc.labelAs} আপলোড কৰাটো বাধ্যতামূলক।`
              : `${reqDoc.labelEn} is required.`;
        }
      }
    }

    if (step === 6) {
      if (!draft.declarationAccepted) {
        errs.declaration =
          lang === 'as'
            ? 'ঘোষণাপত্ৰত সন্মতি দিয়ক।'
            : 'Please accept the declaration checkbox.';
      }
      if (!captchaToken) {
        errs.captcha =
          lang === 'as'
            ? 'অনুগ্ৰহ কৰি সত্যাপন সম্পূৰ্ণ কৰক।'
            : 'Please complete the human verification checkbox.';
      }
    }

    return errs;
  };

  const handleNext = async () => {
    const errs = validateStep(draft.step);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (draft.step === 3) {
      const blocked = await runDuplicateCheck('parents_step');
      if (blocked) return;
    }

    // Trim address inputs cleanly when advancing from Step 4
    if (draft.step === 4) {
      const cleanCur = normalizeStructuredAddress(draft.current_address);
      const cleanPerm = draft.sameAsCurrent
        ? { ...cleanCur }
        : normalizeStructuredAddress(draft.permanent_address);
      setDraft((prev) => ({
        ...prev,
        current_address: { ...cleanCur, pin_code: cleanCur.pin_code || '' },
        permanent_address: { ...cleanPerm, pin_code: cleanPerm.pin_code || '' },
        step: 5,
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setDraft((prev) => ({ ...prev, step: Math.min(6, prev.step + 1) }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setFieldErrors({});
    setDraft((prev) => ({ ...prev, step: Math.max(1, prev.step - 1) }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToStep = (step: number) => {
    setFieldErrors({});
    setDraft((prev) => ({ ...prev, step }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !config) return;
    setFileBusyId('photo');
    clearFieldError('photo');
    try {
      const prepared = await preparePassportPhoto(file, config.fileLimits.photoMaxBytes);
      patchDraft({ photo: prepared });
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        photo:
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'ফটো প্ৰক্ৰিয়াকৰণ কৰিব পৰা নগ’ল।'
              : 'Unable to process photo.',
      }));
    } finally {
      setFileBusyId(null);
    }
  };

  const handleDocUpload = async (
    docId: string,
    allowPdf: boolean,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !config) return;
    setFileBusyId(docId);
    clearFieldError(`doc_${docId}`);
    try {
      const prepared = await prepareAdmissionDocument(
        file,
        docId,
        allowPdf,
        config.fileLimits.imageMaxBytes,
        config.fileLimits.pdfMaxBytes
      );
      patchDraft({
        documents: {
          ...draft.documents,
          [docId]: prepared,
        },
      });
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        [`doc_${docId}`]:
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'নথিপত্ৰ প্ৰক্ৰিয়াকৰণ কৰিব পৰা নগ’ল।'
              : 'Unable to process document.',
      }));
    } finally {
      setFileBusyId(null);
    }
  };

  const removeDoc = (docId: string) => {
    const next = { ...draft.documents };
    delete next[docId];
    patchDraft({ documents: next });
  };

  const handleResetDraft = () => {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore
    }
    setDraft(createInitialDraft());
    setFieldErrors({});
    setCaptchaToken(null);
    setDuplicateMatch(null);
    setDupRequiresCaptcha(false);
    setDupCaptchaToken(null);
    setDuplicateCheckError(null);
    setDraftRestoredBanner(false);
    setIsDirty(false);
  };

  const handleGuardedNavigate = (path: string) => {
    if (isDirty && !submittedRef.current) {
      setShowLeavePrompt(path);
      return;
    }
    navigate(path);
  };

  const handleSubmit = async () => {
    if (
      submitLockRef.current ||
      submitting ||
      checkingDuplicate ||
      duplicateMatch ||
      successModalRecord ||
      !config ||
      !selectedClass
    ) {
      return;
    }

    // Validate all steps before submitting
    for (let s = 1; s <= 6; s++) {
      const stepErrs = validateStep(s);
      if (Object.keys(stepErrs).length > 0) {
        setFieldErrors(stepErrs);
        if (s !== 6) {
          setDraft((prev) => ({ ...prev, step: s }));
        }
        return;
      }
    }

    if (!draft.photo || !draft.gender || !captchaToken) return;

    const cleanCurrent = normalizeStructuredAddress(draft.current_address);
    const cleanPermanent = draft.sameAsCurrent
      ? { ...cleanCurrent }
      : normalizeStructuredAddress(draft.permanent_address);

    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitApplication({
        session: config.session,
        classId: selectedClass.id,
        className: selectedClass.name || selectedClass.nameEn,
        stream: selectedClass.requiresStream ? draft.stream : undefined,
        studentName: draft.studentName,
        gender: draft.gender,
        dob: draft.dob,
        bloodGroup: draft.bloodGroup || undefined,
        religion: draft.religion || undefined,
        category: draft.category || undefined,
        nationality: draft.nationality,
        photo: draft.photo,
        fatherName: draft.fatherName,
        fatherOccupation: draft.fatherOccupation || undefined,
        fatherMobile: sanitizeMobile(draft.fatherMobile),
        motherName: draft.motherName,
        motherOccupation: draft.motherOccupation || undefined,
        guardianName: draft.guardianName || undefined,
        email: draft.email || undefined,
        alternateMobile: sanitizeMobile(draft.alternateMobile) || undefined,
        current_address: cleanCurrent,
        permanent_address: cleanPermanent,
        sameAsCurrent: draft.sameAsCurrent,
        currentAddress: formatStructuredAddress(cleanCurrent),
        permanentAddress: formatStructuredAddress(cleanPermanent),
        pinCode: cleanCurrent.pin_code,
        district: cleanCurrent.district,
        state: cleanCurrent.state,
        previousSchoolName: draft.previousSchoolName || undefined,
        previousClass: draft.previousClass || undefined,
        tcNumber: draft.tcNumber || undefined,
        documents: Object.values(draft.documents),
        declarationAccepted: true,
        captchaToken,
      });

      if (!res?.applicationNo) {
        throw new Error(
          lang === 'as'
            ? 'চাৰ্ভাৰৰ পৰা নিশ্চিত আবেদন নম্বৰ পোৱা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Server did not return a confirmed application number. Please retry.'
        );
      }

      submittedRef.current = true;
      setIsDirty(false);
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }
      setSuccessModalRecord(res.acknowledgement);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'আবেদন দাখিল কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to submit application. Please retry.';
      setSubmitError(msg);
      if (msg.toLowerCase().includes('already been submitted')) {
        void runDuplicateCheck('review_step', captchaToken);
      }
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  if (loadingConfig) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-10 h-10 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-600">
          {lang === 'as' ? 'প্ৰ-পত্ৰ লোড হৈ আছে...' : 'Loading application form...'}
        </p>
      </div>
    );
  }

  if (configError || !config) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div
          className="rounded-2xl bg-white border border-red-200 p-8 text-center space-y-4"
          role="alert"
        >
          <AlertCircle className="w-9 h-9 text-red-600 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
            {lang === 'as' ? 'প্ৰ-পত্ৰ উপলব্ধ নহয়' : 'Unable to Load Application Form'}
          </h1>
          <p className="text-sm text-slate-600">{configError}</p>
          <button
            type="button"
            onClick={() => navigate('/admission')}
            className="btn-pro btn-pro-navy px-5 py-2.5 text-sm"
          >
            {lang === 'as' ? 'নামভৰ্তি পৃষ্ঠালৈ যাওক' : 'Back to Admission Page'}
          </button>
        </div>
      </div>
    );
  }

  if (config.status !== 'Open' || openClasses.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="card-gradient-static card-theme-navy bg-white p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center mx-auto">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
            {lang === 'as' ? 'নামভৰ্তি বৰ্তমান বন্ধ আছে' : 'Admissions Are Currently Closed'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            {lang === 'as' ? config.closedMessageAs : config.closedMessageEn}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/admission')}
              className="btn-pro btn-pro-gold px-5 py-2.5 text-sm"
            >
              {lang === 'as' ? 'নামভৰ্তি পৃষ্ঠা' : 'Admission Page'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/admission/track')}
              className="btn-pro btn-pro-navy px-5 py-2.5 text-sm"
            >
              {lang === 'as' ? 'আবেদন ট্ৰেক কৰক' : 'Track Application'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round((draft.step / 6) * 100);

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 text-[15px]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Banner */}
        <div className="card-gradient-static card-theme-gold bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
              {lang === 'as'
                ? `শিক্ষাবৰ্ষ ${config.session}`
                : `Session ${config.session}`}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A] mt-0.5">
              {lang === 'as'
                ? 'অনলাইন নামভৰ্তি আবেদন পত্ৰ'
                : 'Online Admission Application'}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {lang === 'as'
                ? config.schoolNameAs
                : `${config.schoolNameEn}${config.schoolPlaceSuffix}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGuardedNavigate('/admission')}
            className="inline-flex items-center gap-2 self-start sm:self-center px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'as' ? 'উভতি যাওক' : 'Back'}</span>
          </button>
        </div>

        {/* Restored Draft Notice */}
        {draftRestoredBanner && (
          <div className="rounded-xl bg-[#FEF9E7] border border-[#C9A227]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#0B1F4A]">
            <span>
              {lang === 'as'
                ? 'আপোনাৰ আগতে সংৰক্ষিত খচৰা পুনৰুদ্ধাৰ কৰা হৈছে।'
                : 'Your saved draft has been restored automatically.'}
            </span>
            <button
              type="button"
              onClick={handleResetDraft}
              className="text-xs font-bold text-red-700 hover:underline"
            >
              {lang === 'as' ? 'খচৰা মচি নতুনকৈ আৰম্ভ কৰক' : 'Clear draft & start fresh'}
            </button>
          </div>
        )}

        {/* Progress Bar */}
        <nav
          aria-label={lang === 'as' ? 'আবেদনৰ অগ্ৰগতি' : 'Application progress'}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? `পদক্ষেপ ${draft.step} / ৬: ${STEP_LABELS[draft.step - 1].as}`
                : `Step ${draft.step} of 6: ${STEP_LABELS[draft.step - 1].en}`}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-[#9A7A16]">
              {progressPct}%
            </span>
          </div>
          <div
            className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-gradient-to-r from-[#0B1F4A] to-[#C9A227] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
            {STEP_LABELS.map((item) => {
              const done = draft.step > item.step;
              const current = draft.step === item.step;
              return (
                <li key={item.step}>
                  <button
                    type="button"
                    disabled={item.step > draft.step}
                    onClick={() => item.step < draft.step && jumpToStep(item.step)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:cursor-default ${
                      current
                        ? 'bg-[#0B1F4A] text-white'
                        : done
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <span className="font-mono-tabular">{item.step}.</span>
                    <span className="truncate">
                      {lang === 'as' ? item.as : item.en}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Form Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-8 space-y-6">
          {/* STEP 1: CLASS */}
          {draft.step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                  {lang === 'as' ? '১. শ্ৰেণী বাছনি কৰক' : 'Step 1: Select Class'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'as'
                    ? 'কেৱল নামভৰ্তি মুকলি থকা শ্ৰেণীসমূহহে তলত দেখুওৱা হৈছে।'
                    : 'Only classes currently open for admission are listed below.'}
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="adm-class"
                  className="block text-sm font-semibold text-[#0B1F4A]"
                >
                  {lang === 'as' ? 'আবেদন কৰা শ্ৰেণী *' : 'Applied Class *'}
                </label>
                <select
                  id="adm-class"
                  value={draft.classId}
                  onChange={(e) => {
                    patchDraft({ classId: e.target.value, stream: '' });
                    clearFieldError('classId');
                    clearFieldError('stream');
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:border-[#0B1F4A]"
                >
                  <option value="">
                    {lang === 'as' ? '-- শ্ৰেণী বাছনি কৰক --' : '-- Select a Class --'}
                  </option>
                  {dropdownClasses.map((cls) => {
                    const clsLabel = lang === 'as' ? cls.nameAs : cls.name || cls.nameEn;
                    if (cls.seatsFull) {
                      return (
                        <option key={cls.id} value="" disabled>
                          {clsLabel} ({lang === 'as' ? 'নামভৰ্তি বন্ধ' : 'Admission closed'})
                        </option>
                      );
                    }
                    return (
                      <option key={cls.id} value={cls.id}>
                        {clsLabel}
                      </option>
                    );
                  })}
                </select>
                {fieldErrors.classId && (
                  <p className="text-sm text-red-700 font-medium" role="alert">
                    {fieldErrors.classId}
                  </p>
                )}
              </div>

              {selectedClass?.requiresStream && selectedClass.streams?.length ? (
                <div className="space-y-2">
                  <label
                    htmlFor="adm-stream"
                    className="block text-sm font-semibold text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'শাখা *' : 'Stream *'}
                  </label>
                  <select
                    id="adm-stream"
                    value={draft.stream}
                    onChange={(e) => {
                      patchDraft({ stream: e.target.value });
                      clearFieldError('stream');
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:border-[#0B1F4A]"
                  >
                    <option value="">
                      {lang === 'as' ? '-- শাখা বাছনি কৰক --' : '-- Select Stream --'}
                    </option>
                    {selectedClass.streams.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.stream && (
                    <p className="text-sm text-red-700 font-medium" role="alert">
                      {fieldErrors.stream}
                    </p>
                  )}
                </div>
              ) : null}

              {selectedClass && (
                <div key={selectedClass.id} className="space-y-2.5 fee-card-fade-in">
                  <YearlyFeeCard
                    lang={lang}
                    classNameEn={selectedClass.name || selectedClass.nameEn}
                    classNameAs={selectedClass.nameAs}
                    session={config.session}
                    status={effectiveFeeStatus}
                    fee={activeYearlyFee}
                    onRetry={() => setFeeRetryNonce((n) => n + 1)}
                  />

                  <p className="text-sm text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 px-0.5">
                    <span>
                      {lang === 'as' ? 'পৰ্যায়: ' : 'Stage: '}
                      {lang === 'as' ? selectedClass.stageAs : selectedClass.stageEn}
                    </span>
                    {typeof selectedClass.minAgeYears === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'as' ? 'সাধাৰণ বয়সৰ সীমা: ' : 'Suggested Age Range: '}
                          {selectedClass.minAgeYears}–{selectedClass.maxAgeYears}{' '}
                          {lang === 'as' ? 'বছৰ' : 'years'}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: STUDENT DETAILS */}
          {draft.step === 2 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as'
                  ? '২. ছাত্ৰ-ছাত্ৰীৰ বিৱৰণ'
                  : 'Step 2: Student Particulars'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="student-name"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ সম্পূৰ্ণ নাম *' : 'Student Full Name *'}
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    value={draft.studentName}
                    onChange={(e) => {
                      patchDraft({ studentName: e.target.value });
                      clearFieldError('studentName');
                    }}
                    placeholder={
                      lang === 'as'
                        ? 'জন্ম প্ৰমাণপত্ৰ / TC অনুসৰি'
                        : 'As per Birth Certificate / TC'
                    }
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.studentName && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.studentName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-gender"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'লিংগ *' : 'Gender *'}
                  </label>
                  <select
                    id="student-gender"
                    value={draft.gender}
                    onChange={(e) => {
                      patchDraft({
                        gender: e.target.value as AdmissionDraftData['gender'],
                      });
                      clearFieldError('gender');
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  >
                    <option value="">{lang === 'as' ? 'বাছনি কৰক' : 'Select'}</option>
                    <option value="Male">{lang === 'as' ? 'পুৰুষ' : 'Male'}</option>
                    <option value="Female">{lang === 'as' ? 'মহিলা' : 'Female'}</option>
                    <option value="Other">{lang === 'as' ? 'অন্যান্য' : 'Other'}</option>
                  </select>
                  {fieldErrors.gender && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.gender}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-dob"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'জন্মৰ তাৰিখ *' : 'Date of Birth *'}
                  </label>
                  <input
                    id="student-dob"
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={draft.dob}
                    onChange={(e) => {
                      patchDraft({ dob: e.target.value });
                      clearFieldError('dob');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.dob && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.dob}
                    </p>
                  )}
                  {ageHint && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                      {ageHint}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-blood"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'তেজৰ গ্ৰুপ' : 'Blood Group'}
                  </label>
                  <select
                    id="student-blood"
                    value={draft.bloodGroup}
                    onChange={(e) => patchDraft({ bloodGroup: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  >
                    <option value="">{lang === 'as' ? 'বাছনি কৰক' : 'Optional'}</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="student-religion"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'ধৰ্ম' : 'Religion'}
                  </label>
                  <input
                    id="student-religion"
                    type="text"
                    value={draft.religion}
                    onChange={(e) => patchDraft({ religion: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-category"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'শ্ৰেণীবিভাগ' : 'Category'}
                  </label>
                  <select
                    id="student-category"
                    value={draft.category}
                    onChange={(e) =>
                      patchDraft({
                        category: e.target.value as AdmissionDraftData['category'],
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  >
                    <option value="">{lang === 'as' ? 'বাছনি কৰক' : 'Optional'}</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="student-nationality"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'জাতীয়তা *' : 'Nationality *'}
                  </label>
                  <input
                    id="student-nationality"
                    type="text"
                    value={draft.nationality}
                    onChange={(e) => {
                      patchDraft({ nationality: e.target.value });
                      clearFieldError('nationality');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.nationality && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.nationality}
                    </p>
                  )}
                </div>
              </div>

              {/* Passport Photo Upload */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFE] p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="passport-photo"
                      className="block text-sm font-bold text-[#0B1F4A]"
                    >
                      {lang === 'as'
                        ? 'পাছপ’ৰ্ট আকাৰৰ ফটো *'
                        : 'Passport Photograph *'}
                    </label>
                    <p className="text-xs text-slate-600">
                      {lang === 'as'
                        ? 'JPG, PNG বা WebP (স্বয়ংক্ৰিয়ভাৱে ১০০ KB ৰ ভিতৰত সংকোচন কৰা হ’ব)'
                        : 'JPG, PNG, or WebP. Auto-compressed client-side to max 100 KB.'}
                    </p>
                  </div>

                  {draft.photo && (
                    <div className="flex items-center gap-3">
                      <img
                        src={draft.photo.dataUrl}
                        alt={lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ পাছপ’ৰ্ট ফটো' : 'Student passport preview'}
                        className="w-20 h-24 object-cover rounded-lg border-2 border-[#0B1F4A]/20 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => patchDraft({ photo: null })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'as' ? 'আঁতৰাওক' : 'Remove'}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="passport-photo"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#071535] cursor-pointer focus-within:ring-2 focus-within:ring-[#C9A227]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {fileBusyId === 'photo'
                        ? lang === 'as'
                          ? 'সংকোচন হৈ আছে...'
                          : 'Compressing...'
                        : draft.photo
                          ? lang === 'as'
                            ? 'ফটো সলনি কৰক'
                            : 'Replace Photo'
                          : lang === 'as'
                            ? 'ফটো বাছনি কৰক'
                            : 'Choose Photo'}
                    </span>
                    <input
                      id="passport-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      disabled={fileBusyId === 'photo'}
                      className="sr-only"
                    />
                  </label>
                  {draft.photo && (
                    <span className="text-xs font-medium text-emerald-700">
                      {draft.photo.fileName} ({formatFileSize(draft.photo.sizeBytes)})
                    </span>
                  )}
                </div>

                {fieldErrors.photo && (
                  <p className="text-sm text-red-700 font-medium" role="alert">
                    {fieldErrors.photo}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: PARENTS / GUARDIAN */}
          {draft.step === 3 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as'
                  ? '৩. পিতৃ-মাতৃ / অভিভাৱকৰ বিৱৰণ'
                  : 'Step 3: Parents & Guardian Details'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="father-name"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'পিতৃৰ নাম *' : 'Father’s Name *'}
                  </label>
                  <input
                    id="father-name"
                    type="text"
                    value={draft.fatherName}
                    onChange={(e) => {
                      patchDraft({ fatherName: e.target.value });
                      clearFieldError('fatherName');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.fatherName && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.fatherName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="father-occ"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'পিতৃৰ বৃত্তি' : 'Father’s Occupation'}
                  </label>
                  <input
                    id="father-occ"
                    type="text"
                    value={draft.fatherOccupation}
                    onChange={(e) => patchDraft({ fatherOccupation: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="father-mobile"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as'
                      ? 'পঞ্জীয়নভুক্ত ম’বাইল নম্বৰ (১০টা সংখ্যা) *'
                      : 'Father’s Mobile Number (10 digits) *'}
                  </label>
                  <input
                    id="father-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder={lang === 'as' ? '১০টা সংখ্যাৰ ম’বাইল' : '10-digit mobile'}
                    value={draft.fatherMobile}
                    onChange={(e) => {
                      patchDraft({ fatherMobile: e.target.value.replace(/\D/g, '').slice(0, 10) });
                      clearFieldError('fatherMobile');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    {lang === 'as'
                      ? 'আবেদন ট্ৰেক কৰিবলৈ এই নম্বৰটো ব্যৱহাৰ হ’ব।'
                      : 'Used to track your application status later.'}
                  </p>
                  {fieldErrors.fatherMobile && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.fatherMobile}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="alt-mobile"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'বিকল্প ম’বাইল নম্বৰ' : 'Alternate Mobile (Optional)'}
                  </label>
                  <input
                    id="alt-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder={lang === 'as' ? '১০টা সংখ্যাৰ ম’বাইল' : '10-digit mobile'}
                    value={draft.alternateMobile}
                    onChange={(e) => {
                      patchDraft({
                        alternateMobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                      });
                      clearFieldError('alternateMobile');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.alternateMobile && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.alternateMobile}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="mother-name"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'মাতৃৰ নাম *' : 'Mother’s Name *'}
                  </label>
                  <input
                    id="mother-name"
                    type="text"
                    value={draft.motherName}
                    onChange={(e) => {
                      patchDraft({ motherName: e.target.value });
                      clearFieldError('motherName');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.motherName && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.motherName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="mother-occ"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'মাতৃৰ বৃত্তি' : 'Mother’s Occupation'}
                  </label>
                  <input
                    id="mother-occ"
                    type="text"
                    value={draft.motherOccupation}
                    onChange={(e) => patchDraft({ motherOccupation: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardian-name"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as'
                      ? 'স্থানীয় অভিভাৱক (ঐচ্ছিক)'
                      : 'Local Guardian Name (Optional)'}
                  </label>
                  <input
                    id="guardian-name"
                    type="text"
                    value={draft.guardianName}
                    onChange={(e) => patchDraft({ guardianName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="parent-email"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'ইমেইল (ঐচ্ছিক)' : 'Email Address (Optional)'}
                  </label>
                  <input
                    id="parent-email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => {
                      patchDraft({ email: e.target.value });
                      clearFieldError('email');
                    }}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {fieldErrors.email && (
                    <p className="text-sm text-red-700 mt-1" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Duplicate check CAPTCHA prompt when rate threshold reached */}
              {dupRequiresCaptcha && (
                <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50/70 p-4">
                  <p className="text-sm font-semibold text-[#0B1F4A]">
                    {lang === 'as'
                      ? 'আগবাঢ়িবলৈ অনুগ্ৰহ কৰি তলৰ সত্যাপন সম্পূৰ্ণ কৰক।'
                      : 'Please complete verification to continue checking your application details.'}
                  </p>
                  <CaptchaBox
                    verified={Boolean(dupCaptchaToken)}
                    onVerifyChange={(tok) => {
                      setDupCaptchaToken(tok);
                      if (tok) {
                        void runDuplicateCheck('parents_step', tok);
                      }
                    }}
                    lang={lang}
                  />
                </div>
              )}

              {duplicateCheckError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 font-medium"
                  role="alert"
                >
                  {duplicateCheckError}
                </div>
              )}

              {duplicateMatch && (
                <div
                  className="rounded-2xl border-2 border-red-300 bg-gradient-to-br from-red-50 via-amber-50/90 to-amber-50 p-5 space-y-4 text-sm text-red-950"
                  role="alert"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-red-900">
                        {lang === 'as'
                          ? 'আবেদন ইতিমধ্যে দাখিল কৰা হৈছে'
                          : 'Application already exists'}
                      </h3>
                      <p className="text-red-900/90">
                        {lang === 'as'
                          ? 'এই ছাত্ৰ-ছাত্ৰীৰ বাবে ইতিমধ্যে এখন আবেদন দাখিল কৰা হৈছে। দ্বিতীয়বাৰ আবেদন দাখিল কৰিব নোৱাৰিব।'
                          : 'An application for this student has already been submitted. A second application cannot be submitted.'}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 rounded-xl bg-white/85 border border-red-200/80 p-3.5 text-xs sm:text-sm">
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'আবেদন নম্বৰ' : 'Application No.'}
                      </dt>
                      <dd className="font-mono-tabular font-bold text-[#0B1F4A]">
                        {duplicateMatch.applicationNo}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ নাম' : 'Student Name'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {duplicateMatch.studentName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'শ্ৰেণী' : 'Class'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {normalizeAdmissionClassName(duplicateMatch.className)} (
                        {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} {duplicateMatch.session})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'দাখিলৰ তাৰিখ' : 'Date submitted'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {formatFeeUpdatedDate(duplicateMatch.submittedAt) || duplicateMatch.submittedAt}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/admission/track?appNo=${encodeURIComponent(
                            duplicateMatch.applicationNo
                          )}`
                        )
                      }
                      className="btn-pro btn-pro-navy px-4 py-2 text-xs sm:text-sm"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'as' ? 'এই আবেদন ট্ৰেক কৰক' : 'Track this application'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateMatch(null);
                        setDuplicateCheckError(null);
                        jumpToStep(2);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'as' ? 'তথ্য সম্পাদনা কৰক' : 'Edit details'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/contact')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4A] hover:bg-amber-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'as'
                          ? 'বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক'
                          : 'Contact school office'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: ADDRESS DETAILS (STRUCTURED) */}
          {draft.step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? '৪. ঠিকনাৰ বিৱৰণ' : 'Step 4: Address Details'}
              </h2>

              <datalist id="admission-district-suggestions">
                {(config.districtSuggestions || []).map((dist) => (
                  <option key={dist} value={dist} />
                ))}
              </datalist>

              {/* CURRENT ADDRESS CARD */}
              <div className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs">
                <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#1B428A] to-[#C9A227]" />
                <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
                  <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#0B1F4A]">
                    {lang === 'as' ? 'বৰ্তমানৰ ঠিকনা' : 'Current Address'}
                  </h3>
                </div>
                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="cur-village"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as'
                        ? 'গাঁও / চহৰ / ৱাৰ্ড *'
                        : 'Village / Town / Ward *'}
                    </label>
                    <input
                      id="cur-village"
                      type="text"
                      maxLength={80}
                      value={draft.current_address.village}
                      onChange={(e) =>
                        updateAddressField('current_address', 'village', e.target.value)
                      }
                      placeholder={
                        lang === 'as' ? 'যেনে: বহাকাটি' : 'e.g. Bahakati'
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {fieldErrors.cur_village && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_village}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cur-po"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'ডাকঘৰ *' : 'Post Office *'}
                    </label>
                    <input
                      id="cur-po"
                      type="text"
                      maxLength={80}
                      value={draft.current_address.post_office}
                      onChange={(e) =>
                        updateAddressField('current_address', 'post_office', e.target.value)
                      }
                      placeholder={
                        lang === 'as' ? 'যেনে: পাগলাহাট' : 'e.g. Paglahat'
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {fieldErrors.cur_post_office && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_post_office}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cur-ps"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'থানা *' : 'Police Station *'}
                    </label>
                    <input
                      id="cur-ps"
                      type="text"
                      maxLength={80}
                      value={draft.current_address.police_station}
                      onChange={(e) =>
                        updateAddressField('current_address', 'police_station', e.target.value)
                      }
                      placeholder={
                        lang === 'as' ? 'যেনে: তামাৰহাট' : 'e.g. Tamarhat'
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {fieldErrors.cur_police_station && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_police_station}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cur-district"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'জিলা *' : 'District *'}
                    </label>
                    <input
                      id="cur-district"
                      type="text"
                      list="admission-district-suggestions"
                      maxLength={80}
                      value={draft.current_address.district}
                      onChange={(e) =>
                        updateAddressField('current_address', 'district', e.target.value)
                      }
                      placeholder={lang === 'as' ? 'যেনে: ধুবুৰী' : 'e.g. Dhubri'}
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {fieldErrors.cur_district && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_district}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cur-state"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'ৰাজ্য *' : 'State *'}
                    </label>
                    <select
                      id="cur-state"
                      value={draft.current_address.state}
                      onChange={(e) =>
                        updateAddressField('current_address', 'state', e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    >
                      {INDIAN_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.cur_state && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_state}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cur-pin"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'পিন কোড' : 'PIN Code'}
                    </label>
                    <input
                      id="cur-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder={
                        lang === 'as' ? '৬-টা সংখ্যাৰ পিন কোড (ঐচ্ছিক)' : '6-digit PIN code (optional)'
                      }
                      value={draft.current_address.pin_code || ''}
                      onChange={(e) =>
                        updateAddressField(
                          'current_address',
                          'pin_code',
                          e.target.value.replace(/\s+/g, '').slice(0, 6)
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {fieldErrors.cur_pin_code && (
                      <p className="text-sm text-red-700 mt-1" role="alert">
                        {fieldErrors.cur_pin_code}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* SAME AS CURRENT CHECKBOX */}
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#0B1F4A] cursor-pointer px-1">
                <input
                  type="checkbox"
                  checked={draft.sameAsCurrent}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    patchDraft({
                      sameAsCurrent: checked,
                      permanent_address: checked
                        ? { ...draft.current_address }
                        : draft.permanent_address,
                    });
                    if (checked) {
                      setFieldErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.perm_village;
                        delete copy.perm_post_office;
                        delete copy.perm_police_station;
                        delete copy.perm_district;
                        delete copy.perm_state;
                        delete copy.perm_pin_code;
                        return copy;
                      });
                    }
                  }}
                  className="w-4 h-4 rounded border-slate-400 text-[#0B1F4A] focus:ring-2 focus:ring-[#C9A227]"
                />
                <span>
                  {lang === 'as'
                    ? 'স্থায়ী ঠিকনা বৰ্তমানৰ ঠিকনাৰ সৈতে একে'
                    : 'Permanent address is same as current address'}
                </span>
              </label>

              {/* PERMANENT ADDRESS CARD (HIDDEN WHEN CHECKED) */}
              {!draft.sameAsCurrent && (
                <div className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs">
                  <div className="h-[3px] bg-gradient-to-r from-[#C9A227] via-[#1B428A] to-[#0B1F4A]" />
                  <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
                    <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#0B1F4A]">
                      {lang === 'as' ? 'স্থায়ী ঠিকনা' : 'Permanent Address'}
                    </h3>
                  </div>
                  <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="perm-village"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as'
                          ? 'গাঁও / চহৰ / ৱাৰ্ড *'
                          : 'Village / Town / Ward *'}
                      </label>
                      <input
                        id="perm-village"
                        type="text"
                        maxLength={80}
                        value={draft.permanent_address.village}
                        onChange={(e) =>
                          updateAddressField('permanent_address', 'village', e.target.value)
                        }
                        placeholder={lang === 'as' ? 'যেনে: বহাকাটি' : 'e.g. Bahakati'}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      />
                      {fieldErrors.perm_village && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_village}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="perm-po"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as' ? 'ডাকঘৰ *' : 'Post Office *'}
                      </label>
                      <input
                        id="perm-po"
                        type="text"
                        maxLength={80}
                        value={draft.permanent_address.post_office}
                        onChange={(e) =>
                          updateAddressField('permanent_address', 'post_office', e.target.value)
                        }
                        placeholder={lang === 'as' ? 'যেনে: পাগলাহাট' : 'e.g. Paglahat'}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      />
                      {fieldErrors.perm_post_office && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_post_office}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="perm-ps"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as' ? 'থানা *' : 'Police Station *'}
                      </label>
                      <input
                        id="perm-ps"
                        type="text"
                        maxLength={80}
                        value={draft.permanent_address.police_station}
                        onChange={(e) =>
                          updateAddressField(
                            'permanent_address',
                            'police_station',
                            e.target.value
                          )
                        }
                        placeholder={lang === 'as' ? 'যেনে: তামাৰহাট' : 'e.g. Tamarhat'}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      />
                      {fieldErrors.perm_police_station && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_police_station}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="perm-district"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as' ? 'জিলা *' : 'District *'}
                      </label>
                      <input
                        id="perm-district"
                        type="text"
                        list="admission-district-suggestions"
                        maxLength={80}
                        value={draft.permanent_address.district}
                        onChange={(e) =>
                          updateAddressField('permanent_address', 'district', e.target.value)
                        }
                        placeholder={lang === 'as' ? 'যেনে: ধুবুৰী' : 'e.g. Dhubri'}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      />
                      {fieldErrors.perm_district && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_district}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="perm-state"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as' ? 'ৰাজ্য *' : 'State *'}
                      </label>
                      <select
                        id="perm-state"
                        value={draft.permanent_address.state}
                        onChange={(e) =>
                          updateAddressField('permanent_address', 'state', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      >
                        {INDIAN_STATES_AND_UTS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.perm_state && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_state}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="perm-pin"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                      >
                        {lang === 'as' ? 'পিন কোড' : 'PIN Code'}
                      </label>
                      <input
                        id="perm-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={
                        lang === 'as' ? '৬-টা সংখ্যাৰ পিন কোড (ঐচ্ছিক)' : '6-digit PIN code (optional)'
                      }
                        value={draft.permanent_address.pin_code || ''}
                        onChange={(e) =>
                          updateAddressField(
                            'permanent_address',
                            'pin_code',
                            e.target.value.replace(/\s+/g, '').slice(0, 6)
                          )
                        }
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                      />
                      {fieldErrors.perm_pin_code && (
                        <p className="text-sm text-red-700 mt-1" role="alert">
                          {fieldErrors.perm_pin_code}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: PREVIOUS SCHOOL & DOCUMENTS */}
          {draft.step === 5 && (
            <div className="space-y-6">
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                  {lang === 'as'
                    ? '৫. পূৰ্বৰ বিদ্যালয় আৰু নথিপত্ৰ'
                    : 'Step 5: Previous School & Documents'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prev-school"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as'
                        ? 'পূৰ্বৰ বিদ্যালয়ৰ নাম (প্ৰযোজ্য হ’লে)'
                        : 'Previous School Name (Optional)'}
                    </label>
                    <input
                      id="prev-school"
                      type="text"
                      value={draft.previousSchoolName}
                      onChange={(e) =>
                        patchDraft({ previousSchoolName: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prev-class"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'পূৰ্বৰ শ্ৰেণী' : 'Previous Class'}
                    </label>
                    <input
                      id="prev-class"
                      type="text"
                      value={draft.previousClass}
                      onChange={(e) => patchDraft({ previousClass: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tc-number"
                      className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                    >
                      {lang === 'as' ? 'TC নম্বৰ (ঐচ্ছিক)' : 'TC Number (Optional)'}
                    </label>
                    <input
                      id="tc-number"
                      type="text"
                      value={draft.tcNumber}
                      onChange={(e) => patchDraft({ tcNumber: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <h3 className="text-base font-bold text-[#0B1F4A]">
                    {lang === 'as' ? 'নথিপত্ৰ আপলোড কৰক' : 'Upload Documents'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {lang === 'as'
                      ? `ছবি স্বয়ংক্ৰিয়ভাৱে ≤ ${Math.round(config.fileLimits.imageMaxBytes / 1024)} KB লৈ সংকোচন কৰা হ’ব · PDF সৰ্বাধিক ${Math.round(config.fileLimits.pdfMaxBytes / 1024)} KB`
                      : `Images are auto-compressed to max ${Math.round(config.fileLimits.imageMaxBytes / 1024)} KB · PDFs max ${Math.round(config.fileLimits.pdfMaxBytes / 1024)} KB.`}
                  </p>
                </div>

                {config.requiredDocuments.map((doc) => {
                  const uploaded = draft.documents[doc.id];
                  const allowPdf = doc.acceptTypes.includes('pdf');
                  const errKey = `doc_${doc.id}`;
                  const isBusy = fileBusyId === doc.id;
                  const isImage = uploaded?.mimeType.startsWith('image/');

                  return (
                    <div
                      key={doc.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        fieldErrors[errKey]
                          ? 'border-red-300 bg-red-50/30'
                          : 'border-slate-200 bg-[#F8FAFE]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0B1F4A]">
                            {lang === 'as' ? doc.labelAs : doc.labelEn}{' '}
                            {doc.required && <span className="text-red-600">*</span>}
                          </p>
                          {(doc.hintEn || doc.hintAs) && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {lang === 'as' ? doc.hintAs || doc.hintEn : doc.hintEn}
                            </p>
                          )}
                        </div>
                        <span
                          className={`self-start text-xs font-bold px-2 py-0.5 rounded ${
                            doc.required
                              ? 'bg-[#0B1F4A]/10 text-[#0B1F4A]'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {doc.required
                            ? lang === 'as'
                              ? 'বাধ্যতামূলক'
                              : 'Required'
                            : lang === 'as'
                              ? 'ঐচ্ছিক'
                              : 'Optional'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label
                          htmlFor={`upload-${doc.id}`}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-[#0B1F4A] hover:border-[#C9A227] cursor-pointer"
                        >
                          <Upload className="w-4 h-4" />
                          <span>
                            {isBusy
                              ? lang === 'as'
                                ? 'প্ৰক্ৰিয়া চলি আছে...'
                                : 'Processing...'
                              : uploaded
                                ? lang === 'as'
                                  ? 'সলনি কৰক'
                                  : 'Replace File'
                                : lang === 'as'
                                  ? 'ফাইল বাছনি কৰক'
                                  : 'Upload File'}
                          </span>
                          <input
                            id={`upload-${doc.id}`}
                            type="file"
                            accept={
                              allowPdf
                                ? 'image/jpeg,image/png,image/webp,application/pdf'
                                : 'image/jpeg,image/png,image/webp'
                            }
                            onChange={(e) => void handleDocUpload(doc.id, allowPdf, e)}
                            disabled={isBusy}
                            className="sr-only"
                          />
                        </label>

                        {uploaded && (
                          <div className="flex items-center gap-2.5 bg-white border border-emerald-200 rounded-xl px-3 py-1.5">
                            {isImage ? (
                              <img
                                src={uploaded.dataUrl}
                                alt={uploaded.fileName}
                                className="w-9 h-9 rounded object-cover border border-slate-200"
                              />
                            ) : (
                              <FileText className="w-5 h-5 text-[#0B1F4A]" />
                            )}
                            <div className="text-xs min-w-0">
                              <p className="font-semibold text-emerald-800 truncate max-w-[180px]">
                                {uploaded.fileName}
                              </p>
                              <p className="text-slate-500 font-mono-tabular">
                                {formatFileSize(uploaded.sizeBytes)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeDoc(doc.id)}
                              aria-label={
                                lang === 'as'
                                  ? `${doc.labelAs || doc.labelEn} আঁতৰাওক`
                                  : `Remove ${doc.labelEn}`
                              }
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {fieldErrors[errKey] && (
                        <p className="text-sm text-red-700 font-medium" role="alert">
                          {fieldErrors[errKey]}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: REVIEW & SUBMIT */}
          {draft.step === 6 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                  {lang === 'as'
                    ? '৬. পৰ্যালোচনা আৰু দাখিল কৰক'
                    : 'Step 6: Review & Submit'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'as'
                    ? 'দাখিল কৰাৰ পূৰ্বে সকলো তথ্য সাৱধানে পৰীক্ষা কৰক।'
                    : 'Please verify all details carefully. Use Edit links to modify any section.'}
                </p>
              </div>

              {dupRequiresCaptcha && !captchaToken && !dupCaptchaToken && (
                <div
                  className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-sm font-medium text-[#0B1F4A]"
                  role="status"
                >
                  {lang === 'as'
                    ? 'আবেদন পৰীক্ষা সম্পূৰ্ণ কৰিবলৈ অনুগ্ৰহ কৰি তলৰ সত্যাপন বক্সত টিক দিয়ক।'
                    : 'Please complete the human verification checkbox below to finish checking your application details.'}
                </div>
              )}

              {duplicateCheckError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 font-medium"
                  role="alert"
                >
                  {duplicateCheckError}
                </div>
              )}

              {/* Duplicate Application Block Card */}
              {duplicateMatch && (
                <div
                  className="rounded-2xl border-2 border-red-300 bg-gradient-to-br from-red-50 via-amber-50/90 to-amber-50 p-5 space-y-4 text-sm text-red-950"
                  role="alert"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-red-900">
                        {lang === 'as'
                          ? 'আবেদন ইতিমধ্যে দাখিল কৰা হৈছে'
                          : 'Application already exists'}
                      </h3>
                      <p className="text-red-900/90">
                        {lang === 'as'
                          ? 'এই ছাত্ৰ-ছাত্ৰীৰ বাবে ইতিমধ্যে এখন আবেদন দাখিল কৰা হৈছে। দ্বিতীয়বাৰ আবেদন দাখিল কৰিব নোৱাৰিব।'
                          : 'An application for this student has already been submitted. A second application cannot be submitted.'}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 rounded-xl bg-white/85 border border-red-200/80 p-3.5 text-xs sm:text-sm">
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'আবেদন নম্বৰ' : 'Application No.'}
                      </dt>
                      <dd className="font-mono-tabular font-bold text-[#0B1F4A]">
                        {duplicateMatch.applicationNo}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ নাম' : 'Student Name'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {duplicateMatch.studentName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'শ্ৰেণী' : 'Class'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {normalizeAdmissionClassName(duplicateMatch.className)} (
                        {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} {duplicateMatch.session})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 font-medium">
                        {lang === 'as' ? 'দাখিলৰ তাৰিখ' : 'Date submitted'}
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {formatFeeUpdatedDate(duplicateMatch.submittedAt) || duplicateMatch.submittedAt}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/admission/track?appNo=${encodeURIComponent(
                            duplicateMatch.applicationNo
                          )}`
                        )
                      }
                      className="btn-pro btn-pro-navy px-4 py-2 text-xs sm:text-sm"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'as' ? 'এই আবেদন ট্ৰেক কৰক' : 'Track this application'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'as' ? 'তথ্য সম্পাদনা কৰক' : 'Edit details'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/contact')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4A] hover:bg-amber-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'as'
                          ? 'বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক'
                          : 'Contact school office'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 font-medium"
                  role="alert"
                >
                  {submitError}
                </div>
              )}

              {/* Read-only Review Sections */}
              <div className="space-y-4 text-sm">
                <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#0B1F4A]">
                      {lang === 'as' ? '১. শ্ৰেণী' : '1. Applied Class'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => jumpToStep(1)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      {lang === 'as' ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  </div>
                  <p className="text-slate-800">
                    {config.session} ·{' '}
                    <strong>
                      {selectedClass
                        ? lang === 'as'
                          ? selectedClass.nameAs
                          : selectedClass.name || selectedClass.nameEn
                        : normalizeAdmissionClassName(draft.classId)}
                    </strong>
                    {draft.stream ? ` (${draft.stream})` : ''}
                  </p>
                  {selectedClass && (
                    <div className="pt-2.5 mt-2.5 border-t border-slate-100 text-sm text-slate-700 space-y-1.5">
                      {effectiveFeeStatus === 'loading' ? (
                        <p className="text-slate-500">
                          {lang === 'as' ? 'মাচুলৰ তথ্য লোড হৈ আছে...' : 'Loading yearly fee...'}
                        </p>
                      ) : effectiveFeeStatus === 'error' ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-slate-600">
                            {lang === 'as'
                              ? 'এই মুহূৰ্তত মাচুলৰ তথ্য লোড কৰিব পৰা নগ’ল'
                              : 'Could not load the fee right now'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setFeeRetryNonce((n) => n + 1)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B1F4A]/25 bg-[#F8FAFE] px-2.5 py-1 text-xs font-semibold text-[#0B1F4A] hover:bg-[#EDF2FC]"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
                          </button>
                        </div>
                      ) : activeYearlyFee?.feeSet ? (
                        <div className="space-y-1.5">
                          {activeYearlyFee.heads.length > 0 && (
                            <div className="space-y-1">
                              {activeYearlyFee.heads.map((head, idx) => (
                                <div
                                  key={head.id || `${head.name}-${idx}`}
                                  className="flex items-start justify-between gap-4 text-sm"
                                >
                                  <span className="text-slate-600 min-w-0 break-words">
                                    {head.name}
                                  </span>
                                  <span className="shrink-0 text-right font-medium text-[#0B1F4A] tabular-nums">
                                    {formatIndianRupees(head.amount)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="flex items-start justify-between gap-4 pt-1 border-t border-slate-100">
                            <span className="font-bold text-[#0B1F4A] min-w-0">
                              {lang === 'as'
                                ? `${selectedClass.nameAs} ৰ বাৰ্ষিক মাচুল`
                                : `Yearly Fee for ${
                                    activeYearlyFee.className ||
                                    selectedClass.name ||
                                    selectedClass.nameEn
                                  }`}
                            </span>
                            <strong className="shrink-0 text-right font-bold text-[#0B1F4A] text-[15px] tabular-nums">
                              {activeYearlyFee.totalYearlyFee !== null
                                ? formatIndianRupees(activeYearlyFee.totalYearlyFee)
                                : '—'}
                            </strong>
                          </div>
                          {activeYearlyFee.payableAtAdmission !== null &&
                            activeYearlyFee.payableAtAdmission !== undefined && (
                              <div className="flex items-start justify-between gap-4 text-sm">
                                <span className="font-medium text-slate-600 min-w-0">
                                  {lang === 'as'
                                    ? 'নামভৰ্তিৰ সময়ত দেয় ধন'
                                    : 'Amount payable at admission'}
                                </span>
                                <span className="shrink-0 text-right font-semibold text-[#0B1F4A] tabular-nums">
                                  {formatIndianRupees(activeYearlyFee.payableAtAdmission)}
                                </span>
                              </div>
                            )}
                          <p className="text-xs text-slate-500">
                            {(() => {
                              const dtText = formatFeeUpdatedDate(activeYearlyFee.updatedAt);
                              return lang === 'as'
                                ? dtText
                                  ? `বিদ্যালয়ে নিৰ্ধাৰণ কৰা মাচুল (আপডেট: ${dtText})`
                                  : 'বিদ্যালয়ে নিৰ্ধাৰণ কৰা মাচুল'
                                : dtText
                                  ? `Fee as set by the school (updated ${dtText})`
                                  : 'Fee as set by the school';
                            })()}
                          </p>
                        </div>
                      ) : (
                        <p className="text-slate-600 font-medium">
                          {lang === 'as'
                            ? 'মাচুল এতিয়াও নিৰ্ধাৰণ কৰা হোৱা নাই'
                            : 'Fee not set yet'}
                        </p>
                      )}
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#0B1F4A]">
                      {lang === 'as' ? '২. ছাত্ৰ-ছাত্ৰী' : '2. Student Particulars'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => jumpToStep(2)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      {lang === 'as' ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-4">
                    {draft.photo && (
                      <img
                        src={draft.photo.dataUrl}
                        alt={lang === 'as' ? 'ছাত্ৰ-ছাত্ৰী' : 'Student'}
                        className="w-20 h-24 object-cover rounded-lg border border-slate-200 shrink-0"
                      />
                    )}
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 flex-1 text-slate-700">
                      <div>
                        <dt className="inline text-slate-500">
                          {lang === 'as' ? 'নাম: ' : 'Name: '}
                        </dt>
                        <dd className="inline font-semibold text-slate-900">
                          {draft.studentName}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-500">
                          {lang === 'as' ? 'লিংগ: ' : 'Gender: '}
                        </dt>
                        <dd className="inline font-semibold">
                          {lang === 'as'
                            ? draft.gender === 'Male'
                              ? 'পুৰুষ'
                              : draft.gender === 'Female'
                                ? 'মহিলা'
                                : 'অন্যান্য'
                            : draft.gender}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-500">
                          {lang === 'as' ? 'জন্ম তাৰিখ: ' : 'DOB: '}
                        </dt>
                        <dd className="inline font-mono-tabular font-semibold">
                          {draft.dob}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-500">
                          {lang === 'as' ? 'জাতীয়তা: ' : 'Nationality: '}
                        </dt>
                        <dd className="inline font-semibold">{draft.nationality}</dd>
                      </div>
                      {draft.bloodGroup && (
                        <div>
                          <dt className="inline text-slate-500">
                            {lang === 'as' ? 'তেজৰ গ্ৰুপ: ' : 'Blood Group: '}
                          </dt>
                          <dd className="inline font-semibold">{draft.bloodGroup}</dd>
                        </div>
                      )}
                      {draft.category && (
                        <div>
                          <dt className="inline text-slate-500">
                            {lang === 'as' ? 'শ্ৰেণীবিভাগ: ' : 'Category: '}
                          </dt>
                          <dd className="inline font-semibold">{draft.category}</dd>
                        </div>
                      )}
                      {draft.religion && (
                        <div>
                          <dt className="inline text-slate-500">
                            {lang === 'as' ? 'ধৰ্ম: ' : 'Religion: '}
                          </dt>
                          <dd className="inline font-semibold">{draft.religion}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#0B1F4A]">
                      {lang === 'as' ? '৩. অভিভাৱক' : '3. Parents & Contact'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => jumpToStep(3)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      {lang === 'as' ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-slate-700">
                    <p>
                      <span className="text-slate-500">
                        {lang === 'as' ? 'পিতৃ:' : 'Father:'}
                      </span>{' '}
                      <strong>{draft.fatherName}</strong>
                      {draft.fatherOccupation ? ` (${draft.fatherOccupation})` : ''}
                    </p>
                    <p>
                      <span className="text-slate-500">
                        {lang === 'as' ? 'ম’বাইল:' : 'Mobile:'}
                      </span>{' '}
                      <strong className="font-mono-tabular">{draft.fatherMobile}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">
                        {lang === 'as' ? 'মাতৃ:' : 'Mother:'}
                      </span>{' '}
                      <strong>{draft.motherName}</strong>
                      {draft.motherOccupation ? ` (${draft.motherOccupation})` : ''}
                    </p>
                    {draft.alternateMobile && (
                      <p>
                        <span className="text-slate-500">
                          {lang === 'as' ? 'বিকল্প ম’বাইল:' : 'Alt. Mobile:'}
                        </span>{' '}
                        <strong className="font-mono-tabular">
                          {draft.alternateMobile}
                        </strong>
                      </p>
                    )}
                    {draft.guardianName && (
                      <p>
                        <span className="text-slate-500">
                          {lang === 'as' ? 'অভিভাৱক:' : 'Guardian:'}
                        </span>{' '}
                        <strong>{draft.guardianName}</strong>
                      </p>
                    )}
                    {draft.email && (
                      <p>
                        <span className="text-slate-500">
                          {lang === 'as' ? 'ইমেইল:' : 'Email:'}
                        </span>{' '}
                        <strong>{draft.email}</strong>
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#0B1F4A]">
                      {lang === 'as' ? '৪. ঠিকনা' : '4. Address'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => jumpToStep(4)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      {lang === 'as' ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  </div>
                  <p className="text-slate-700">
                    <span className="text-slate-500">
                      {lang === 'as' ? 'বৰ্তমান:' : 'Current:'}
                    </span>{' '}
                    <strong>{formatStructuredAddress(draft.current_address)}</strong>
                  </p>
                  <p className="text-slate-700">
                    <span className="text-slate-500">
                      {lang === 'as' ? 'স্থায়ী:' : 'Permanent:'}
                    </span>{' '}
                    <strong>
                      {formatStructuredAddress(
                        draft.sameAsCurrent ? draft.current_address : draft.permanent_address
                      )}
                    </strong>
                    {draft.sameAsCurrent && (
                      <span className="ml-2 text-xs text-slate-500">
                        ({lang === 'as' ? 'বৰ্তমানৰ সৈতে একে' : 'Same as current'})
                      </span>
                    )}
                  </p>
                </section>

                <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#0B1F4A]">
                      {lang === 'as'
                        ? '৫. পূৰ্বৰ বিদ্যালয় আৰু নথিপত্ৰ'
                        : '5. Previous School & Documents'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => jumpToStep(5)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      {lang === 'as' ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  </div>
                  {draft.previousSchoolName ? (
                    <p className="text-slate-700">
                      {draft.previousSchoolName}
                      {draft.previousClass
                        ? ` · ${lang === 'as' ? 'শ্ৰেণী:' : 'Class:'} ${draft.previousClass}`
                        : ''}
                      {draft.tcNumber ? ` · TC: ${draft.tcNumber}` : ''}
                    </p>
                  ) : (
                    <p className="text-slate-500">
                      {lang === 'as'
                        ? 'পূৰ্বৰ বিদ্যালয়ৰ তথ্য দিয়া হোৱা নাই।'
                        : 'No previous school entered.'}
                    </p>
                  )}
                  <ul className="space-y-1 pt-1">
                    {Object.values(draft.documents).map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center gap-2 text-xs text-emerald-800"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {doc.fileName} ({formatFileSize(doc.sizeBytes)})
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Declaration */}
              <div className="space-y-1.5">
                <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer rounded-xl bg-[#F4F7FB] border border-slate-200 p-4">
                  <input
                    type="checkbox"
                    checked={draft.declarationAccepted}
                    onChange={(e) => {
                      patchDraft({ declarationAccepted: e.target.checked });
                      clearFieldError('declaration');
                    }}
                    className="w-5 h-5 mt-0.5 rounded border-slate-400 text-[#0B1F4A] focus:ring-2 focus:ring-[#C9A227]"
                  />
                  <span>
                    {lang === 'as'
                      ? 'মই ঘোষণা কৰোঁ যে ওপৰত প্ৰদান কৰা সকলো তথ্য সত্য আৰু সঠিক। কোনো তথ্য অসত্য প্ৰমাণিত হ’লে আবেদন বাতিল হ’ব পাৰে।'
                      : 'I declare that all information provided in this application is true and correct to the best of my knowledge. I understand that original documents must be verified at the school office.'}
                  </span>
                </label>
                {fieldErrors.declaration && (
                  <p className="text-sm text-red-700 font-medium" role="alert">
                    {fieldErrors.declaration}
                  </p>
                )}
              </div>

              {/* Captcha Placeholder */}
              <CaptchaBox
                verified={Boolean(captchaToken)}
                onVerifyChange={(tok) => {
                  setCaptchaToken(tok);
                  clearFieldError('captcha');
                }}
                lang={lang}
                error={fieldErrors.captcha}
              />
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            {draft.step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={submitting || checkingDuplicate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50 disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'as' ? 'পাছলৈ' : 'Back'}</span>
              </button>
            ) : (
              <span />
            )}

            {draft.step < 6 ? (
              <button
                type="button"
                onClick={() => void handleNext()}
                disabled={Boolean(fileBusyId) || checkingDuplicate}
                className="btn-pro btn-pro-navy px-6 py-2.5 text-sm disabled:opacity-50"
              >
                <span>
                  {checkingDuplicate
                    ? lang === 'as'
                      ? 'পৰীক্ষা হৈ আছে...'
                      : 'Checking...'
                    : lang === 'as'
                      ? 'পৰৱৰ্তী'
                      : 'Next'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={submitting || checkingDuplicate || Boolean(duplicateMatch)}
                className={
                  duplicateMatch
                    ? 'inline-flex items-center gap-2 rounded-xl bg-slate-200 text-slate-500 border border-slate-300 px-7 py-3 text-sm sm:text-base font-bold cursor-not-allowed'
                    : 'btn-pro btn-pro-gold px-7 py-3 text-sm sm:text-base font-bold disabled:opacity-60'
                }
              >
                {duplicateMatch && <Lock className="w-4 h-4" aria-hidden="true" />}
                <span>
                  {submitting
                    ? lang === 'as'
                      ? 'দাখিল হৈ আছে...'
                      : 'Submitting...'
                    : lang === 'as'
                      ? 'আবেদন দাখিল কৰক'
                      : 'Submit Application'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Unsaved Draft Leave Confirmation Modal */}
      {showLeavePrompt && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F4A]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="leave-modal-title"
              className="font-display text-lg font-bold text-[#0B1F4A]"
            >
              {lang === 'as' ? 'পৃষ্ঠা এৰি যাবনে?' : 'Leave application form?'}
            </h3>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'আপোনাৰ খচৰা এই ব্ৰাউজাৰত সংৰক্ষিত আছে, কিন্তু আবেদন এতিয়াও দাখিল হোৱা নাই।'
                : 'Your application is not submitted yet. Your draft stays saved in this browser if you return later.'}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowLeavePrompt(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {lang === 'as' ? 'ইয়াত থাকক' : 'Stay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const dest = showLeavePrompt;
                  setShowLeavePrompt(null);
                  navigate(dest);
                }}
                className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#071535]"
              >
                {lang === 'as' ? 'বাহিৰ ওলাওক' : 'Leave Page'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bilingual Server-Confirmed Submission Success Modal */}
      {config && (
        <AdmissionSuccessModal
          isOpen={Boolean(successModalRecord)}
          config={config}
          record={successModalRecord}
          onPrintReceipt={(rec) => {
            try {
              window.sessionStorage.setItem('gbss_autoprint_receipt', rec.applicationNo);
            } catch {
              // Ignore
            }
            setSuccessModalRecord(null);
            navigate(`/admission/success?appNo=${encodeURIComponent(rec.applicationNo)}`);
          }}
          onClose={() => {
            handleResetDraft();
            setSuccessModalRecord(null);
            navigate('/admission');
          }}
        />
      )}
    </div>
  );
}
