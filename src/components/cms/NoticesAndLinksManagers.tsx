import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Megaphone,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AnnouncementItem,
  CmsPublishStatus,
  NoticeItem,
  QuickLinkConfigItem,
  QuickLinkIconName,
} from '../../types/school';
import { cmsService } from '../../services/cms';
import { erpService } from '../../services/erp';
import { PublishMetaFields } from './InstitutionalManagers';
import type { ConfirmRequest } from './StaffUsersAndLogsPanel';

const QUICK_LINK_ICONS: QuickLinkIconName[] = [
  'Lock',
  'UserCheck',
  'FileCheck2',
  'Award',
  'Clock',
  'Calendar',
  'GraduationCap',
  'Download',
  'Bell',
  'Shield',
  'Bus',
  'Users',
  'BookOpen',
  'Sparkles',
  'MessageSquare',
  'Link2',
  'FileText',
  'KeyRound',
  'HelpCircle',
  'ClipboardList',
  'CreditCard',
  'CheckSquare',
  'Phone',
  'Building2',
  'Compass',
  'UserPlus',
  'AlertCircle',
];

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export function NoticesManager({
  notices,
  erpConnected,
  onSaveSection,
  onMoveToTrash,
  onErpNoticePublished,
  requestConfirm,
  onFeedback,
}: {
  notices: NoticeItem[];
  erpConnected: boolean;
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'notices', id: string, title: string) => Promise<void>;
  onErpNoticePublished: (notices: NoticeItem[]) => void;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [editing, setEditing] = useState<NoticeItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // ERP notice import state
  const [erpNotices, setErpNotices] = useState<NoticeItem[]>([]);
  const [loadingErp, setLoadingErp] = useState(false);
  const [showErpDrawer, setShowErpDrawer] = useState(false);

  const loadErpNotices = async () => {
    setLoadingErp(true);
    try {
      const res = await erpService.getNotices();
      setErpNotices(res.notices || []);
    } catch {
      setErpNotices([]);
    } finally {
      setLoadingErp(false);
    }
  };

  useEffect(() => {
    if (showErpDrawer) {
      loadErpNotices();
    }
  }, [showErpDrawer]);

  const startNew = () => {
    setEditing({
      id: `notice-${Date.now()}`,
      titleEn: '',
      titleAs: '',
      descriptionEn: '',
      descriptionAs: '',
      date: todayIsoDate(),
      category: 'General',
      pdfUrl: null,
      attachmentUrl: null,
      isNew: true,
      pinned: false,
      status: 'published',
      visible: true,
      scheduledAt: null,
      source: 'cms',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const exists = notices.some((n) => n.id === editing.id);
      const next = exists
        ? notices.map((n) => (n.id === editing.id ? editing : n))
        : [editing, ...notices];
      await onSaveSection(
        'notices',
        next,
        exists ? 'EDIT_NOTICE' : 'CREATE_NOTICE',
        editing.titleEn || editing.id
      );
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const toggleNoticeFlag = async (
    item: NoticeItem,
    patch: Partial<NoticeItem>,
    actionLabel: string
  ) => {
    const updated = { ...item, ...patch };
    const next = notices.map((n) => (n.id === item.id ? updated : n));
    await onSaveSection('notices', next, actionLabel, item.titleEn || item.id);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Notices &amp; Notifications ({notices.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Notices marked &ldquo;NEW&rdquo; automatically clear their badge after 7 days. Pinned notices stay at the top.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowErpDrawer((s) => !s)}
            className="px-3.5 py-2 rounded-xl border border-[#0B1F4A]/20 bg-[#FBF6E8] text-[#0B1F4A] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#9A7A16]" />
            Import from ERP Notice Board
          </button>
          <button
            type="button"
            onClick={startNew}
            className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#C9A227]" />
            Add Notice
          </button>
        </div>
      </div>

      {showErpDrawer && (
        <div className="rounded-2xl bg-white border border-[#C9A227]/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1F4A]">
              ERP Notice Board ({erpConnected ? 'Connected' : 'Not connected'})
            </h3>
            <button
              type="button"
              onClick={() => setShowErpDrawer(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          {!erpConnected ? (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              ERP Not connected. Configure <code className="font-mono-tabular">ERP_API_BASE_URL</code> and{' '}
              <code className="font-mono-tabular">ERP_API_KEY</code> in server environment secrets to publish ERP circulars directly to the website.
            </p>
          ) : loadingErp ? (
            <p className="text-xs text-slate-500">Loading ERP notices...</p>
          ) : erpNotices.length === 0 ? (
            <p className="text-xs text-slate-500">No ERP notices available right now.</p>
          ) : (
            <div className="space-y-2">
              {erpNotices.map((en) => (
                <div
                  key={en.id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B1F4A]">{en.titleEn}</p>
                    <p className="text-xs text-slate-500">
                      {en.date} • {en.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await cmsService.publishErpNotice(en);
                        onErpNoticePublished(res.notices);
                        onFeedback(`Published ERP notice "${en.titleEn}" to website.`);
                      } catch (err) {
                        onFeedback(err instanceof Error ? err.message : 'Failed to publish.', true);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold shrink-0"
                  >
                    Publish to Website
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#C9A227]/50 p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              {notices.some((n) => n.id === editing.id) ? 'Edit Notice' : 'Add New Notice'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={editing.date}
                onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as NoticeItem['category'] })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Admission">Admission</option>
                <option value="Exam">Exam</option>
                <option value="Holiday">Holiday</option>
                <option value="Result">Result</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                PDF or Image Attachment (max 5 MB)
              </label>
              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading...' : editing.pdfUrl ? 'Replace File' : 'Upload PDF/Image'}
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploading(true);
                      try {
                        const url = await cmsService.uploadFile(f);
                        setEditing((prev) =>
                          prev ? { ...prev, pdfUrl: url, attachmentUrl: url } : prev
                        );
                      } catch (err) {
                        onFeedback(err instanceof Error ? err.message : 'Upload failed.', true);
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
                {editing.pdfUrl && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, pdfUrl: null, attachmentUrl: null })}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (English)</label>
              <textarea
                rows={3}
                value={editing.descriptionEn}
                onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description (অসমীয়া)</label>
              <textarea
                rows={3}
                value={editing.descriptionAs}
                onChange={(e) => setEditing({ ...editing, descriptionAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isNew)}
                onChange={(e) => setEditing({ ...editing, isNew: e.target.checked })}
              />
              Mark as NEW (auto-expires after 7 days)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.pinned)}
                onChange={(e) => setEditing({ ...editing, pinned: e.target.checked })}
              />
              Pin to top of notice board
            </label>
          </div>

          <PublishMetaFields
            status={editing.status || 'published'}
            visible={editing.visible !== false}
            scheduledAt={editing.scheduledAt}
            onChange={(patch) => setEditing({ ...editing, ...patch })}
          />

          {/* Live Preview */}
          <div className="rounded-xl border border-slate-200 p-4 bg-[#F4F7FB]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Live Card Preview
            </p>
            <div className="rounded-xl bg-white p-4 border border-[#0B1F4A]/10 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[11px] font-mono-tabular text-slate-500">{editing.date}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#0B1F4A] text-white">
                    {editing.category}
                  </span>
                  {editing.isNew && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-600 text-white">
                      NEW
                    </span>
                  )}
                  {editing.pinned && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FBF6E8] text-[#9A7A16] border border-[#C9A227]/40">
                      PINNED
                    </span>
                  )}
                </div>
                <p className="font-semibold text-sm text-[#0B1F4A]">
                  {editing.titleEn || 'Notice title preview'}
                </p>
                {editing.descriptionEn && (
                  <p className="text-xs text-slate-600 mt-1">{editing.descriptionEn}</p>
                )}
              </div>
            </div>
          </div>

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
              {saving ? 'Saving...' : 'Save Notice'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
        {notices.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No notices published yet. Click &ldquo;Add Notice&rdquo; to publish your first school notice.
          </div>
        ) : (
          notices.map((item) => (
            <div key={item.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-xs text-slate-500">{item.date}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0B1F4A]/10 text-[#0B1F4A]">
                    {item.category}
                  </span>
                  {item.isNew && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-600 text-white">
                      NEW
                    </span>
                  )}
                  {item.pinned && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FBF6E8] text-[#9A7A16] border border-[#C9A227]/40">
                      PINNED
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      item.status !== 'draft' && item.visible !== false
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.visible === false ? 'Hidden' : item.status || 'published'}
                  </span>
                </div>
                <p className="font-semibold text-sm text-[#0B1F4A]">{item.titleEn}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleNoticeFlag(item, { pinned: !item.pinned }, item.pinned ? 'UNPIN_NOTICE' : 'PIN_NOTICE')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 ${
                    item.pinned
                      ? 'bg-[#FBF6E8] border-[#C9A227] text-[#9A7A16]'
                      : 'bg-white border-slate-300 text-slate-600'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  {item.pinned ? 'Pinned' : 'Pin'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toggleNoticeFlag(
                      item,
                      { visible: item.visible === false ? true : false },
                      item.visible === false ? 'PUBLISH_NOTICE' : 'HIDE_NOTICE'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 inline-flex items-center gap-1"
                >
                  {item.visible === false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {item.visible === false ? 'Show' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: 'Move Notice to Trash',
                      message: `Move "${item.titleEn}" to 30-day Trash?`,
                      confirmLabel: 'Move to Trash',
                      destructive: true,
                      onConfirm: () => onMoveToTrash('notices', item.id, item.titleEn),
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

export function TickerManager({
  items,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
}: {
  items: AnnouncementItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'announcements', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
}) {
  const [editing, setEditing] = useState<AnnouncementItem | null>(null);
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setEditing({
      id: `tick-${Date.now()}`,
      textEn: '',
      textAs: '',
      date: todayIsoDate(),
      linkUrl: '',
      openInNewTab: false,
      order: items.length,
      status: 'published',
      visible: true,
      scheduledAt: null,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const exists = items.some((x) => x.id === editing.id);
      const next = exists
        ? items.map((x) => (x.id === editing.id ? editing : x))
        : [editing, ...items];
      await onSaveSection('announcements', next, exists ? 'EDIT_TICKER' : 'ADD_TICKER', editing.textEn);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const moveOrder = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const reindexed = copy.map((x, i) => ({ ...x, order: i }));
    await onSaveSection('announcements', reindexed, 'REORDER_TICKER', 'Latest Updates Ticker');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Latest Updates Ticker ({items.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            One-line scrolling announcements below the hero banner. Supports optional internal or external links.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#C9A227]" />
          Add Update Line
        </button>
      </div>

      {/* Live Ticker Preview */}
      {items.filter((i) => i.visible !== false && i.status !== 'draft').length > 0 && (
        <div className="rounded-xl bg-[#0B1F4A] text-white px-4 py-2.5 flex items-center gap-3 overflow-x-auto">
          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#C9A227] text-[#0B1F4A] shrink-0">
            Live Preview
          </span>
          <div className="text-xs whitespace-nowrap flex items-center gap-5">
            {items
              .filter((i) => i.visible !== false && i.status !== 'draft')
              .map((i) => (
                <span key={i.id} className="inline-flex items-center gap-1.5">
                  <span className="text-[#C9A227]">•</span>
                  <span>{i.textEn}</span>
                </span>
              ))}
          </div>
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white border border-[#C9A227]/50 p-6 space-y-4 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Update Line (English) *</label>
              <input
                type="text"
                required
                value={editing.textEn}
                onChange={(e) => setEditing({ ...editing, textEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Update Line (অসমীয়া)</label>
              <input
                type="text"
                value={editing.textAs}
                onChange={(e) => setEditing({ ...editing, textAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Link (/notices or https://...)
              </label>
              <input
                type="text"
                value={editing.linkUrl || ''}
                onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })}
                placeholder="/admissions"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.openInNewTab)}
                  onChange={(e) => setEditing({ ...editing, openInNewTab: e.target.checked })}
                />
                Open link in new tab
              </label>
            </div>
          </div>

          <PublishMetaFields
            status={editing.status || 'published'}
            visible={editing.visible !== false}
            scheduledAt={editing.scheduledAt}
            onChange={(patch) => setEditing({ ...editing, ...patch })}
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
              {saving ? 'Saving...' : 'Save Ticker Item'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No ticker updates added yet.
          </div>
        ) : (
          items.map((item, idx) => (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm text-[#0B1F4A]">{item.textEn}</p>
                {item.linkUrl && (
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    Link: {item.linkUrl} {item.openInNewTab ? '(new tab)' : ''}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveOrder(idx, -1)}
                  className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveOrder(idx, 1)}
                  className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: 'Move Ticker Item to Trash',
                      message: `Move "${item.textEn}" to 30-day Trash?`,
                      confirmLabel: 'Move to Trash',
                      destructive: true,
                      onConfirm: () => onMoveToTrash('announcements', item.id, item.textEn),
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

export function QuickLinksManager({
  leftLinks,
  rightLinks,
  onSaveSection,
  onMoveToTrash,
  requestConfirm,
}: {
  leftLinks: QuickLinkConfigItem[];
  rightLinks: QuickLinkConfigItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  onMoveToTrash: (section: 'quickLinksLeft' | 'quickLinksRight', id: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
}) {
  const [side, setSide] = useState<'quickLinksLeft' | 'quickLinksRight'>('quickLinksLeft');
  const [editing, setEditing] = useState<QuickLinkConfigItem | null>(null);
  const [saving, setSaving] = useState(false);

  const activeList = side === 'quickLinksLeft' ? leftLinks : rightLinks;

  const startNew = () => {
    setEditing({
      id: `ql-${Date.now()}`,
      labelEn: '',
      labelAs: '',
      path: '/',
      icon: 'Link2',
      openInNewTab: false,
      isNew: false,
      order: activeList.length,
      visible: true,
      status: 'published',
      scheduledAt: null,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const exists = activeList.some((q) => q.id === editing.id);
      const next = exists
        ? activeList.map((q) => (q.id === editing.id ? editing : q))
        : [...activeList, editing];
      await onSaveSection(side, next, exists ? 'EDIT_QUICK_LINK' : 'ADD_QUICK_LINK', editing.labelEn);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const moveOrder = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= activeList.length) return;
    const copy = [...activeList];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const reindexed = copy.map((q, i) => ({ ...q, order: i }));
    await onSaveSection(side, reindexed, 'REORDER_QUICK_LINKS', side);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Portal Quick Links (School Portal &amp; Student Portal)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage icons, labels, internal/external URLs, new-tab option, and red NEW badges on both School Portal and Student Portal cards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setSide('quickLinksLeft');
                setEditing(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                side === 'quickLinksLeft' ? 'bg-[#0B1F4A] text-white' : 'text-slate-700'
              }`}
            >
              School Portal (Left) ({leftLinks.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSide('quickLinksRight');
                setEditing(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                side === 'quickLinksRight' ? 'bg-[#0B1F4A] text-white' : 'text-slate-700'
              }`}
            >
              Student Portal (Right) ({rightLinks.length})
            </button>
          </div>
          <button
            type="button"
            onClick={startNew}
            className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#C9A227]" />
            Add Quick Link
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white border border-[#C9A227]/50 p-6 space-y-4 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Label (English) *</label>
              <input
                type="text"
                required
                value={editing.labelEn}
                onChange={(e) => setEditing({ ...editing, labelEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Label (অসমীয়া)</label>
              <input
                type="text"
                value={editing.labelAs}
                onChange={(e) => setEditing({ ...editing, labelAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">URL / Route *</label>
              <input
                type="text"
                required
                value={editing.path}
                onChange={(e) => setEditing({ ...editing, path: e.target.value })}
                placeholder="/admissions or https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Icon</label>
              <select
                value={editing.icon || 'Link2'}
                onChange={(e) =>
                  setEditing({ ...editing, icon: e.target.value as QuickLinkIconName })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {QUICK_LINK_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.openInNewTab)}
                onChange={(e) => setEditing({ ...editing, openInNewTab: e.target.checked })}
              />
              Open in new tab
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isNew)}
                onChange={(e) => setEditing({ ...editing, isNew: e.target.checked })}
              />
              Show red NEW badge
            </label>
          </div>

          <PublishMetaFields
            status={editing.status || 'published'}
            visible={editing.visible !== false}
            scheduledAt={editing.scheduledAt}
            onChange={(patch) => setEditing({ ...editing, ...patch })}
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
              {saving ? 'Saving...' : 'Save Quick Link'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
          {activeList.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No quick links configured for this card yet.
            </div>
          ) : (
            activeList.map((q, idx) => (
              <div key={q.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#0B1F4A]">{q.labelEn}</span>
                    {q.isNew && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                        NEW
                      </span>
                    )}
                    {q.openInNewTab && <ExternalLink className="w-3 h-3 text-slate-400" />}
                    {q.visible === false && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    {q.path} • Icon: {q.icon || 'Default'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOrder(idx, -1)}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === activeList.length - 1}
                    onClick={() => moveOrder(idx, 1)}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(q)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Move Quick Link to Trash',
                        message: `Move "${q.labelEn}" to 30-day Trash?`,
                        confirmLabel: 'Move to Trash',
                        destructive: true,
                        onConfirm: () => onMoveToTrash(side, q.id, q.labelEn),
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

        {/* Live Card Preview */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl bg-[#0B1F4A] text-white overflow-hidden border border-[#C9A227]/30">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C9A227]">
                {side === 'quickLinksLeft' ? 'School Portal Preview' : 'Student Portal Preview'}
              </span>
            </div>
            <div className="divide-y divide-white/10">
              {activeList
                .filter((q) => q.visible !== false && q.status !== 'draft')
                .map((q) => (
                  <div key={q.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#C9A227]" />
                      <span>{q.labelEn}</span>
                    </span>
                    {q.isNew && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                        NEW
                      </span>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
