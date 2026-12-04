import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Inbox,
  Layers,
  Link2,
  ListTree,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Settings2,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cmsService } from '../services/cms';
import type {
  CmsBootstrapPayload,
  CmsSectionKey,
  EnquiryStatus,
  NoticeItem,
  SiteContent,
  StaffRole,
} from '../types/school';
import { SchoolCrest } from '../components/SchoolCrest';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';
import {
  ActivityLogViewer,
  type ConfirmRequest,
  StaffUsersManager,
  TrashManager,
} from '../components/cms/StaffUsersAndLogsPanel';
import {
  AchievementsManager,
  ContactMapManager,
  CustomPagesManager,
  EnquiriesInboxManager,
  PrincipalAboutAdminManager,
} from '../components/cms/InstitutionalManagers';
import {
  NoticesManager,
  QuickLinksManager,
  TickerManager,
} from '../components/cms/NoticesAndLinksManagers';
import {
  DownloadsAndImportantLinksManager,
  GalleryAndVideosManager,
  HeroSliderManager,
  NewsEventsManager,
} from '../components/cms/MediaManagers';
import { MenuManager } from '../components/cms/MenuManager';
import {
  AdmissionApplicationsManager,
  AdmissionSettingsManager,
} from '../components/cms/AdmissionManagers';

type DashboardTab =
  | 'notices'
  | 'ticker'
  | 'admissionApplications'
  | 'admissionSettings'
  | 'menuManager'
  | 'quickLinks'
  | 'heroSlider'
  | 'newsEvents'
  | 'galleryVideos'
  | 'achievements'
  | 'downloads'
  | 'importantLinks'
  | 'aboutAdmin'
  | 'contactMap'
  | 'customPages'
  | 'enquiries'
  | 'trash'
  | 'users'
  | 'activityLog';

const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  content_editor: 'Content Editor',
  notice_writer: 'Notice Writer',
};

export function StaffDashboardPage() {
  const {
    staffUser,
    logoutStaff,
    staffInactivityWarningSeconds,
    extendStaffSession,
    navigate,
    refreshSiteContent,
  } = useApp();

  const [bootstrap, setBootstrap] = useState<CmsBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>('notices');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showFeedback = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.msg === msg ? null : curr));
    }, 5000);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const data = await cmsService.getBootstrap();
      setBootstrap(data);
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status === 401 || status === 403) {
        await logoutStaff();
        navigate('/staff-login');
        return;
      }
      showFeedback(err instanceof Error ? err.message : 'Unable to load dashboard data.', true);
    } finally {
      setLoading(false);
    }
  }, [logoutStaff, navigate, showFeedback]);

  useEffect(() => {
    if (staffUser) {
      loadBootstrap();
    }
  }, [staffUser, loadBootstrap]);

  const navItems = useMemo(() => {
    const role = bootstrap?.user.role || staffUser?.role || 'notice_writer';
    const all: Array<{
      id: DashboardTab;
      label: string;
      icon: React.ReactNode;
      roles: StaffRole[];
    }> = [
      {
        id: 'notices',
        label: 'Notices & Notifications',
        icon: <Bell className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor', 'notice_writer'],
      },
      {
        id: 'ticker',
        label: 'Latest Updates Ticker',
        icon: <Megaphone className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor', 'notice_writer'],
      },
      {
        id: 'admissionApplications',
        label: 'Admission Applications',
        icon: <ClipboardList className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor', 'notice_writer'],
      },
      {
        id: 'admissionSettings',
        label: 'Admission Settings',
        icon: <Settings2 className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'menuManager',
        label: 'Navigation Menu',
        icon: <ListTree className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'quickLinks',
        label: 'Quick Links (Left & Right)',
        icon: <Link2 className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'heroSlider',
        label: 'Hero Slider',
        icon: <Sliders className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'newsEvents',
        label: 'News & Events',
        icon: <CalendarDays className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'galleryVideos',
        label: 'Gallery & Videos',
        icon: <ImageIcon className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'achievements',
        label: 'Achievements / Toppers',
        icon: <Award className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'downloads',
        label: 'Downloads (PDFs)',
        icon: <Download className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'importantLinks',
        label: 'Important Links',
        icon: <Layers className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'aboutAdmin',
        label: 'Principal, About & Admin',
        icon: <Building2 className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'contactMap',
        label: 'Contact & Map',
        icon: <MapPin className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'customPages',
        label: 'Custom Pages',
        icon: <FileText className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'enquiries',
        label: 'Admission Enquiries',
        icon: <Inbox className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor'],
      },
      {
        id: 'trash',
        label: `Trash (${bootstrap?.trash.length || 0})`,
        icon: <Trash2 className="w-4 h-4" />,
        roles: ['super_admin', 'content_editor', 'notice_writer'],
      },
      {
        id: 'users',
        label: 'Staff Users & Roles',
        icon: <Users className="w-4 h-4" />,
        roles: ['super_admin'],
      },
      {
        id: 'activityLog',
        label: 'Activity Log',
        icon: <History className="w-4 h-4" />,
        roles: ['super_admin'],
      },
    ];
    return all.filter((item) => item.roles.includes(role));
  }, [bootstrap?.user.role, bootstrap?.trash.length, staffUser?.role]);

  const handleSaveSection = async (
    section: string,
    value: unknown,
    actionLabel: string,
    itemTitle: string
  ) => {
    try {
      const res = await cmsService.saveSection(section, value, actionLabel, itemTitle);
      setBootstrap((prev) =>
        prev
          ? {
              ...prev,
              siteContent: {
                ...prev.siteContent,
                [section]: res.value,
              } as SiteContent,
            }
          : prev
      );
      await refreshSiteContent();
      showFeedback(`Saved ${itemTitle} successfully.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Save failed.', true);
      throw err;
    }
  };

  const handleMoveToTrash = async (
    section: CmsSectionKey,
    itemId: string,
    title: string
  ) => {
    try {
      await cmsService.moveToTrash(section, itemId, title);
      await loadBootstrap();
      await refreshSiteContent();
      showFeedback(`"${title}" moved to 30-day Trash. You can restore it anytime within 30 days.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Unable to move item to Trash.', true);
    }
  };

  const handleRestoreTrash = async (trashId: string) => {
    try {
      await cmsService.restoreFromTrash(trashId);
      await loadBootstrap();
      await refreshSiteContent();
      showFeedback('Item restored from Trash to website.');
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Unable to restore item.', true);
    }
  };

  const handlePermanentDeleteTrash = async (trashId: string) => {
    try {
      await cmsService.deleteFromTrashPermanently(trashId);
      await loadBootstrap();
      showFeedback('Item permanently deleted from Trash.');
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Unable to delete item.', true);
    }
  };

  const activeUser = bootstrap?.user || staffUser;
  const site = bootstrap?.siteContent;

  if (!activeUser) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col bg-[#0B1F4A] text-white shrink-0 border-r border-[#C9A227]/20">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="bg-white/95 rounded-xl p-1.5 shrink-0">
            <SchoolCrest
              logoUrl={site?.school?.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">
              School CMS Portal
            </p>
            <p className="text-[11px] text-[#C9A227] font-semibold truncate">
              {ROLE_LABELS[activeUser.role]}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors ${
                  active
                    ? 'bg-[#C9A227] text-[#0B1F4A]'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="text-[11px] text-slate-300 space-y-1">
            <p className="font-semibold text-white truncate">{activeUser.name}</p>
            <p className="font-mono-tabular text-slate-400">{activeUser.staffId}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logoutStaff();
              navigate('/');
            }}
            className="w-full px-3 py-2 rounded-xl bg-white/10 hover:bg-red-600/90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B1F4A] text-white flex flex-col h-full">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#C9A227]">
                Staff CMS Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left ${
                    activeTab === item.id
                      ? 'bg-[#C9A227] text-[#0B1F4A]'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-[#0B1F4A]/10 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0B1F4A]"
              aria-label="Open Staff Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#0B1F4A]">
                {navItems.find((n) => n.id === activeTab)?.label || 'Staff Dashboard'}
              </h1>
              <p className="text-[11px] text-slate-500">
                Gopinath Bordoloi Sr. Sec. School, Paglahat • Content Management
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {bootstrap && (
              <>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                    bootstrap.integrations.erpConnected
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  ERP: {bootstrap.integrations.erpConnected ? 'Connected' : 'Not connected'}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border hidden sm:inline-flex ${
                    bootstrap.integrations.emailOtpConfigured || bootstrap.integrations.smsOtpConfigured
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  OTP:{' '}
                  {bootstrap.integrations.emailOtpConfigured || bootstrap.integrations.smsOtpConfigured
                    ? 'Connected'
                    : 'Not connected'}
                </span>
              </>
            )}

            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-3.5 py-1.5 rounded-xl border border-[#0B1F4A]/20 text-xs font-semibold text-[#0B1F4A] hover:bg-[#F4F7FB] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#C9A227]" />
              View Website
            </button>
          </div>
        </header>

        {/* 15-min Inactivity Warning Banner */}
        {staffInactivityWarningSeconds !== null && (
          <div className="bg-amber-50 border-b border-amber-300 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <span className="inline-flex items-center gap-2 font-medium">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              For security, your staff session will sign out in{' '}
              <strong className="font-mono-tabular">{staffInactivityWarningSeconds}s</strong> due to inactivity.
            </span>
            <button
              type="button"
              onClick={() => extendStaffSession()}
              className="px-3 py-1 rounded-lg bg-[#0B1F4A] text-white font-semibold"
            >
              Stay Signed In
            </button>
          </div>
        )}

        {/* Action Feedback Toast */}
        {feedback && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
                feedback.isError
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {feedback.isError ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
          </div>
        )}

        {/* Active Panel Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {loading || !bootstrap || !site ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
              Loading School CMS Dashboard...
            </div>
          ) : (
            <>
              {activeTab === 'notices' && (
                <NoticesManager
                  notices={site.notices || []}
                  erpConnected={bootstrap.integrations.erpConnected}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  onErpNoticePublished={async (nextNotices: NoticeItem[]) => {
                    setBootstrap((p) =>
                      p ? { ...p, siteContent: { ...p.siteContent, notices: nextNotices } } : p
                    );
                    await refreshSiteContent();
                  }}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'ticker' && (
                <TickerManager
                  items={site.announcements || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                />
              )}

              {activeTab === 'admissionApplications' && (
                <AdmissionApplicationsManager
                  canEdit={
                    activeUser.role === 'super_admin' ||
                    activeUser.role === 'content_editor'
                  }
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'admissionSettings' && (
                <AdmissionSettingsManager
                  canEdit={
                    activeUser.role === 'super_admin' ||
                    activeUser.role === 'content_editor'
                  }
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'menuManager' && (
                <MenuManager
                  navMenu={site.navMenu}
                  onSaveSection={handleSaveSection}
                  requestConfirm={setConfirmModal}
                />
              )}

              {activeTab === 'quickLinks' && (
                <QuickLinksManager
                  leftLinks={site.quickLinksLeft || []}
                  rightLinks={site.quickLinksRight || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                />
              )}

              {activeTab === 'heroSlider' && (
                <HeroSliderManager
                  slides={site.heroSlides || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'newsEvents' && (
                <NewsEventsManager
                  events={site.newsEvents || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'galleryVideos' && (
                <GalleryAndVideosManager
                  gallery={site.gallery || []}
                  videos={site.videoGallery || []}
                  glimpses={site.glimpses || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'achievements' && (
                <AchievementsManager
                  initialApproved={bootstrap.approvedAchievements || []}
                  onSaved={(next) =>
                    setBootstrap((p) => (p ? { ...p, approvedAchievements: next } : p))
                  }
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'downloads' && (
                <DownloadsAndImportantLinksManager
                  mode="downloads"
                  downloads={site.downloads || []}
                  importantLinks={site.importantLinks || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'importantLinks' && (
                <DownloadsAndImportantLinksManager
                  mode="importantLinks"
                  downloads={site.downloads || []}
                  importantLinks={site.importantLinks || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'aboutAdmin' && (
                <PrincipalAboutAdminManager
                  siteContent={site}
                  onSaveSection={handleSaveSection}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'contactMap' && (
                <ContactMapManager
                  contact={site.contact}
                  onSaveSection={handleSaveSection}
                />
              )}

              {activeTab === 'customPages' && (
                <CustomPagesManager
                  pages={site.customPages || []}
                  onSaveSection={handleSaveSection}
                  onMoveToTrash={handleMoveToTrash}
                  requestConfirm={setConfirmModal}
                  onOpenPublicPath={(p) => navigate(p)}
                />
              )}

              {activeTab === 'enquiries' && (
                <EnquiriesInboxManager
                  enquiries={bootstrap.enquiries || []}
                  onUpdated={(refId, status: EnquiryStatus, staffNote: string) =>
                    setBootstrap((p) =>
                      p
                        ? {
                            ...p,
                            enquiries: p.enquiries.map((e) =>
                              e.referenceId === refId ? { ...e, status, staffNote } : e
                            ),
                          }
                        : p
                    )
                  }
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'trash' && (
                <TrashManager
                  items={bootstrap.trash || []}
                  isSuperAdmin={activeUser.role === 'super_admin'}
                  onRestore={handleRestoreTrash}
                  onPermanentDelete={handlePermanentDeleteTrash}
                  requestConfirm={setConfirmModal}
                />
              )}

              {activeTab === 'users' && activeUser.role === 'super_admin' && (
                <StaffUsersManager
                  users={bootstrap.users || []}
                  currentStaffId={activeUser.staffId}
                  onUsersUpdated={(nextUsers) =>
                    setBootstrap((p) => (p ? { ...p, users: nextUsers } : p))
                  }
                  requestConfirm={setConfirmModal}
                  onFeedback={showFeedback}
                />
              )}

              {activeTab === 'activityLog' && activeUser.role === 'super_admin' && (
                <ActivityLogViewer logs={bootstrap.activityLog || []} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#0B1F4A]/15 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#0B1F4A]">
              {confirmModal.title}
            </h3>
            <p className="text-sm text-slate-600">{confirmModal.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmModal.onConfirm();
                    setConfirmModal(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white ${
                  confirmModal.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0B1F4A] hover:bg-[#071535]'
                }`}
              >
                {confirmBusy ? 'Please wait...' : confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
