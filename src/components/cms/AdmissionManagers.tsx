import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Link2,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  admissionService,
  type AdmissionClassSetting,
  type AdmissionRequiredDocSetting,
  type AdmissionSettings,
  type DuplicateAttemptAdminRecord,
  type TwinOverrideAdminRecord,
} from '../../services/admission';
import { formatStructuredAddress } from '../../services/api/admissionApi';
import type {
  AdmissionApplicationRecord,
  AdmissionApplicationStatus,
} from '../../types/school';

const STATUS_OPTIONS: AdmissionApplicationStatus[] = [
  'Submitted',
  'Under Review',
  'Documents Required',
  'Approved',
  'Rejected',
  'Waitlisted',
];

function statusBadgeClass(status: AdmissionApplicationStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Rejected':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'Documents Required':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Under Review':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Waitlisted':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function isSafeDocUrl(url: string | undefined): boolean {
  if (!url) return false;
  return url.startsWith('/api/');
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ============================================================================
// 1. ADMISSION SETTINGS MANAGER
// ============================================================================
export function AdmissionSettingsManager({
  canEdit,
  onFeedback,
}: {
  canEdit: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [settings, setSettings] = useState<AdmissionSettings | null>(null);
  const [erpConnected, setErpConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await admissionService.getAdminSettings();
      setSettings(res.settings);
      setErpConnected(res.erpConnected);
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to load admission settings.',
        true
      );
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateClassRow = (id: string, patch: Partial<AdmissionClassSetting>) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            classes: prev.classes.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          }
        : prev
    );
  };

  const toggleAllClasses = (isOpen: boolean) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            classes: prev.classes.map((c) => ({ ...c, isOpen })),
          }
        : prev
    );
  };

  const addRequiredDoc = () => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            requiredDocuments: [
              ...prev.requiredDocuments,
              {
                id: `req-doc-${Date.now()}`,
                titleEn: '',
                titleAs: '',
                mandatory: true,
              },
            ],
          }
        : prev
    );
  };

  const updateRequiredDoc = (
    id: string,
    patch: Partial<AdmissionRequiredDocSetting>
  ) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            requiredDocuments: prev.requiredDocuments.map((d) =>
              d.id === id ? { ...d, ...patch } : d
            ),
          }
        : prev
    );
  };

  const removeRequiredDoc = (id: string) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            requiredDocuments: prev.requiredDocuments.filter((d) => d.id !== id),
          }
        : prev
    );
  };

  const [districtText, setDistrictText] = useState('');

  useEffect(() => {
    if (settings?.districtSuggestions) {
      setDistrictText(settings.districtSuggestions.join(', '));
    }
  }, [settings?.districtSuggestions]);

  const handleSave = async () => {
    if (!settings || !canEdit) return;
    setSaving(true);
    try {
      const parsedDistricts = Array.from(
        new Set(
          districtText
            .split(/[\n,]+/)
            .map((d) => d.trim())
            .filter(Boolean)
        )
      );
      const res = await admissionService.saveAdminSettings({
        activeSession: settings.activeSession,
        lastDate: settings.lastDate,
        introEn: settings.introEn,
        introAs: settings.introAs,
        classes: settings.classes,
        requiredDocuments: settings.requiredDocuments.filter(
          (d) => d.titleEn.trim() || d.titleAs.trim()
        ),
        districtSuggestions: parsedDistricts,
      });
      setSettings(res.settings);
      onFeedback('Admission settings saved successfully.');
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to save admission settings.',
        true
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-500">Loading admission settings...</p>
      </div>
    );
  }

  const openCount = settings.classes.filter((c) => c.isOpen).length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B1F4A] text-[#E2BB4B] flex items-center justify-center shrink-0">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              Admission Settings
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Control open classes, seats, admission fees, last date, and required documents shown on{' '}
              <span className="font-mono-tabular">/admission</span> and{' '}
              <span className="font-mono-tabular">/admission/apply</span>.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {erpConnected && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              ERP Sync Enabled
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="btn-pro btn-pro-gold px-5 py-2.5 text-xs sm:text-sm disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          )}
        </div>
      </div>

      {/* General Session & Intro */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
          Session &amp; Intro Banner
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Active Academic Session
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={settings.activeSession}
              onChange={(e) =>
                setSettings({ ...settings, activeSession: e.target.value })
              }
              placeholder="2026-27"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Last Date to Apply (optional)
            </label>
            <input
              type="date"
              disabled={!canEdit}
              value={settings.lastDate || ''}
              onChange={(e) => setSettings({ ...settings, lastDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Intro Line (English)
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={settings.introEn}
              onChange={(e) => setSettings({ ...settings, introEn: e.target.value })}
              placeholder="One-line intro shown under Admission 2026-27"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Intro Line (Assamese)
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={settings.introAs}
              onChange={(e) => setSettings({ ...settings, introAs: e.target.value })}
              placeholder="অসমীয়া পৰিচয় শাৰী"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Classes Open for Admission Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
              Classes Open for Admission ({openCount}/{settings.classes.length} Open)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Leave Fee blank to skip the payment step for that class.
            </p>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAllClasses(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
              >
                Open All
              </button>
              <button
                type="button"
                onClick={() => toggleAllClasses(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
              >
                Close All
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#F4F7FB] text-[11px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 w-28">Seats</th>
                <th className="px-4 py-3 w-32">Fee (₹)</th>
                <th className="px-4 py-3 w-40">Last Date</th>
                <th className="px-4 py-3">Streams (H.S.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {settings.classes.map((cls) => (
                <tr key={cls.id} className={cls.isOpen ? 'bg-white' : 'bg-slate-50/70'}>
                  <td className="px-4 py-2.5 font-semibold text-[#0B1F4A] whitespace-nowrap">
                    {cls.nameEn}
                    {cls.nameAs && cls.nameAs !== cls.nameEn && (
                      <span className="block text-[11px] font-normal text-slate-500">
                        {cls.nameAs}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                    {cls.stage}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateClassRow(cls.id, { isOpen: !cls.isOpen })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-60 ${
                        cls.isOpen
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-slate-100 text-slate-500 border-slate-300'
                      }`}
                    >
                      {cls.isOpen ? 'Open' : 'Closed'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      placeholder="—"
                      value={cls.seats === null ? '' : cls.seats}
                      onChange={(e) =>
                        updateClassRow(cls.id, {
                          seats: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular disabled:bg-slate-50"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      placeholder="Not set"
                      value={cls.feeAmount === null ? '' : cls.feeAmount}
                      onChange={(e) =>
                        updateClassRow(cls.id, {
                          feeAmount: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular disabled:bg-slate-50"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={cls.lastDate || ''}
                      onChange={(e) =>
                        updateClassRow(cls.id, { lastDate: e.target.value || undefined })
                      }
                      className="w-36 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono-tabular disabled:bg-slate-50"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    {cls.requiresStream ? (
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={(cls.streams || []).join(', ')}
                        onChange={(e) =>
                          updateClassRow(cls.id, {
                            streams: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Arts, Science, Commerce"
                        className="w-48 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-50"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Required Documents Editor */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
              Required Documents List
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Displayed on the Admission page. When empty, shows &ldquo;To be updated by school&rdquo;.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addRequiredDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold hover:bg-[#071535]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Document</span>
            </button>
          )}
        </div>

        {settings.requiredDocuments.length === 0 ? (
          <div className="rounded-xl bg-[#F4F7FB] border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
            No required documents added yet. Public page will show &ldquo;To be updated by school&rdquo;.
          </div>
        ) : (
          <div className="space-y-3">
            {settings.requiredDocuments.map((doc, idx) => (
              <div
                key={doc.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl border border-slate-200 bg-[#F8FAFE]"
              >
                <span className="md:col-span-1 font-mono-tabular text-xs font-bold text-slate-400">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="Document title (English)"
                  value={doc.titleEn}
                  onChange={(e) =>
                    updateRequiredDoc(doc.id, { titleEn: e.target.value })
                  }
                  className="md:col-span-4 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-50"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="Document title (Assamese, optional)"
                  value={doc.titleAs}
                  onChange={(e) =>
                    updateRequiredDoc(doc.id, { titleAs: e.target.value })
                  }
                  className="md:col-span-4 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-50"
                />
                <label className="md:col-span-2 inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={doc.mandatory}
                    onChange={(e) =>
                      updateRequiredDoc(doc.id, { mandatory: e.target.checked })
                    }
                  />
                  <span>Mandatory</span>
                </label>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => removeRequiredDoc(doc.id)}
                    aria-label="Remove document"
                    className="md:col-span-1 justify-self-end p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* District Suggestions Editor (Step 4 Address Details) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-[#0B1F4A] mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
              District Suggestions List (Step 4 Address)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Comma- or newline-separated district names suggested in the online admission form&apos;s District field (applicants can still type any custom district).
            </p>
          </div>
        </div>
        <textarea
          rows={3}
          disabled={!canEdit}
          value={districtText}
          onChange={(e) => setDistrictText(e.target.value)}
          placeholder="Dhubri, South Salmara-Mankachar, Kokrajhar, Bongaigaon, Goalpara..."
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm disabled:bg-slate-50"
        />
      </div>
    </div>
  );
}

// ============================================================================
// 2. ADMISSION APPLICATIONS MANAGER
// ============================================================================
export function AdmissionApplicationsManager({
  canEdit,
  onFeedback,
}: {
  canEdit: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [applications, setApplications] = useState<AdmissionApplicationRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({ total: 0 });
  const [sessions, setSessions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [sessionFilter, setSessionFilter] = useState('All');

  const [selected, setSelected] = useState<AdmissionApplicationRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AdmissionApplicationStatus>('Submitted');
  const [editRemarks, setEditRemarks] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [dupAttempts, setDupAttempts] = useState<DuplicateAttemptAdminRecord[]>([]);
  const [twinOverrides, setTwinOverrides] = useState<TwinOverrideAdminRecord[]>([]);
  const [loadingDuplicates, setLoadingDuplicates] = useState(false);
  const [authorizingTwinAppNo, setAuthorizingTwinAppNo] = useState<string | null>(null);
  const [linkTwinAppNo, setLinkTwinAppNo] = useState('');
  const [linkTwinNote, setLinkTwinNote] = useState('');
  const [linkingTwin, setLinkingTwin] = useState(false);

  const loadDuplicateLogs = useCallback(async () => {
    setLoadingDuplicates(true);
    try {
      const res = await admissionService.getDuplicateLogs();
      setDupAttempts(res.attempts || []);
      setTwinOverrides(res.twinOverrides || []);
    } catch {
      // Ignore if endpoint unavailable
    } finally {
      setLoadingDuplicates(false);
    }
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await admissionService.getAdminApplications({
        search,
        status: statusFilter,
        className: classFilter,
        session: sessionFilter,
      });
      setApplications(res.applications || []);
      setCounts(res.counts || { total: 0 });
      setSessions(res.sessions || []);
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to load admission applications.',
        true
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, classFilter, sessionFilter, onFeedback]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadApplications();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadApplications]);

  useEffect(() => {
    void loadDuplicateLogs();
  }, [loadDuplicateLogs]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of applications) {
      if (a.className) set.add(a.className);
    }
    return Array.from(set);
  }, [applications]);

  const openDetail = (app: AdmissionApplicationRecord) => {
    setSelected(app);
    setEditStatus(app.status);
    setEditRemarks(app.remarks || '');
    setLinkTwinAppNo(app.linkedTwinApplicationNo || '');
    setLinkTwinNote(app.twinNote || '');
  };

  const handleUpdateStatus = async () => {
    if (!selected || !canEdit) return;
    setUpdatingStatus(true);
    try {
      const res = await admissionService.updateApplicationStatus(
        selected.applicationNo,
        editStatus,
        editRemarks
      );
      setSelected(res.application);
      onFeedback(
        `Application ${selected.applicationNo} updated to "${editStatus}".`
      );
      await loadApplications();
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to update application status.',
        true
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAuthorizeTwin = async (primaryApplicationNo: string) => {
    if (!canEdit) return;
    setAuthorizingTwinAppNo(primaryApplicationNo);
    try {
      await admissionService.authorizeTwinException({
        primaryApplicationNo,
        note: 'Twin exception approved by staff',
      });
      onFeedback(`Twin exception authorized for ${primaryApplicationNo}. One additional application can now be submitted.`);
      await loadDuplicateLogs();
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to authorize twin exception.',
        true
      );
    } finally {
      setAuthorizingTwinAppNo(null);
    }
  };

  const handleLinkTwin = async () => {
    if (!selected || !canEdit || !linkTwinAppNo.trim()) return;
    setLinkingTwin(true);
    try {
      const res = await admissionService.linkTwinApplications(
        selected.applicationNo,
        linkTwinAppNo.trim().toUpperCase(),
        linkTwinNote.trim() || 'Linked twin application'
      );
      setSelected(res.application);
      onFeedback(`Linked twin application ${linkTwinAppNo.trim().toUpperCase()} to ${selected.applicationNo}.`);
      await loadApplications();
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to link twin applications.',
        true
      );
    } finally {
      setLinkingTwin(false);
    }
  };

  const exportCsvUrl = admissionService.getExportCsvUrl({
    search,
    status: statusFilter,
    className: classFilter,
    session: sessionFilter,
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B1F4A] text-[#E2BB4B] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              Admission Applications
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Review submitted online admission forms, verify private documents, update status, and export records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadApplications()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          {canEdit && (
            <a
              href={exportCsvUrl}
              download
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel (CSV)</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold hover:bg-[#071535]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Status Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Total', value: counts.total || 0, tone: 'text-[#0B1F4A]' },
          { label: 'Submitted', value: counts.Submitted || 0, tone: 'text-slate-700' },
          { label: 'Under Review', value: counts['Under Review'] || 0, tone: 'text-blue-700' },
          {
            label: 'Docs Req.',
            value: counts['Documents Required'] || 0,
            tone: 'text-amber-700',
          },
          { label: 'Approved', value: counts.Approved || 0, tone: 'text-emerald-700' },
          { label: 'Waitlisted', value: counts.Waitlisted || 0, tone: 'text-purple-700' },
          { label: 'Rejected', value: counts.Rejected || 0, tone: 'text-red-700' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-xl border border-slate-200 px-3.5 py-3 text-center"
          >
            <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
            <p className={`font-mono-tabular text-xl font-extrabold mt-0.5 ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search app no., student, mobile..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="All">All Classes</option>
          {classOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={sessionFilter}
          onChange={(e) => setSessionFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="All">All Sessions</option>
          {sessions.map((s) => (
            <option key={s} value={s}>
              Session {s}
            </option>
          ))}
        </select>
      </div>

      {/* Table / Empty State */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-500">Loading applications...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-display text-lg font-bold text-[#0B1F4A]">
              No admission applications yet
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Submitted online applications from parents and students will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F4F7FB] text-[11px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Application No.</th>
                  <th className="px-4 py-3">Student &amp; Guardian</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Fee / Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="no-print px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.applicationNo} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[#0B1F4A] whitespace-nowrap">
                      {app.applicationNo}
                      <span className="block text-[10px] font-normal text-slate-500">
                        {app.session}
                      </span>
                      {app.linkedTwinApplicationNo && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                          Twin: {app.linkedTwinApplicationNo}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{app.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        G: {app.guardianName} ({app.guardianRelation})
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-medium text-slate-800">{app.className}</span>
                      {app.stream && (
                        <span className="block text-[11px] text-slate-500">{app.stream}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {app.guardianMobile}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {app.feeAmount !== null && app.feeAmount > 0 ? (
                        <div>
                          <span className="font-mono-tabular font-semibold text-[#0B1F4A]">
                            ₹{app.feeAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            {app.paymentStatus}
                            {app.paymentMode ? ` · ${app.paymentMode}` : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${statusBadgeClass(
                          app.status
                        )}`}
                      >
                        {app.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(app.createdAt)}
                    </td>
                    <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(app)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold hover:bg-[#071535]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Staff Duplicate Attempts Log & Twin Exception Tools */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
                Duplicate Attempts Log &amp; Twin Exceptions ({dupAttempts.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Blocked repeat submission attempts are logged automatically. Only authorized school staff can grant a rare twin exception.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadDuplicateLogs()}
            disabled={loadingDuplicates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDuplicates ? 'animate-spin' : ''}`} />
            <span>Refresh Logs</span>
          </button>
        </div>

        {dupAttempts.length === 0 ? (
          <p className="text-xs text-slate-500 bg-[#F8FAFE] border border-slate-200 rounded-xl p-4">
            No duplicate submission attempts recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7FB] text-[11px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3.5 py-2.5">Attempted At</th>
                  <th className="px-3.5 py-2.5">Student Name &amp; DOB</th>
                  <th className="px-3.5 py-2.5">Matched App No.</th>
                  <th className="px-3.5 py-2.5">Mobile</th>
                  <th className="px-3.5 py-2.5">Step</th>
                  {canEdit && <th className="px-3.5 py-2.5 text-right">Twin Override</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dupAttempts.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.attemptedAt)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-semibold text-[#0B1F4A]">{log.studentName}</span>
                      <span className="block text-[11px] font-mono-tabular text-slate-500">
                        DOB: {log.dob} · {log.session}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono-tabular font-bold text-[#0B1F4A]">
                      {log.matchedApplicationNo}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono-tabular text-slate-600">
                      {log.maskedMobile}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {log.source.replace('_', ' ')}
                    </td>
                    {canEdit && (
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        {log.twinAuthorized ? (
                          <span className="inline-flex px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            Twin Authorized
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={authorizingTwinAppNo === log.matchedApplicationNo}
                            onClick={() => void handleAuthorizeTwin(log.matchedApplicationNo)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1F4A] text-white text-[11px] font-semibold hover:bg-[#071535] disabled:opacity-50"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>
                              {authorizingTwinAppNo === log.matchedApplicationNo
                                ? 'Allowing...'
                                : 'Allow Twin App'}
                            </span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {twinOverrides.length > 0 && (
          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3.5 text-xs space-y-1.5">
            <p className="font-bold text-indigo-900">
              Authorized Twin Exceptions ({twinOverrides.length})
            </p>
            <div className="space-y-1">
              {twinOverrides.slice(0, 8).map((ov) => (
                <p key={ov.id} className="text-indigo-800">
                  <span className="font-mono-tabular font-semibold">{ov.primaryApplicationNo}</span> —{' '}
                  {ov.studentName} ({ov.dob}) ·{' '}
                  {ov.usedApplicationNo
                    ? `Used by ${ov.usedApplicationNo}`
                    : 'Pending 2nd submission'}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Application Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F4A]/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Application ${selected.applicationNo}`}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-[#0B1F4A] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-xs text-[#E2BB4B] font-bold">
                  {selected.applicationNo} · Session {selected.session}
                </p>
                <h3 className="font-display text-lg font-bold text-white">
                  {selected.studentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close application detail"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-sm">
              {/* Student & Class Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#F4F7FB] border border-slate-200 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Applying Class:</span>{' '}
                  <strong className="text-[#0B1F4A]">
                    {selected.className}
                    {selected.stream ? ` (${selected.stream})` : ''}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Date of Birth:</span>{' '}
                  <strong className="font-mono-tabular">{selected.dob}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Gender:</span>{' '}
                  <strong>{selected.gender}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Nationality:</span>{' '}
                  <strong>{selected.nationality}</strong>
                </div>
                {selected.bloodGroup && (
                  <div>
                    <span className="text-slate-500">Blood Group:</span>{' '}
                    <strong>{selected.bloodGroup}</strong>
                  </div>
                )}
                {selected.religionOrCategory && (
                  <div>
                    <span className="text-slate-500">Category / Religion:</span>{' '}
                    <strong>{selected.religionOrCategory}</strong>
                  </div>
                )}
                {selected.aadhaarMasked && (
                  <div>
                    <span className="text-slate-500">Aadhaar (masked):</span>{' '}
                    <strong className="font-mono-tabular">{selected.aadhaarMasked}</strong>
                  </div>
                )}
                {selected.previousSchool && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Previous School:</span>{' '}
                    <strong>{selected.previousSchool}</strong>
                    {selected.previousClass ? ` · Class: ${selected.previousClass}` : ''}
                    {selected.previousMarks ? ` · Marks: ${selected.previousMarks}` : ''}
                  </div>
                )}
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Current Address:</span>{' '}
                  <strong>
                    {formatStructuredAddress(selected.current_address, selected.presentAddress)}
                  </strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Permanent Address:</span>{' '}
                  <strong>
                    {formatStructuredAddress(selected.permanent_address, selected.permanentAddress)}
                  </strong>
                </div>
                {selected.linkedTwinApplicationNo && (
                  <div className="sm:col-span-2 text-indigo-800">
                    <span className="font-semibold">Linked Twin Application:</span>{' '}
                    <strong className="font-mono-tabular">{selected.linkedTwinApplicationNo}</strong>
                    {selected.twinNote ? ` (${selected.twinNote})` : ''}
                  </div>
                )}
              </div>

              {/* Parent / Guardian */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Father&apos;s Name:</span>{' '}
                  <strong>{selected.fatherName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Mother&apos;s Name:</span>{' '}
                  <strong>{selected.motherName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Guardian:</span>{' '}
                  <strong>
                    {selected.guardianName} ({selected.guardianRelation})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Mobile:</span>{' '}
                  <strong className="font-mono-tabular">{selected.guardianMobile}</strong>
                </div>
                {selected.guardianEmail && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Email:</span>{' '}
                    <strong>{selected.guardianEmail}</strong>
                  </div>
                )}
              </div>

              {/* Uploaded Private Documents */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                  Uploaded Documents ({selected.documents.length})
                </h4>
                {selected.documents.length === 0 ? (
                  <p className="text-xs text-slate-500">No documents attached.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selected.documents.map((doc) => {
                      const safe = isSafeDocUrl(doc.accessUrl);
                      const isImage = doc.mimeType.startsWith('image/');
                      return (
                        <div
                          key={doc.docId}
                          className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3 bg-[#F8FAFE]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {safe && isImage ? (
                              <img
                                src={doc.accessUrl}
                                alt={doc.originalName}
                                className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center shrink-0">
                                <FileText className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0B1F4A] truncate">
                                {doc.docType.replace(/_/g, ' ')}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {doc.originalName}
                              </p>
                            </div>
                          </div>
                          {safe && (
                            <a
                              href={doc.accessUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-[#0B1F4A] hover:border-[#C9A227]"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Status Action Panel */}
              <div className="rounded-xl bg-[#FEF9E7] border border-[#C9A227]/45 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                    Application Review &amp; Status
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${statusBadgeClass(
                      selected.status
                    )}`}
                  >
                    Current: {selected.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      New Status
                    </label>
                    <select
                      disabled={!canEdit}
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as AdmissionApplicationStatus)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold disabled:bg-slate-50"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Remarks / Note to Guardian (optional)
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={editRemarks}
                      onChange={(e) => setEditRemarks(e.target.value)}
                      placeholder="e.g. Please re-upload clear birth certificate"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {canEdit && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleUpdateStatus()}
                      className="btn-pro btn-pro-gold px-5 py-2 text-xs disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{updatingStatus ? 'Updating...' : 'Save Status Update'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Staff Twin Link / Merge Tool */}
              {canEdit && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[#0B1F4A]" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                      Staff Twin Link / Merge
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Twin Application No.
                      </label>
                      <input
                        type="text"
                        value={linkTwinAppNo}
                        onChange={(e) => setLinkTwinAppNo(e.target.value)}
                        placeholder="GBSS-APP-2026-0002"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Staff Note
                      </label>
                      <input
                        type="text"
                        value={linkTwinNote}
                        onChange={(e) => setLinkTwinNote(e.target.value)}
                        placeholder="Verified twin / merged record"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={linkingTwin || !linkTwinAppNo.trim()}
                      onClick={() => void handleLinkTwin()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold hover:bg-[#071535] disabled:opacity-50"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{linkingTwin ? 'Linking...' : 'Link Twin App'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
