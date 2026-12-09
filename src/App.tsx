import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { Footer, Header } from './components/Layout';
import { SchoolCrest } from './components/SchoolCrest';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from './config/branding';
import { HomePage } from './pages/HomePage';
import {
  AcademicsPage,
  AdmissionsPage,
  ComingSoonPage,
  CustomCmsPageView,
  LegalPage,
} from './pages/PublicPages';
import {
  PublicGalleryAlbumDetailPage,
  PublicGalleryAlbumsPage,
  PublicNoticeDetailPage,
  PublicNoticesListPage,
} from './pages/PublicNoticesAndGalleryPages';
import {
  PublicAboutPage,
  PublicAcademicCalendarPage,
  PublicActivitiesPage,
  PublicAdministrationPage,
  PublicContactPage,
  PublicDownloadsPage,
  PublicExamRoutinePage,
  PublicFacultyPage,
  PublicHolidayListPage,
  PublicRulesPage,
  PublicTransportPage,
} from './pages/PublicContentPages';
import { PortalAuthPage } from './pages/PortalAuthPage';
import { PortalDashboardPage } from './pages/PortalDashboardPage';
import { StaffAuthPage } from './pages/StaffAuthPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { VerifyReceiptPage } from './pages/VerifyReceiptPage';
import { OnlineAdmissionInfoPage } from './pages/OnlineAdmissionInfoPage';
import { OnlineAdmissionApplyPage } from './pages/OnlineAdmissionApplyPage';
import { OnlineAdmissionSuccessPage } from './pages/OnlineAdmissionSuccessPage';
import { OnlineAdmissionTrackPage } from './pages/OnlineAdmissionTrackPage';
import { StudentLoginPage } from './pages/StudentLoginPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { StudentCertificatesPage } from './pages/StudentCertificatesPage';
import { PublicLibraryPage, StudentLibraryPage } from './pages/LibraryPages';
import { StudentTransportPage } from './pages/TransportPages';
import { PublicHostelPage, StudentHostelPage } from './pages/HostelPages';

function SplashLoadingScreen() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <SchoolCrest
        logoUrl={SCHOOL_LOGO}
        schoolName={SCHOOL_LOGO_ALT}
        size="auth"
        className="animate-pulse"
      />
      <p className="font-display text-lg font-semibold text-[#0B1F4A]">
        Gopinath Bordoloi Sr. Sec. School, Paglahat
      </p>
      <p className="text-xs text-slate-500">Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332</p>
    </div>
  );
}

function NotFoundPage() {
  const { navigate, siteContent, t } = useApp();
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
      <div className="flex justify-center">
        <SchoolCrest
          logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
          schoolName={SCHOOL_LOGO_ALT}
          size="auth"
        />
      </div>
      <div className="space-y-2">
        <p className="font-mono-tabular text-xs font-semibold uppercase tracking-widest text-[#9A7A16]">
          404
        </p>
        <h1 className="font-display text-3xl font-bold text-[#0B1F4A]">Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The page you requested could not be found on the school website.
        </p>
      </div>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="px-6 py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold transition-colors"
      >
        {t.common.backHome}
      </button>
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F7FB] flex flex-col items-center justify-center p-6 text-center space-y-5">
          <SchoolCrest logoUrl={SCHOOL_LOGO} schoolName={SCHOOL_LOGO_ALT} size="auth" />
          <div className="space-y-2 max-w-md">
            <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-600">
              Please refresh the page or return to the school home page.
            </p>
          </div>
          <a
            href="/"
            className="px-6 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
          >
            Back to Home
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouterView() {
  const {
    route,
    portalToken,
    portalUser,
    staffUser,
    loadingStaffSession,
    loadingSiteContent,
    siteContent,
  } = useApp();

  if (loadingSiteContent && !siteContent) {
    return <SplashLoadingScreen />;
  }

  const isPortalAuthed = Boolean(portalToken && portalUser);
  const isPortalRoute =
    route === '/portal' || route === '/portal/register' || route === '/student-login';
  const isStaffDashboardRoute = route === '/staff-portal' || route === '/admin-lite';

  if (isPortalRoute && isPortalAuthed) {
    return <PortalDashboardPage />;
  }

  if (isStaffDashboardRoute) {
    if (loadingStaffSession) {
      return <SplashLoadingScreen />;
    }
    if (staffUser) {
      return <StaffDashboardPage />;
    }
  }

  const renderPage = () => {
    if (route.startsWith('/page/')) {
      const slug = decodeURIComponent(route.slice('/page/'.length));
      return <CustomCmsPageView slug={slug} />;
    }

    if (route.startsWith('/coming-soon/')) {
      const featureSlug = decodeURIComponent(route.slice('/coming-soon/'.length));
      return <ComingSoonPage featureSlug={featureSlug} />;
    }

    if (route.startsWith('/notices/')) {
      const noticeId = decodeURIComponent(route.slice('/notices/'.length));
      if (noticeId) {
        return <PublicNoticeDetailPage id={noticeId} />;
      }
    }

    if (route.startsWith('/gallery/')) {
      const albumId = decodeURIComponent(route.slice('/gallery/'.length));
      if (albumId) {
        return <PublicGalleryAlbumDetailPage id={albumId} />;
      }
    }

    switch (route) {
      case '/':
        return <HomePage />;
      case '/about':
        return <PublicAboutPage />;
      case '/administration':
        return <PublicAdministrationPage />;
      case '/academics':
        return <AcademicsPage />;
      case '/academic-calendar':
        return <PublicAcademicCalendarPage />;
      case '/holiday-list':
        return <PublicHolidayListPage />;
      case '/exam-routine':
        return <PublicExamRoutinePage />;
      case '/admission':
        return <OnlineAdmissionInfoPage />;
      case '/admissions':
        return <AdmissionsPage />;
      case '/admission/apply':
        return <OnlineAdmissionApplyPage />;
      case '/admission/success':
        return <OnlineAdmissionSuccessPage />;
      case '/admission/track':
        return <OnlineAdmissionTrackPage />;
      case '/admission/verify-receipt':
        return <VerifyReceiptPage />;
      case '/student/login':
        return <StudentLoginPage />;
      case '/student/dashboard':
        return <StudentDashboardPage />;
      case '/student/certificates':
        return <StudentCertificatesPage />;
      case '/student/library':
        return <StudentLibraryPage />;
      case '/student/transport':
        return <StudentTransportPage />;
      case '/student/hostel':
        return <StudentHostelPage />;
      case '/library':
        return <PublicLibraryPage />;
      case '/hostel':
        return <PublicHostelPage />;
      case '/notices':
        return <PublicNoticesListPage />;
      case '/downloads':
        return <PublicDownloadsPage />;
      case '/rules':
        return <PublicRulesPage />;
      case '/transport':
        return <PublicTransportPage />;
      case '/activities':
        return <PublicActivitiesPage />;
      case '/coming-soon':
        return <ComingSoonPage />;
      case '/gallery':
        return <PublicGalleryAlbumsPage />;
      case '/faculty':
        return <PublicFacultyPage />;
      case '/contact':
        return <PublicContactPage />;
      case '/privacy':
        return <LegalPage mode="privacy" />;
      case '/terms':
        return <LegalPage mode="terms" />;
      case '/refund-policy':
        return <LegalPage mode="refund" />;
      case '/portal':
      case '/student-login':
        return <PortalAuthPage initialMode="login" />;
      case '/portal/register':
        return <PortalAuthPage initialMode="register" />;
      case '/teacher-login':
        return <ComingSoonPage featureSlug="teacher-login" />;
      case '/staff-login':
      case '/staff-portal':
      case '/admin-lite':
        return <StaffAuthPage />;
      default:
        return <NotFoundPage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <Header />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <RouterView />
      </AppProvider>
    </AppErrorBoundary>
  );
}
