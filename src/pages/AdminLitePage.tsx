import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CertificateRequestItem, HeroSlide, NoticeItem, SiteContent } from '../types/school';
import { EmptyState, SchoolCrest } from '../components/SchoolCrest';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';

interface AdminOverview {
  erpConnected: boolean;
  smsConfigured: boolean;
  accounts: Array<{
    portalId: string;
    role: string;
    displayName: string;
    maskedMobile: string;
    linkedStudents: Array<{ admissionNo: string; name: string; className: string }>;
    locked: boolean;
    approved: boolean;
    createdAt: string;
  }>;
  enquiries: Array<{
    referenceId: string;
    type: string;
    applicantName: string;
    guardianName?: string;
    applyingClass?: string;
    mobile: string;
    email?: string;
    message: string;
    createdAt: string;
    syncedToErp: boolean;
  }>;
  certificateRequests: CertificateRequestItem[];
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToWebp(
  file: File,
  maxWidth = 1600,
  maxBytes = 300 * 1024
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    let targetWidth = Math.min(img.naturalWidth || maxWidth, maxWidth);
    let targetHeight = Math.round(
      ((img.naturalHeight || maxWidth) / (img.naturalWidth || maxWidth)) * targetWidth
    );

    const encodeAtSize = async (w: number, h: number, quality: number): Promise<Blob | null> => {
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              canvas.toBlob((jpgBlob) => resolve(jpgBlob), 'image/jpeg', quality);
            }
          },
          'image/webp',
          quality
        );
      });
    };

    const qualities = [0.85, 0.76, 0.68, 0.58, 0.48, 0.38];
    let bestBlob: Blob | null = null;

    for (const q of qualities) {
      const blob = await encodeAtSize(targetWidth, targetHeight, q);
      if (!blob) continue;
      bestBlob = blob;
      if (blob.size <= maxBytes) break;
    }

    // If still above 300 KB on high-detail photos, scale down dimensions and re-encode
    if (bestBlob && bestBlob.size > maxBytes && targetWidth > 960) {
      targetWidth = Math.round(targetWidth * 0.75);
      targetHeight = Math.round(targetHeight * 0.75);
      for (const q of [0.72, 0.58, 0.46]) {
        const blob = await encodeAtSize(targetWidth, targetHeight, q);
        if (!blob) continue;
        bestBlob = blob;
        if (blob.size <= maxBytes) break;
      }
    }

    if (!bestBlob) return file;
    const ext = bestBlob.type === 'image/jpeg' ? 'jpg' : 'webp';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'hero-slide';
    return new File([bestBlob], `${baseName}.${ext}`, { type: bestBlob.type });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminLitePage() {
  const { siteContent, refreshSiteContent, adminToken, setAdminToken, navigate } = useApp();

  const [needsClaim, setNeedsClaim] = useState<boolean | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<'content' | 'notices' | 'enquiries' | 'accounts'>('content');
  const [draft, setDraft] = useState<SiteContent | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // New Announcement / Notice / Gallery / Home Media inputs
  const [newAnnouncementEn, setNewAnnouncementEn] = useState('');
  const [newAnnouncementAs, setNewAnnouncementAs] = useState('');
  const [newNoticeTitleEn, setNewNoticeTitleEn] = useState('');
  const [newNoticeTitleAs, setNewNoticeTitleAs] = useState('');
  const [newNoticeDescEn, setNewNoticeDescEn] = useState('');
  const [newNoticeCat, setNewNoticeCat] = useState<NoticeItem['category']>('Notice');
  const [newNoticePdf, setNewNoticePdf] = useState<string | null>(null);

  const [newGalleryTitleEn, setNewGalleryTitleEn] = useState('');
  const [newGalleryTitleAs, setNewGalleryTitleAs] = useState('');
  const [newGalleryCat, setNewGalleryCat] = useState('Academic');
  const [newGallerySubcat, setNewGallerySubcat] = useState('');

  const [newSlideCapEn, setNewSlideCapEn] = useState('');
  const [newSlideTitleEn, setNewSlideTitleEn] = useState('');
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadNote, setHeroUploadNote] = useState<string | null>(null);
  const [heroDropActive, setHeroDropActive] = useState(false);
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [newGlimpseTitleEn, setNewGlimpseTitleEn] = useState('');
  const [newGlimpseTitleAs, setNewGlimpseTitleAs] = useState('');
  const [newGlimpseUrl, setNewGlimpseUrl] = useState('');

  const [newVideoTitleEn, setNewVideoTitleEn] = useState('');
  const [newVideoTitleAs, setNewVideoTitleAs] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoThumb, setNewVideoThumb] = useState<string | null>(null);

  const [newEventTitleEn, setNewEventTitleEn] = useState('');
  const [newEventTitleAs, setNewEventTitleAs] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventDescEn, setNewEventDescEn] = useState('');
  const [newEventImg, setNewEventImg] = useState<string | null>(null);

  const [newImpTitle, setNewImpTitle] = useState('');
  const [newImpUrl, setNewImpUrl] = useState('');
  const [newImpLogo, setNewImpLogo] = useState<string | null>(null);

  const [newDocTitleEn, setNewDocTitleEn] = useState('');
  const [newDocTitleAs, setNewDocTitleAs] = useState('');

  useEffect(() => {
    if (siteContent && !draft) {
      setDraft(JSON.parse(JSON.stringify(siteContent)) as SiteContent);
    }
  }, [siteContent, draft]);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setNeedsClaim(Boolean(d.needsClaim)))
      .catch(() => setNeedsClaim(false));
  }, []);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setOverview((await res.json()) as AdminOverview);
    } else if (res.status === 401) {
      setAdminToken(null);
    }
  }, [adminToken, setAdminToken]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to set admin password.');
        return;
      }
      setAdminToken(data.token);
      setNeedsClaim(false);
      setPasscodeInput('');
    } catch {
      setAuthError('Request failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid passcode.');
        return;
      }
      setAdminToken(data.token);
      setPasscodeInput('');
    } catch {
      setAuthError('Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUploadAsset = async (file: File): Promise<string | null> => {
    if (!adminToken) return null;
    const dataBase64 = await fileToBase64(file);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ mimeType: file.type, dataBase64 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSaveStatus(data.error || 'Upload failed.');
      return null;
    }
    return data.url as string;
  };

  const saveDraftContent = async (updated: SiteContent) => {
    if (!adminToken) return;
    setSaveStatus('Saving...');
    const res = await fetch('/api/admin/site-content', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(updated),
    });
    const data = await res.json();
    if (!res.ok) {
      setSaveStatus(data.error || 'Save failed.');
      return;
    }
    setDraft(updated);
    await refreshSiteContent();
    setSaveStatus('Saved to /data/siteContent.json');
    window.setTimeout(() => setSaveStatus(null), 3000);
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
  };

  if (!adminToken) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F6F8FB] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-white border border-[#0B1F4A]/10 p-8 space-y-6 shadow-xs">
          <div className="flex items-center gap-3.5">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              className="h-14 w-auto shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-semibold text-[#0B1F4A]">
                {needsClaim ? 'First-Run Admin Setup' : 'School Admin-Lite'}
              </h1>
              <p className="text-xs text-slate-500">
                {needsClaim
                  ? 'Create an initial strong admin password to secure /admin-lite.'
                  : 'Enter your school administrator passcode.'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {authError}
            </div>
          )}

          <form onSubmit={needsClaim ? handleClaim : handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {needsClaim ? 'Choose Strong Admin Password' : 'Admin Passcode / Password'}
              </label>
              <input
                type="password"
                required
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
              />
              {needsClaim && (
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Min 8 characters with uppercase, lowercase, number, and symbol.
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={authLoading || needsClaim === null}
              className="w-full py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white font-semibold text-sm"
            >
              {authLoading ? 'Please wait...' : needsClaim ? 'Claim Admin Access' : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full text-center text-xs font-medium text-slate-500 hover:text-[#0B1F4A]"
          >
            Back to Public Website
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      <div className="bg-[#0B1F4A] text-white border-b border-[#C9A227]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              lightOnDark
              className="h-12 w-auto shrink-0"
            />
            <div>
              <h1 className="font-display text-2xl font-semibold">School Admin-Lite</h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Manage /data/siteContent.json, uploads, notices, enquiries, and portal accounts
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {saveStatus && (
              <span className="text-xs font-medium text-[#E6D399]">{saveStatus}</span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'content', label: 'Site Content & Media' },
            { id: 'notices', label: 'Notices & Gallery' },
            { id: 'enquiries', label: `Front Office Enquiries (${overview?.enquiries.length || 0})` },
            { id: 'accounts', label: `Portal Accounts & Certificates` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-[#0B1F4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Site Content & Media */}
        {tab === 'content' && draft && (
          <div className="space-y-6">
            {/* Image Upload Slots */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  label: 'School Logo Upload',
                  current: draft.school.logoUrl,
                  onUploaded: (url: string) =>
                    saveDraftContent({ ...draft, school: { ...draft.school, logoUrl: url } }),
                },
                {
                  label: 'Hero Banner Image',
                  current: draft.hero.bannerImageUrl,
                  onUploaded: (url: string) =>
                    saveDraftContent({ ...draft, hero: { ...draft.hero, bannerImageUrl: url } }),
                },
                {
                  label: 'Principal Portrait',
                  current: draft.principal.photoUrl,
                  onUploaded: (url: string) =>
                    saveDraftContent({
                      ...draft,
                      principal: { ...draft.principal, photoUrl: url },
                    }),
                },
              ].map((slot) => (
                <div
                  key={slot.label}
                  className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5 space-y-3"
                >
                  <p className="text-sm font-semibold text-[#0B1F4A]">{slot.label}</p>
                  {slot.current ? (
                    <img
                      src={slot.current}
                      alt={slot.label}
                      referrerPolicy="no-referrer"
                      className="h-28 w-full object-contain rounded-xl bg-slate-50 border border-slate-200"
                    />
                  ) : (
                    <div className="h-28 rounded-xl bg-[#F6F8FB] border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-500">
                      No image uploaded
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload PNG / JPG
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await handleUploadAsset(file);
                        if (url) await slot.onUploaded(url);
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>

            {/* Editable Fields */}
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-6">
              <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                Principal, About & Contact Information
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Board Affiliation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. SEBA / AHSEC"
                    value={draft.school.boardAffiliation || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        school: { ...draft.school, boardAffiliation: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      School Code
                    </label>
                    <input
                      type="text"
                      value={draft.school.schoolCode || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          school: { ...draft.school, schoolCode: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      UDISE Code
                    </label>
                    <input
                      type="text"
                      value={draft.school.udiseCode || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          school: { ...draft.school, udiseCode: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Header Recognition Badge (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Recognised Senior Secondary"
                    value={draft.school.badgeLabel || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        school: { ...draft.school, badgeLabel: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Footer &ldquo;Designed by&rdquo; Credit
                  </label>
                  <input
                    type="text"
                    value={draft.school.designedBy || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        school: { ...draft.school, designedBy: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Principal Name
                  </label>
                  <input
                    type="text"
                    value={draft.principal.name}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        principal: { ...draft.principal, name: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={draft.contact.phone}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: { ...draft.contact, phone: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={draft.contact.email}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: { ...draft.contact, email: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Google Map Embed URL (https://...)
                  </label>
                  <input
                    type="url"
                    value={draft.contact.mapEmbedUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: { ...draft.contact, mapEmbedUrl: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Facebook Page URL (https://...)
                  </label>
                  <input
                    type="url"
                    value={draft.contact.facebookPageUrl || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: { ...draft.contact, facebookPageUrl: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      YouTube Channel URL
                    </label>
                    <input
                      type="url"
                      value={draft.contact.socialLinks.youtube || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contact: {
                            ...draft.contact,
                            socialLinks: {
                              ...draft.contact.socialLinks,
                              youtube: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile App Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={draft.contact.appDownloadUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contact: { ...draft.contact, appDownloadUrl: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Principal Message (English)
                  </label>
                  <textarea
                    rows={4}
                    value={draft.principal.messageEn}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        principal: { ...draft.principal, messageEn: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Principal Message (অসমীয়া)
                  </label>
                  <textarea
                    rows={4}
                    value={draft.principal.messageAs}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        principal: { ...draft.principal, messageAs: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School History (English)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.about.historyEn}
                    onChange={(e) =>
                      setDraft({ ...draft, about: { ...draft.about, historyEn: e.target.value } })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vision (English)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.about.visionEn}
                    onChange={(e) =>
                      setDraft({ ...draft, about: { ...draft.about, visionEn: e.target.value } })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mission (English)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.about.missionEn}
                    onChange={(e) =>
                      setDraft({ ...draft, about: { ...draft.about, missionEn: e.target.value } })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Ticker Announcements */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-sm font-semibold text-[#0B1F4A]">Homepage Announcement Ticker</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    placeholder="Announcement (English)"
                    value={newAnnouncementEn}
                    onChange={(e) => setNewAnnouncementEn(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="ঘোষণা (অসমীয়া)"
                    value={newAnnouncementAs}
                    onChange={(e) => setNewAnnouncementAs(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAnnouncementEn.trim()) return;
                      const updated: SiteContent = {
                        ...draft,
                        announcements: [
                          {
                            id: `ann-${Date.now()}`,
                            textEn: newAnnouncementEn.trim(),
                            textAs: newAnnouncementAs.trim(),
                            date: new Date().toISOString().slice(0, 10),
                          },
                          ...draft.announcements,
                        ],
                      };
                      setNewAnnouncementEn('');
                      setNewAnnouncementAs('');
                      saveDraftContent(updated);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                {draft.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between text-xs bg-[#F6F8FB] px-4 py-2.5 rounded-xl"
                  >
                    <span>
                      {a.textEn} ({a.date})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        saveDraftContent({
                          ...draft,
                          announcements: draft.announcements.filter((x) => x.id !== a.id),
                        })
                      }
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* 6 Vision & Mission Cards Editor */}
              {draft.visionMissionCards && draft.visionMissionCards.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <p className="text-sm font-semibold text-[#0B1F4A]">
                    Vision & Mission Cards (01–06)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {draft.visionMissionCards.map((card, idx) => (
                      <div
                        key={card.id}
                        className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-4 space-y-2.5"
                      >
                        <p className="font-mono-tabular text-xs font-semibold text-[#9A7A16]">
                          Card {card.number}
                        </p>
                        <input
                          type="text"
                          placeholder="Title (English)"
                          value={card.titleEn}
                          onChange={(e) => {
                            const next = [...(draft.visionMissionCards || [])];
                            next[idx] = { ...card, titleEn: e.target.value };
                            setDraft({ ...draft, visionMissionCards: next });
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="শিৰোনাম (অসমীয়া)"
                          value={card.titleAs}
                          onChange={(e) => {
                            const next = [...(draft.visionMissionCards || [])];
                            next[idx] = { ...card, titleAs: e.target.value };
                            setDraft({ ...draft, visionMissionCards: next });
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <textarea
                          rows={2}
                          placeholder="Description (English)"
                          value={card.descriptionEn}
                          onChange={(e) => {
                            const next = [...(draft.visionMissionCards || [])];
                            next[idx] = { ...card, descriptionEn: e.target.value };
                            setDraft({ ...draft, visionMissionCards: next });
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <textarea
                          rows={2}
                          placeholder="বিৱৰণ (অসমীয়া)"
                          value={card.descriptionAs}
                          onChange={(e) => {
                            const next = [...(draft.visionMissionCards || [])];
                            next[idx] = { ...card, descriptionAs: e.target.value };
                            setDraft({ ...draft, visionMissionCards: next });
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Campus Life Editor */}
              {draft.campusLife && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <p className="text-sm font-semibold text-[#0B1F4A]">
                    Campus Life Slots (Tour, Green Campus, Eco & Waste)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(['tour', 'greenCampus', 'ecoWaste'] as const).map((slotKey) => {
                      const slot = draft.campusLife![slotKey];
                      return (
                        <div
                          key={slotKey}
                          className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-4 space-y-2.5"
                        >
                          <p className="text-xs font-semibold text-[#0B1F4A]">{slot.titleEn}</p>
                          <textarea
                            rows={2}
                            placeholder="Description (English)"
                            value={slot.descriptionEn}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                campusLife: {
                                  ...draft.campusLife!,
                                  [slotKey]: { ...slot, descriptionEn: e.target.value },
                                },
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                          />
                          <textarea
                            rows={2}
                            placeholder="বিৱৰণ (অসমীয়া)"
                            value={slot.descriptionAs}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                campusLife: {
                                  ...draft.campusLife!,
                                  [slotKey]: { ...slot, descriptionAs: e.target.value },
                                },
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                          />
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-[11px] font-semibold cursor-pointer">
                            <Upload className="w-3 h-3" />
                            {slot.imageUrl ? 'Replace Photo' : 'Upload Photo'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const url = await handleUploadAsset(file);
                                if (url) {
                                  await saveDraftContent({
                                    ...draft,
                                    campusLife: {
                                      ...draft.campusLife!,
                                      [slotKey]: { ...slot, imageUrl: url },
                                    },
                                  });
                                }
                              }}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Special Celebration Highlight Editor */}
              {draft.specialCelebration && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <p className="text-sm font-semibold text-[#0B1F4A]">
                    Special Celebration Highlight
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input
                      type="text"
                      placeholder="Celebration Title (English)"
                      value={draft.specialCelebration.titleEn}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          specialCelebration: {
                            ...draft.specialCelebration!,
                            titleEn: e.target.value,
                          },
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="উদযাপনৰ শিৰোনাম (অসমীয়া)"
                      value={draft.specialCelebration.titleAs}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          specialCelebration: {
                            ...draft.specialCelebration!,
                            titleAs: e.target.value,
                          },
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Date (e.g. 2026-11-14)"
                      value={draft.specialCelebration.date}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          specialCelebration: {
                            ...draft.specialCelebration!,
                            date: e.target.value,
                          },
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <textarea
                      rows={3}
                      placeholder="Celebration Description (English)"
                      value={draft.specialCelebration.descriptionEn}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          specialCelebration: {
                            ...draft.specialCelebration!,
                            descriptionEn: e.target.value,
                          },
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={3}
                      placeholder="উদযাপনৰ বিৱৰণ (অসমীয়া)"
                      value={draft.specialCelebration.descriptionAs}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          specialCelebration: {
                            ...draft.specialCelebration!,
                            descriptionAs: e.target.value,
                          },
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {draft.specialCelebration.imageUrl
                      ? 'Replace Celebration Photo'
                      : 'Upload Celebration Photo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await handleUploadAsset(file);
                        if (url) {
                          await saveDraftContent({
                            ...draft,
                            specialCelebration: {
                              ...draft.specialCelebration!,
                              imageUrl: url,
                            },
                          });
                        }
                      }}
                    />
                  </label>
                </div>
              )}

              {/* Hero Slider Manager */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1F4A]">
                      Hero Slider Manager (WebP &lt; 300 KB)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Drag &amp; drop multiple photos, edit titles/captions, reorder slides, or toggle visibility.
                    </p>
                  </div>
                  {(draft.heroSlides || []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => saveDraftContent(draft)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold hover:bg-[#132E6B]"
                    >
                      Save Slider Changes
                    </button>
                  )}
                </div>

                {/* Optional default title/caption for batch uploads */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Optional Default Title (applied to uploaded photos)"
                    value={newSlideTitleEn}
                    onChange={(e) => setNewSlideTitleEn(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Optional Default Caption"
                    value={newSlideCapEn}
                    onChange={(e) => setNewSlideCapEn(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {/* Drag & Drop Multi-Upload Zone */}
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHeroDropActive(true);
                  }}
                  onDragLeave={() => setHeroDropActive(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setHeroDropActive(false);
                    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
                      f.type.startsWith('image/')
                    );
                    if (files.length === 0 || heroUploading) return;
                    setHeroUploading(true);
                    setHeroUploadNote(`Compressing & uploading ${files.length} photo(s)...`);
                    try {
                      const existing = [...(draft.heroSlides || [])];
                      let nextOrder = existing.length;
                      const added: HeroSlide[] = [];
                      for (let i = 0; i < files.length; i += 1) {
                        const compressed = await compressImageToWebp(files[i]);
                        const url = await handleUploadAsset(compressed);
                        if (url) {
                          added.push({
                            id: `slide-${Date.now()}-${i}`,
                            image: url,
                            imageUrl: url,
                            title: newSlideTitleEn.trim(),
                            caption: newSlideCapEn.trim(),
                            captionEn: newSlideCapEn.trim(),
                            captionAs: '',
                            order: nextOrder,
                            active: true,
                          });
                          nextOrder += 1;
                        }
                      }
                      if (added.length > 0) {
                        await saveDraftContent({
                          ...draft,
                          heroSlides: [...existing, ...added],
                        });
                        setNewSlideTitleEn('');
                        setNewSlideCapEn('');
                        setHeroUploadNote(`Added ${added.length} slide(s) compressed to WebP.`);
                      }
                    } finally {
                      setHeroUploading(false);
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
                    heroDropActive
                      ? 'border-[#C9A227] bg-[#FBF6E8]'
                      : 'border-slate-300 bg-[#F6F8FB] hover:border-[#0B1F4A]/40'
                  }`}
                >
                  <Upload className="w-5 h-5 text-[#0B1F4A]" />
                  <span className="text-xs font-semibold text-[#0B1F4A]">
                    {heroUploading
                      ? 'Compressing & uploading...'
                      : 'Drag & drop multiple campus photos here, or click to select'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Auto-compressed in browser to WebP (&lt; 300 KB) before upload
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={heroUploading}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      if (files.length === 0 || heroUploading) return;
                      setHeroUploading(true);
                      setHeroUploadNote(`Compressing & uploading ${files.length} photo(s)...`);
                      try {
                        const existing = [...(draft.heroSlides || [])];
                        let nextOrder = existing.length;
                        const added: HeroSlide[] = [];
                        for (let i = 0; i < files.length; i += 1) {
                          const compressed = await compressImageToWebp(files[i]);
                          const url = await handleUploadAsset(compressed);
                          if (url) {
                            added.push({
                              id: `slide-${Date.now()}-${i}`,
                              image: url,
                              imageUrl: url,
                              title: newSlideTitleEn.trim(),
                              caption: newSlideCapEn.trim(),
                              captionEn: newSlideCapEn.trim(),
                              captionAs: '',
                              order: nextOrder,
                              active: true,
                            });
                            nextOrder += 1;
                          }
                        }
                        if (added.length > 0) {
                          await saveDraftContent({
                            ...draft,
                            heroSlides: [...existing, ...added],
                          });
                          setNewSlideTitleEn('');
                          setNewSlideCapEn('');
                          setHeroUploadNote(`Added ${added.length} slide(s) compressed to WebP.`);
                        }
                      } finally {
                        setHeroUploading(false);
                      }
                    }}
                  />
                </label>

                {heroUploadNote && (
                  <p className="text-xs text-[#0B1F4A] font-medium">{heroUploadNote}</p>
                )}

                {(draft.heroSlides || []).length > 0 && (
                  <div className="space-y-2.5">
                    {[...(draft.heroSlides || [])]
                      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                      .map((slide, idx, arr) => {
                        const reorderSlides = (fromIdx: number, toIdx: number) => {
                          if (toIdx < 0 || toIdx >= arr.length || fromIdx === toIdx) return;
                          const reordered = [...arr];
                          const [moved] = reordered.splice(fromIdx, 1);
                          reordered.splice(toIdx, 0, moved);
                          const normalized = reordered.map((s, orderIdx) => ({
                            ...s,
                            order: orderIdx,
                          }));
                          saveDraftContent({ ...draft, heroSlides: normalized });
                        };

                        const isActive = slide.active !== false;
                        return (
                          <div
                            key={slide.id}
                            draggable
                            onDragStart={() => setDragSlideId(slide.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (!dragSlideId || dragSlideId === slide.id) return;
                              const fromIdx = arr.findIndex((s) => s.id === dragSlideId);
                              setDragSlideId(null);
                              if (fromIdx >= 0) reorderSlides(fromIdx, idx);
                            }}
                            onDragEnd={() => setDragSlideId(null)}
                            className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border transition-colors ${
                              isActive
                                ? 'border-slate-200 bg-[#F6F8FB]'
                                : 'border-slate-200 bg-slate-100/70 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className="cursor-grab text-slate-400 hover:text-slate-600"
                                title="Drag to reorder"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>
                              <img
                                src={slide.image || slide.imageUrl}
                                alt={slide.title || slide.caption || 'Hero slide'}
                                referrerPolicy="no-referrer"
                                className="w-24 h-16 rounded-lg object-cover border border-slate-200 bg-white"
                              />
                            </div>

                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="Slide Title (optional)"
                                value={slide.title || ''}
                                onChange={(e) => {
                                  const nextSlides = (draft.heroSlides || []).map((x) =>
                                    x.id === slide.id ? { ...x, title: e.target.value } : x
                                  );
                                  setDraft({ ...draft, heroSlides: nextSlides });
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Short Caption (optional)"
                                value={slide.caption ?? slide.captionEn ?? ''}
                                onChange={(e) => {
                                  const nextSlides = (draft.heroSlides || []).map((x) =>
                                    x.id === slide.id
                                      ? { ...x, caption: e.target.value, captionEn: e.target.value }
                                      : x
                                  );
                                  setDraft({ ...draft, heroSlides: nextSlides });
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 justify-end">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => reorderSlides(idx, idx - 1)}
                                title="Move Up"
                                className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => reorderSlides(idx, idx + 1)}
                                title="Move Down"
                                className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSlides = (draft.heroSlides || []).map((x) =>
                                    x.id === slide.id ? { ...x, active: !isActive } : x
                                  );
                                  saveDraftContent({ ...draft, heroSlides: nextSlides });
                                }}
                                title={isActive ? 'Hide slide' : 'Activate slide'}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-200 text-slate-600 border-slate-300'
                                }`}
                              >
                                {isActive ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5" /> Active
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" /> Hidden
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const remaining = (draft.heroSlides || [])
                                    .filter((x) => x.id !== slide.id)
                                    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                                    .map((s, orderIdx) => ({ ...s, order: orderIdx }));
                                  saveDraftContent({ ...draft, heroSlides: remaining });
                                }}
                                title="Delete slide"
                                className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Important Links Manager */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-sm font-semibold text-[#0B1F4A]">Important Links (Partner / Board Logos)</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    placeholder="Portal / Board Name (e.g. AHSEC, SEBA)"
                    value={newImpTitle}
                    onChange={(e) => setNewImpTitle(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="url"
                    placeholder="URL (https://...)"
                    value={newImpUrl}
                    onChange={(e) => setNewImpUrl(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    {newImpLogo ? 'Logo Ready' : 'Logo (Optional)'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await handleUploadAsset(f);
                        if (url) setNewImpLogo(url);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newImpTitle.trim() || !newImpUrl.trim()) return;
                      const updated: SiteContent = {
                        ...draft,
                        importantLinks: [
                          ...(draft.importantLinks || []),
                          {
                            id: `imp-${Date.now()}`,
                            title: newImpTitle.trim(),
                            url: newImpUrl.trim(),
                            logoUrl: newImpLogo,
                          },
                        ],
                      };
                      setNewImpTitle('');
                      setNewImpUrl('');
                      setNewImpLogo(null);
                      saveDraftContent(updated);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                {(draft.importantLinks || []).map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center justify-between text-xs bg-[#F6F8FB] px-4 py-2 rounded-xl"
                  >
                    <span>
                      <strong>{link.title}</strong> · {link.url}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        saveDraftContent({
                          ...draft,
                          importantLinks: (draft.importantLinks || []).filter((x) => x.id !== link.id),
                        })
                      }
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Footer Downloads Manager */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-sm font-semibold text-[#0B1F4A]">Footer Downloads (PDF Documents)</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    placeholder="Document Title (English)"
                    value={newDocTitleEn}
                    onChange={(e) => setNewDocTitleEn(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="নথিৰ শিৰোনাম (অসমীয়া)"
                    value={newDocTitleAs}
                    onChange={(e) => setNewDocTitleAs(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    Add &amp; Upload PDF
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await handleUploadAsset(f);
                        if (!url) return;
                        const updated: SiteContent = {
                          ...draft,
                          downloads: [
                            ...(draft.downloads || []),
                            {
                              id: `dl-${Date.now()}`,
                              titleEn: newDocTitleEn.trim() || f.name,
                              titleAs: newDocTitleAs.trim(),
                              fileUrl: url,
                            },
                          ],
                        };
                        setNewDocTitleEn('');
                        setNewDocTitleAs('');
                        saveDraftContent(updated);
                      }}
                    />
                  </label>
                </div>
                {(draft.downloads || []).map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between text-xs bg-[#F6F8FB] px-4 py-2 rounded-xl"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-[#0B1F4A] truncate">{doc.titleEn}</span>
                      <span className="text-slate-500 shrink-0">
                        {doc.fileUrl ? 'PDF Attached' : 'No file yet'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold cursor-pointer">
                        {doc.fileUrl ? 'Replace PDF' : 'Upload PDF'}
                        <input
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await handleUploadAsset(f);
                            if (!url) return;
                            saveDraftContent({
                              ...draft,
                              downloads: (draft.downloads || []).map((x) =>
                                x.id === doc.id ? { ...x, fileUrl: url } : x
                              ),
                            });
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          saveDraftContent({
                            ...draft,
                            downloads: (draft.downloads || []).filter((x) => x.id !== doc.id),
                          })
                        }
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => saveDraftContent(draft)}
                className="px-6 py-3 rounded-xl bg-[#C9A227] hover:bg-[#b8921f] text-[#071535] font-semibold text-sm"
              >
                Save All Site Content Changes
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Notices & Gallery */}
        {tab === 'notices' && draft && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Add Notice */}
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#0B1F4A]">
                <FileText className="w-5 h-5 text-[#C9A227]" />
                <h2 className="font-display text-xl font-semibold">Publish Notice</h2>
              </div>
              <input
                type="text"
                placeholder="Notice Title (English)"
                value={newNoticeTitleEn}
                onChange={(e) => setNewNoticeTitleEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="জাননীৰ শিৰোনাম (অসমীয়া)"
                value={newNoticeTitleAs}
                onChange={(e) => setNewNoticeTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={newNoticeCat}
                onChange={(e) => setNewNoticeCat(e.target.value as NoticeItem['category'])}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Notice">Notice</option>
                <option value="Event">Event</option>
                <option value="Circular">Circular</option>
                <option value="Exam">Exam</option>
              </select>
              <textarea
                rows={3}
                placeholder="Description"
                value={newNoticeDescEn}
                onChange={(e) => setNewNoticeDescEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {newNoticePdf ? 'PDF Attached' : 'Attach PDF (Optional)'}
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await handleUploadAsset(f);
                    if (url) setNewNoticePdf(url);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!newNoticeTitleEn.trim()) return;
                  const updated: SiteContent = {
                    ...draft,
                    notices: [
                      {
                        id: `not-${Date.now()}`,
                        titleEn: newNoticeTitleEn.trim(),
                        titleAs: newNoticeTitleAs.trim(),
                        descriptionEn: newNoticeDescEn.trim(),
                        descriptionAs: '',
                        category: newNoticeCat,
                        date: new Date().toISOString().slice(0, 10),
                        pdfUrl: newNoticePdf,
                      },
                      ...draft.notices,
                    ],
                  };
                  setNewNoticeTitleEn('');
                  setNewNoticeTitleAs('');
                  setNewNoticeDescEn('');
                  setNewNoticePdf(null);
                  saveDraftContent(updated);
                }}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                Publish Notice
              </button>
            </div>

            {/* Upload Gallery Photo */}
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#0B1F4A]">
                <ImageIcon className="w-5 h-5 text-[#C9A227]" />
                <h2 className="font-display text-xl font-semibold">Upload Gallery Photo</h2>
              </div>
              <input
                type="text"
                placeholder="Event / Photo Title (English)"
                value={newGalleryTitleEn}
                onChange={(e) => setNewGalleryTitleEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="ফটোৰ শিৰোনাম (অসমীয়া)"
                value={newGalleryTitleAs}
                onChange={(e) => setNewGalleryTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={newGalleryCat}
                  onChange={(e) => setNewGalleryCat(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Academic">Academic</option>
                  <option value="Cultural">Cultural</option>
                  <option value="Sports">Sports</option>
                  <option value="Celebrations">Celebrations</option>
                </select>
                <input
                  type="text"
                  placeholder="Activity (e.g. Lecture, Webinar, Lab)"
                  value={newGallerySubcat}
                  onChange={(e) => setNewGallerySubcat(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Choose Image & Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await handleUploadAsset(f);
                    if (!url) return;
                    const updated: SiteContent = {
                      ...draft,
                      gallery: [
                        {
                          id: `gal-${Date.now()}`,
                          titleEn: newGalleryTitleEn.trim() || f.name,
                          titleAs: newGalleryTitleAs.trim(),
                          category: newGalleryCat,
                          subcategory: newGallerySubcat.trim() || undefined,
                          imageUrl: url,
                          uploadedAt: new Date().toISOString().slice(0, 10),
                        },
                        ...draft.gallery,
                      ],
                    };
                    setNewGalleryTitleEn('');
                    setNewGalleryTitleAs('');
                    setNewGallerySubcat('');
                    saveDraftContent(updated);
                  }}
                />
              </label>

              {draft.gallery.length > 0 && (
                <div className="grid grid-cols-3 gap-3 pt-2">
                  {draft.gallery.map((g) => (
                    <div key={g.id} className="relative rounded-xl overflow-hidden border border-slate-200">
                      <img
                        src={g.imageUrl}
                        alt={g.titleEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-20 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          saveDraftContent({
                            ...draft,
                            gallery: draft.gallery.filter((x) => x.id !== g.id),
                          })
                        }
                        className="absolute top-1 right-1 p-1 rounded bg-white/90 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Glimpses (2 Homepage YouTube Video Slots) */}
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                Glimpses (YouTube Highlights)
              </h2>
              <input
                type="text"
                placeholder="Video Title (English)"
                value={newGlimpseTitleEn}
                onChange={(e) => setNewGlimpseTitleEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="শিৰোনাম (অসমীয়া)"
                value={newGlimpseTitleAs}
                onChange={(e) => setNewGlimpseTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder="YouTube URL (https://www.youtube.com/watch?v=...)"
                value={newGlimpseUrl}
                onChange={(e) => setNewGlimpseUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newGlimpseUrl.trim()) return;
                  const updated: SiteContent = {
                    ...draft,
                    glimpses: [
                      ...(draft.glimpses || []),
                      {
                        id: `gl-${Date.now()}`,
                        titleEn: newGlimpseTitleEn.trim() || 'Campus Glimpse',
                        titleAs: newGlimpseTitleAs.trim(),
                        youtubeUrl: newGlimpseUrl.trim(),
                      },
                    ],
                  };
                  setNewGlimpseTitleEn('');
                  setNewGlimpseTitleAs('');
                  setNewGlimpseUrl('');
                  saveDraftContent(updated);
                }}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                Add Glimpse Video
              </button>
              {(draft.glimpses || []).map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between text-xs bg-[#F6F8FB] px-3 py-2 rounded-xl"
                >
                  <span className="truncate">{v.titleEn}</span>
                  <button
                    type="button"
                    onClick={() =>
                      saveDraftContent({
                        ...draft,
                        glimpses: (draft.glimpses || []).filter((x) => x.id !== v.id),
                      })
                    }
                    className="text-red-600 ml-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Video Gallery (4 Cards Row) */}
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                Video Gallery
              </h2>
              <input
                type="text"
                placeholder="Video Title (English)"
                value={newVideoTitleEn}
                onChange={(e) => setNewVideoTitleEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="শিৰোনাম (অসমীয়া)"
                value={newVideoTitleAs}
                onChange={(e) => setNewVideoTitleAs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder="YouTube URL (https://www.youtube.com/watch?v=...)"
                value={newVideoUrl}
                onChange={(e) => setNewVideoUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {newVideoThumb ? 'Thumbnail Uploaded' : 'Upload Thumbnail (Optional)'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await handleUploadAsset(f);
                    if (url) setNewVideoThumb(url);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!newVideoUrl.trim()) return;
                  const updated: SiteContent = {
                    ...draft,
                    videoGallery: [
                      ...(draft.videoGallery || []),
                      {
                        id: `vg-${Date.now()}`,
                        titleEn: newVideoTitleEn.trim() || 'School Video',
                        titleAs: newVideoTitleAs.trim(),
                        youtubeUrl: newVideoUrl.trim(),
                        thumbnailUrl: newVideoThumb,
                      },
                    ],
                  };
                  setNewVideoTitleEn('');
                  setNewVideoTitleAs('');
                  setNewVideoUrl('');
                  setNewVideoThumb(null);
                  saveDraftContent(updated);
                }}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                Add to Video Gallery
              </button>
              {(draft.videoGallery || []).map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between text-xs bg-[#F6F8FB] px-3 py-2 rounded-xl"
                >
                  <span className="truncate">{v.titleEn}</span>
                  <button
                    type="button"
                    onClick={() =>
                      saveDraftContent({
                        ...draft,
                        videoGallery: (draft.videoGallery || []).filter((x) => x.id !== v.id),
                      })
                    }
                    className="text-red-600 ml-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* News & Events Carousel */}
            <div className="lg:col-span-2 rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                News &amp; Events Carousel
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Event Title (English)"
                  value={newEventTitleEn}
                  onChange={(e) => setNewEventTitleEn(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="শিৰোনাম (অসমীয়া)"
                  value={newEventTitleAs}
                  onChange={(e) => setNewEventTitleAs(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="date"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Event Details (English)"
                value={newEventDescEn}
                onChange={(e) => setNewEventDescEn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {newEventImg ? 'Photo Uploaded' : 'Upload Event Photo (Optional)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await handleUploadAsset(f);
                      if (url) setNewEventImg(url);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!newEventTitleEn.trim()) return;
                    const updated: SiteContent = {
                      ...draft,
                      newsEvents: [
                        {
                          id: `ev-${Date.now()}`,
                          titleEn: newEventTitleEn.trim(),
                          titleAs: newEventTitleAs.trim(),
                          descriptionEn: newEventDescEn.trim(),
                          descriptionAs: '',
                          date: newEventDate || new Date().toISOString().slice(0, 10),
                          imageUrl: newEventImg,
                        },
                        ...(draft.newsEvents || []),
                      ],
                    };
                    setNewEventTitleEn('');
                    setNewEventTitleAs('');
                    setNewEventDate('');
                    setNewEventDescEn('');
                    setNewEventImg(null);
                    saveDraftContent(updated);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                >
                  Publish News / Event
                </button>
              </div>
              {(draft.newsEvents || []).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between text-xs bg-[#F6F8FB] px-4 py-2.5 rounded-xl"
                >
                  <span>
                    <strong>{ev.titleEn}</strong> ({ev.date})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      saveDraftContent({
                        ...draft,
                        newsEvents: (draft.newsEvents || []).filter((x) => x.id !== ev.id),
                      })
                    }
                    className="text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Front Office Enquiries */}
        {tab === 'enquiries' && (
          <div className="space-y-4">
            {overview && overview.enquiries.length > 0 ? (
              <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
                {overview.enquiries.map((enq) => (
                  <div key={enq.referenceId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#0B1F4A]">
                        {enq.applicantName}{' '}
                        <span className="font-mono-tabular text-xs text-slate-500">
                          ({enq.referenceId})
                        </span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {enq.type} · Mobile: {enq.mobile}{' '}
                        {enq.applyingClass ? `· Class: ${enq.applyingClass}` : ''}
                      </p>
                      {enq.message && <p className="text-xs text-slate-500">{enq.message}</p>}
                    </div>
                    <span className="text-xs font-semibold text-slate-600">
                      {enq.syncedToErp ? 'Synced to ERP' : 'Local Front Office Queue'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No enquiries yet" description="Admission and contact enquiries will appear here." />
            )}
          </div>
        )}

        {/* Tab 4: Portal Accounts & Certificate Requests */}
        {tab === 'accounts' && (
          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#0B1F4A]">
                <Users className="w-5 h-5 text-[#C9A227]" />
                <h2 className="font-display text-xl font-semibold">Registered Portal Accounts</h2>
              </div>
              {overview && overview.accounts.length > 0 ? (
                <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
                  {overview.accounts.map((acc) => (
                    <div key={acc.portalId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-mono-tabular text-sm font-semibold text-[#0B1F4A]">
                          {acc.portalId} · {acc.displayName}
                        </p>
                        <p className="text-xs text-slate-500">
                          Role: {acc.role} · Mobile: {acc.maskedMobile} · Linked:{' '}
                          {acc.linkedStudents.map((s) => s.admissionNo).join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/accounts/${encodeURIComponent(acc.portalId)}`, {
                              method: 'PATCH',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${adminToken}`,
                              },
                              body: JSON.stringify({ locked: !acc.locked }),
                            });
                            loadOverview();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
                        >
                          {acc.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {acc.locked ? 'Unlock' : 'Lock'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState compact title="No portal accounts yet" description="Accounts created via ERP-verified registration appear here." />
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#0B1F4A]">
                <CheckCircle2 className="w-5 h-5 text-[#C9A227]" />
                <h2 className="font-display text-xl font-semibold">Certificate Requests</h2>
              </div>
              {overview && overview.certificateRequests.length > 0 ? (
                <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
                  {overview.certificateRequests.map((cert) => (
                    <div key={cert.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#0B1F4A]">
                          {cert.type} · Adm. {cert.admissionNo} ({cert.id})
                        </p>
                        <p className="text-xs text-slate-500">{cert.reason}</p>
                      </div>
                      <select
                        value={cert.status}
                        onChange={async (e) => {
                          await fetch(`/api/admin/certificates/${encodeURIComponent(cert.id)}`, {
                            method: 'PATCH',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminToken}`,
                            },
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          loadOverview();
                        }}
                        className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold bg-white"
                      >
                        <option value="Requested">Requested</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Ready for Collection">Ready for Collection</option>
                        <option value="Issued">Issued</option>
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState compact title="No certificate requests yet" />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
