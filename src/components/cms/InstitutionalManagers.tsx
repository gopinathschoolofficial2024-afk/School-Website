import React, { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  Inbox,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AchievementRecord,
  CmsEnquiryItem,
  CmsPublishStatus,
  CustomPageItem,
  EnquiryStatus,
  ManagementMember,
  SiteContent,
  VisionMissionCard,
} from '../../types/school';
import { cmsService } from '../../services/cms';
import { RichTextEditor } from '../RichTextEditor';
import type { ConfirmRequest } from './StaffUsersAndLogsPanel';

export function AchievementsManager({
  initialApproved,
  onSaved,
  onFeedback,
}: {
  initialApproved: AchievementRecord[];
  onSaved: (next: AchievementRecord[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [session, setSession] = useState('2026-27');
  const [sessions, setSessions] = useState<string[]>(['2026-27']);
  const [erpConnected, setErpConnected] = useState(false);
  const [erpItems, setErpItems] = useState<AchievementRecord[]>([]);
  const [approvedItems, setApprovedItems] = useState<AchievementRecord[]>(initialApproved);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async (targetSession: string) => {
    setLoading(true);
    try {
      const res = await cmsService.getAchievements(targetSession);
      setErpConnected(res.erpConnected);
      if (res.erpSessions.length > 0) setSessions(res.erpSessions);
      setErpItems(res.erpItems);
      setApprovedItems(res.approvedItems);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to fetch ERP achievements.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(session);
  }, [session]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await cmsService.saveApprovedAchievements(approvedItems);
      setApprovedItems(res.approvedItems);
      onSaved(res.approvedItems);
      onFeedback('Approved toppers / achievements saved to public website.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const approveFromErp = (item: AchievementRecord) => {
    const exists = approvedItems.some((a) => a.id === item.id);
    if (exists) {
      setApprovedItems((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, approved: true, visible: true } : a))
      );
    } else {
      setApprovedItems((prev) => [
        ...prev,
        { ...item, approved: true, visible: true },
      ]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#C9A227]" />
              <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                Achievements &amp; Toppers (From ERP Results)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Toppers are sourced exclusively from the connected school ERP. Staff approve which verified results appear on the public website and upload student photos.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white font-semibold"
            >
              {sessions.map((s) => (
                <option key={s} value={s}>
                  Session {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadData(session)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync ERP
            </button>
          </div>
        </div>

        <div
          className={`rounded-xl px-4 py-3 text-xs border flex items-center justify-between ${
            erpConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span>
            ERP Integration Status:{' '}
            <strong>{erpConnected ? 'Connected' : 'Not connected'}</strong>
            {!erpConnected &&
              ' — Configure ERP_API_BASE_URL & ERP_API_KEY in server environment to load live exam toppers.'}
          </span>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-4">Checking ERP results...</p>
        ) : erpItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
            {erpConnected
              ? `No topper records returned by ERP for session ${session}.`
              : 'ERP Not connected — no fabricated toppers are shown.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {erpItems.map((item) => {
              const isApproved = approvedItems.some((a) => a.id === item.id && a.approved);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3 bg-[#F4F7FB]/50"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#0B1F4A]">{item.studentName}</p>
                    <p className="text-xs text-slate-600">
                      {item.streamOrSubject} • <strong className="text-[#9A7A16]">{item.rankBadge}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => approveFromErp(item)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      isApproved
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-[#0B1F4A] text-white'
                    }`}
                  >
                    {isApproved ? 'Approved' : 'Approve for Website'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {approvedItems.length > 0 && (
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              Approved Toppers on Website ({approvedItems.length})
            </h3>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#C9A227]" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

          <div className="space-y-3">
            {approvedItems.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-3">
                  <p className="text-sm font-semibold text-[#0B1F4A]">{item.studentName}</p>
                  <p className="text-[11px] text-slate-500">Session {item.session}</p>
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={item.rankBadge}
                    onChange={(e) => {
                      const next = [...approvedItems];
                      next[idx] = { ...item, rankBadge: e.target.value };
                      setApprovedItems(next);
                    }}
                    placeholder="Rank / Distinction"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-50">
                    <Upload className="w-3.5 h-3.5" />
                    {item.photoUrl ? 'Replace Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        try {
                          const url = await cmsService.uploadFile(f, { maxWidth: 800 });
                          const next = [...approvedItems];
                          next[idx] = { ...item, photoUrl: url };
                          setApprovedItems(next);
                        } catch (err) {
                          onFeedback(err instanceof Error ? err.message : 'Photo upload failed.', true);
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="md:col-span-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...approvedItems];
                      next[idx] = { ...item, visible: !item.visible };
                      setApprovedItems(next);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                      item.visible !== false
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.visible !== false ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovedItems((prev) => prev.filter((x) => x.id !== item.id))}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                    title="Remove from website"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PrincipalAboutAdminManager({
  siteContent,
  onSaveSection,
  onFeedback,
}: {
  siteContent: SiteContent;
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [schoolInfo, setSchoolInfo] = useState(siteContent.school);
  const [principal, setPrincipal] = useState(siteContent.principal);
  const [about, setAbout] = useState(siteContent.about);
  const [cards, setCards] = useState<VisionMissionCard[]>(siteContent.visionMissionCards || []);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    setSchoolInfo(siteContent.school);
    setPrincipal(siteContent.principal);
    setAbout(siteContent.about);
    setCards(siteContent.visionMissionCards || []);
  }, [siteContent]);

  const addMember = () => {
    const next: ManagementMember = {
      id: `mgmt-${Date.now()}`,
      name: '',
      roleEn: '',
      roleAs: '',
    };
    setAbout((prev) => ({ ...prev, management: [...(prev.management || []), next] }));
  };

  return (
    <div className="space-y-6">
      {/* Principal's Desk */}
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            Principal&apos;s Desk
          </h2>
          <button
            type="button"
            disabled={savingKey === 'principal'}
            onClick={async () => {
              setSavingKey('principal');
              try {
                await onSaveSection('principal', principal, 'UPDATE_PRINCIPAL', "Principal's Desk");
              } finally {
                setSavingKey(null);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-[#C9A227]" />
            {savingKey === 'principal' ? 'Saving...' : 'Save Principal Desk'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Principal Name</label>
            <input
              type="text"
              value={principal.name}
              onChange={(e) => setPrincipal({ ...principal, name: e.target.value })}
              placeholder="[To be updated by school]"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Designation (English)</label>
            <input
              type="text"
              value={principal.designationEn}
              onChange={(e) => setPrincipal({ ...principal, designationEn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Principal Photo</label>
            <div className="flex items-center gap-3">
              {principal.photoUrl && (
                <img
                  src={principal.photoUrl}
                  alt="Principal"
                  className="w-11 h-11 rounded-lg object-cover border border-slate-200"
                />
              )}
              <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploadingPhoto(true);
                    try {
                      const url = await cmsService.uploadFile(f, { maxWidth: 900 });
                      setPrincipal((p) => ({ ...p, photoUrl: url }));
                    } catch (err) {
                      onFeedback(err instanceof Error ? err.message : 'Upload failed.', true);
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message (English)</label>
            <textarea
              rows={4}
              value={principal.messageEn}
              onChange={(e) => setPrincipal({ ...principal, messageEn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message (অসমীয়া)</label>
            <textarea
              rows={4}
              value={principal.messageAs}
              onChange={(e) => setPrincipal({ ...principal, messageAs: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
            />
          </div>
        </div>
      </div>

      {/* Affiliation & School Codes */}
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Board Affiliation &amp; School Codes
            </h2>
          </div>
          <button
            type="button"
            disabled={savingKey === 'school'}
            onClick={async () => {
              setSavingKey('school');
              try {
                await onSaveSection('school', schoolInfo, 'UPDATE_AFFILIATION', 'Board Affiliation & UDISE');
              } finally {
                setSavingKey(null);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-[#C9A227]" />
            {savingKey === 'school' ? 'Saving...' : 'Save Affiliation'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Board Affiliation</label>
            <input
              type="text"
              value={schoolInfo.boardAffiliation || ''}
              onChange={(e) => setSchoolInfo({ ...schoolInfo, boardAffiliation: e.target.value })}
              placeholder="[To be updated by school]"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School Code</label>
            <input
              type="text"
              value={schoolInfo.schoolCode || ''}
              onChange={(e) => setSchoolInfo({ ...schoolInfo, schoolCode: e.target.value })}
              placeholder="[To be updated by school]"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">UDISE Code</label>
            <input
              type="text"
              value={schoolInfo.udiseCode || ''}
              onChange={(e) => setSchoolInfo({ ...schoolInfo, udiseCode: e.target.value })}
              placeholder="[To be updated by school]"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </div>

      {/* About History, Vision, Mission & Management Committee */}
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            About, Vision &amp; Management Committee
          </h2>
          <button
            type="button"
            disabled={savingKey === 'about'}
            onClick={async () => {
              setSavingKey('about');
              try {
                await onSaveSection('about', about, 'UPDATE_ABOUT', 'About & Management Committee');
                await onSaveSection('visionMissionCards', cards, 'UPDATE_VISION_CARDS', 'Vision & Mission 6 Cards');
              } finally {
                setSavingKey(null);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-[#C9A227]" />
            {savingKey === 'about' ? 'Saving...' : 'Save About & Vision'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School History (English)</label>
            <textarea
              rows={3}
              value={about.historyEn}
              onChange={(e) => setAbout({ ...about, historyEn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School History (অসমীয়া)</label>
            <textarea
              rows={3}
              value={about.historyAs}
              onChange={(e) => setAbout({ ...about, historyAs: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Vision (English)</label>
            <textarea
              rows={2}
              value={about.visionEn}
              onChange={(e) => setAbout({ ...about, visionEn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mission (English)</label>
            <textarea
              rows={2}
              value={about.missionEn}
              onChange={(e) => setAbout({ ...about, missionEn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Vision & Mission 6 Cards */}
        {cards.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
              Vision &amp; Mission Pillars ({cards.length} Cards)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cards.map((card, i) => (
                <div key={card.id} className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-[#F4F7FB]/50">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-[#9A7A16]">{card.number}</span>
                    <input
                      type="text"
                      value={card.titleEn}
                      onChange={(e) => {
                        const next = [...cards];
                        next[i] = { ...card, titleEn: e.target.value };
                        setCards(next);
                      }}
                      placeholder="Card Title (EN)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={card.descriptionEn}
                    onChange={(e) => {
                      const next = [...cards];
                      next[i] = { ...card, descriptionEn: e.target.value };
                      setCards(next);
                    }}
                    placeholder="Description (EN)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Management Committee */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
              Management Committee Members ({(about.management || []).length})
            </p>
            <button
              type="button"
              onClick={addMember}
              className="px-3 py-1.5 rounded-lg bg-[#FBF6E8] border border-[#C9A227]/40 text-xs font-semibold text-[#0B1F4A] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </div>
          {(about.management || []).map((m, idx) => (
            <div key={m.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                placeholder="Member Name"
                value={m.name}
                onChange={(e) => {
                  const next = [...about.management];
                  next[idx] = { ...m, name: e.target.value };
                  setAbout({ ...about, management: next });
                }}
                className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Role (English)"
                value={m.roleEn}
                onChange={(e) => {
                  const next = [...about.management];
                  next[idx] = { ...m, roleEn: e.target.value };
                  setAbout({ ...about, management: next });
                }}
                className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Role (Assamese)"
                value={m.roleAs}
                onChange={(e) => {
                  const next = [...about.management];
                  next[idx] = { ...m, roleAs: e.target.value };
                  setAbout({ ...about, management: next });
                }}
                className="md:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-assamese"
              />
              <button
                type="button"
                onClick={() =>
                  setAbout({
                    ...about,
                    management: about.management.filter((x) => x.id !== m.id),
                  })
                }
                className="md:col-span-1 p-1.5 rounded-lg text-red-600 hover:bg-red-50 justify-self-end"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactMapManager({
  contact,
  onSaveSection,
}: {
  contact: SiteContent['contact'];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
}) {
  const [form, setForm] = useState(contact);
  const [newPhone, setNewPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(contact);
  }, [contact]);

  const phoneList = Array.isArray(form.helplinePhones)
    ? form.helplinePhones
    : (form.phone || '')
        .split(/[,|/]+/)
        .map((p) => p.trim())
        .filter(Boolean);

  const updatePhoneList = (nextPhones: string[]) => {
    setForm((prev) => ({
      ...prev,
      helplinePhones: nextPhones,
      phone: nextPhones.join(', '),
    }));
  };

  return (
    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[#C9A227]" />
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            Contact Details, School Helpline &amp; Map Embed
          </h2>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              const cleanedPhones = phoneList.map((p) => p.trim()).filter(Boolean);
              const payload = {
                ...form,
                helplinePhones: cleanedPhones,
                phone: form.phone?.trim() || cleanedPhones.join(', '),
                email: form.email?.trim() || form.helplineEmail?.trim() || '',
                helplineEmail: form.helplineEmail?.trim() || form.email?.trim() || '',
              };
              await onSaveSection('contact', payload, 'UPDATE_CONTACT', 'Contact & Helpline Details');
            } finally {
              setSaving(false);
            }
          }}
          className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5 text-[#C9A227]" />
          {saving ? 'Saving...' : 'Save Contact Details'}
        </button>
      </div>

      {/* Header School Helpline Card Configuration */}
      <div className="rounded-2xl border border-[#C9A227]/40 bg-[#FBF6E8]/40 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Headphones className="w-4 h-4 text-[#B08A17]" />
          <h3 className="text-sm font-bold text-[#0B1F4A]">
            Header School Helpline Card
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Helpline Title (English)
            </label>
            <input
              type="text"
              value={form.helplineTitleEn || ''}
              onChange={(e) => setForm({ ...form, helplineTitleEn: e.target.value })}
              placeholder="SCHOOL HELPLINE"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Helpline Title (অসমীয়া)
            </label>
            <input
              type="text"
              value={form.helplineTitleAs || ''}
              onChange={(e) => setForm({ ...form, helplineTitleAs: e.target.value })}
              placeholder="বিদ্যালয় হেল্পলাইন"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-assamese"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Helpline Email
            </label>
            <input
              type="email"
              value={form.helplineEmail ?? form.email ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  helplineEmail: e.target.value,
                  email: e.target.value,
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Dynamic Helpline Phone Numbers List */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Helpline Phone Numbers ({phoneList.length})
          </label>
          <div className="space-y-2">
            {phoneList.map((num, idx) => (
              <div key={`hp-${idx}`} className="flex items-center gap-2 max-w-md">
                <input
                  type="text"
                  value={num}
                  onChange={(e) => {
                    const next = [...phoneList];
                    next[idx] = e.target.value;
                    updatePhoneList(next);
                  }}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={() => updatePhoneList(phoneList.filter((_, i) => i !== idx))}
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                  title="Remove phone number"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2 max-w-md pt-1">
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Add another phone number"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono-tabular"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newPhone.trim();
                  if (!trimmed) return;
                  updatePhoneList([...phoneList, trimmed]);
                  setNewPhone('');
                }}
                className="px-3 py-1.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-[#C9A227]" />
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Call Timing Note (English)
            </label>
            <input
              type="text"
              value={form.helplineNoteEn || ''}
              onChange={(e) => setForm({ ...form, helplineNoteEn: e.target.value })}
              placeholder="Call only during school time"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Call Timing Note (অসমীয়া)
            </label>
            <input
              type="text"
              value={form.helplineNoteAs || ''}
              onChange={(e) => setForm({ ...form, helplineNoteAs: e.target.value })}
              placeholder="স্কুলৰ সময়ত মাত্ৰ ফোন কৰিব"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-assamese"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Address (English)</label>
          <input
            type="text"
            value={form.addressEn}
            onChange={(e) => setForm({ ...form, addressEn: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Address (অসমীয়া)</label>
          <input
            type="text"
            value={form.addressAs}
            onChange={(e) => setForm({ ...form, addressAs: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Official Phone (Contact Page)</label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email (Contact Page)</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Office Hours (English)</label>
          <input
            type="text"
            value={form.officeHoursEn}
            onChange={(e) => setForm({ ...form, officeHoursEn: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Office Hours (অসমীয়া)</label>
          <input
            type="text"
            value={form.officeHoursAs}
            onChange={(e) => setForm({ ...form, officeHoursAs: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Google Maps Embed URL</label>
          <input
            type="url"
            value={form.mapEmbedUrl}
            onChange={(e) => setForm({ ...form, mapEmbedUrl: e.target.value })}
            placeholder="https://www.google.com/maps/embed?..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Facebook URL</label>
          <input
            type="url"
            value={form.socialLinks.facebook}
            onChange={(e) =>
              setForm({ ...form, socialLinks: { ...form.socialLinks, facebook: e.target.value } })
            }
            placeholder="https://facebook.com/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">YouTube URL</label>
          <input
            type="url"
            value={form.socialLinks.youtube}
            onChange={(e) =>
              setForm({ ...form, socialLinks: { ...form.socialLinks, youtube: e.target.value } })
            }
            placeholder="https://youtube.com/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Instagram URL</label>
          <input
            type="url"
            value={form.socialLinks.instagram}
            onChange={(e) =>
              setForm({ ...form, socialLinks: { ...form.socialLinks, instagram: e.target.value } })
            }
            placeholder="https://instagram.com/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile App Download URL</label>
          <input
            type="url"
            value={form.appDownloadUrl || ''}
            onChange={(e) => setForm({ ...form, appDownloadUrl: e.target.value })}
            placeholder="https://play.google.com/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {form.mapEmbedUrl && form.mapEmbedUrl.startsWith('https://') && (
        <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[16/6]">
          <iframe
            src={form.mapEmbedUrl}
            title="Live Map Preview"
            className="w-full h-full border-0"
            loading="lazy"
          />
        </div>
      )}
    </div>
  );
}

export function CustomPagesManager({
  pages,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
  onOpenPublicPath,
}: {
  pages: CustomPageItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'customPages', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
  onOpenPublicPath: (path: string) => void;
}) {
  const [editing, setEditing] = useState<CustomPageItem | null>(null);
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setEditing({
      id: `page-${Date.now()}`,
      slug: '',
      titleEn: '',
      titleAs: '',
      subtitleEn: '',
      subtitleAs: '',
      contentEn: '<p></p>',
      contentAs: '',
      status: 'published',
      visible: true,
      scheduledAt: null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const exists = pages.some((p) => p.id === editing.id);
      const next = exists
        ? pages.map((p) => (p.id === editing.id ? editing : p))
        : [editing, ...pages];
      await onSaveSection('customPages', next, exists ? 'EDIT_PAGE' : 'CREATE_PAGE', editing.titleEn || editing.slug);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Custom Pages (Rich Text Editor)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Create formatted institutional pages accessible at <code className="font-mono-tabular">/page/your-slug</code> and link them from Quick Links.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#C9A227]" />
          New Custom Page
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSavePage}
          className="rounded-2xl bg-white border border-[#C9A227]/40 p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              {pages.some((p) => p.id === editing.id) ? 'Edit Page' : 'Create Custom Page'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug *</label>
              <input
                type="text"
                required
                value={editing.slug}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
                  })
                }
                placeholder="e.g. code-of-conduct"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={editing.titleEn}
                onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title (অসমীয়া)</label>
              <input
                type="text"
                value={editing.titleAs}
                onChange={(e) => setEditing({ ...editing, titleAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Publish Status</label>
              <select
                value={editing.status}
                onChange={(e) => setEditing({ ...editing, status: e.target.value as CmsPublishStatus })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="published">Published (Live)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="scheduled">Scheduled Date/Time</option>
              </select>
            </div>
            {editing.status === 'scheduled' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Publish At</label>
                <input
                  type="datetime-local"
                  value={editing.scheduledAt ? editing.scheduledAt.slice(0, 16) : ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={editing.visible}
                onChange={(e) => setEditing({ ...editing, visible: e.target.checked })}
              />
              Visible on website
            </label>
          </div>

          <RichTextEditor
            label="Page Body (English)"
            value={editing.contentEn}
            onChange={(html) => setEditing({ ...editing, contentEn: html })}
          />

          <RichTextEditor
            label="Page Body (অসমীয়া - Optional)"
            value={editing.contentAs}
            onChange={(html) => setEditing({ ...editing, contentAs: html })}
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#C9A227]" />
              {saving ? 'Saving Page...' : 'Save Custom Page'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
        {pages.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No custom pages created yet. Click &ldquo;New Custom Page&rdquo; to create one.
          </div>
        ) : (
          pages.map((pg) => (
            <div key={pg.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[#0B1F4A]">{pg.titleEn}</span>
                  <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    /page/{pg.slug}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      pg.status === 'published' && pg.visible
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {pg.status === 'published' && pg.visible ? 'Live' : pg.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Updated {new Date(pg.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenPublicPath(`/page/${pg.slug}`)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-50"
                >
                  <Globe className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(pg)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: 'Move Page to Trash',
                      message: `Move "${pg.titleEn}" to 30-day Trash?`,
                      confirmLabel: 'Move to Trash',
                      destructive: true,
                      onConfirm: () => onMoveToTrash('customPages', pg.id, pg.titleEn),
                    })
                  }
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function EnquiriesInboxManager({
  enquiries,
  onUpdated,
  onFeedback,
}: {
  enquiries: CmsEnquiryItem[];
  onUpdated: (refId: string, status: EnquiryStatus, staffNote: string) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | EnquiryStatus>('ALL');
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const filtered = enquiries.filter((e) => (filter === 'ALL' ? true : e.status === filter));

  const saveEnquiry = async (item: CmsEnquiryItem, nextStatus: EnquiryStatus) => {
    setSavingId(item.referenceId);
    const note = notesMap[item.referenceId] ?? item.staffNote ?? '';
    try {
      await cmsService.updateEnquiryStatus(item.referenceId, nextStatus, note);
      onUpdated(item.referenceId, nextStatus, note);
      onFeedback(`Enquiry ${item.referenceId} marked as ${nextStatus}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update enquiry.', true);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden shadow-xs">
      <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Inbox className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Admission &amp; Contact Enquiries Inbox ({enquiries.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Website enquiries submitted via Admission &amp; Contact forms. No student ERP records are mixed here.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {(['ALL', 'New', 'Contacted', 'Closed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filter === st
                  ? 'bg-[#0B1F4A] text-white'
                  : 'bg-[#F4F7FB] text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">
          No enquiries in this status filter yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filtered.map((item) => (
            <div key={item.referenceId} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#0B1F4A]">
                      {item.applicantName}
                    </span>
                    <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {item.referenceId}
                    </span>
                    <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded bg-[#FBF6E8] text-[#9A7A16]">
                      {item.type}
                    </span>
                    {item.applyingClass && (
                      <span className="text-[11px] font-semibold text-slate-600">
                        Class: {item.applyingClass}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    Mobile: <span className="font-mono-tabular font-semibold">{item.mobile}</span>
                    {item.email ? ` • ${item.email}` : ''}
                    {item.guardianName ? ` • Guardian: ${item.guardianName}` : ''}
                  </p>
                  <p className="text-sm text-slate-700 bg-[#F4F7FB] rounded-xl p-3 mt-1">
                    {item.message}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(['New', 'Contacted', 'Closed'] as EnquiryStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={savingId === item.referenceId}
                      onClick={() => saveEnquiry(item, st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        item.status === st
                          ? st === 'New'
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : st === 'Contacted'
                              ? 'bg-[#C9A227] border-[#C9A227] text-[#0B1F4A]'
                              : 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={notesMap[item.referenceId] ?? item.staffNote ?? ''}
                  onChange={(e) =>
                    setNotesMap((prev) => ({ ...prev, [item.referenceId]: e.target.value }))
                  }
                  placeholder="Optional internal office follow-up note..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={savingId === item.referenceId}
                  onClick={() => saveEnquiry(item, item.status)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C9A227]" />
                  Save Note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PublishMetaFields({
  status,
  visible,
  scheduledAt,
  onChange,
}: {
  status: CmsPublishStatus;
  visible: boolean;
  scheduledAt?: string | null;
  onChange: (patch: { status: CmsPublishStatus; visible: boolean; scheduledAt: string | null }) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end rounded-xl bg-[#F4F7FB] p-3 border border-slate-200">
      <div>
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
        <select
          value={status}
          onChange={(e) =>
            onChange({
              status: e.target.value as CmsPublishStatus,
              visible,
              scheduledAt: scheduledAt ?? null,
            })
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="published">Published (Live)</option>
          <option value="draft">Draft (Unpublished)</option>
          <option value="scheduled">Scheduled Publish</option>
        </select>
      </div>
      {status === 'scheduled' ? (
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Publish Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={scheduledAt ? scheduledAt.slice(0, 16) : ''}
            onChange={(e) =>
              onChange({
                status,
                visible,
                scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null,
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
        </div>
      ) : (
        <div />
      )}
      <div className="flex items-center sm:justify-end">
        <button
          type="button"
          onClick={() => onChange({ status, visible: !visible, scheduledAt: scheduledAt ?? null })}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border ${
            visible
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-white border-slate-300 text-slate-600'
          }`}
        >
          {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          {visible ? 'Shown on Site' : 'Hidden'}
        </button>
      </div>
    </div>
  );
}
