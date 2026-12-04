import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { Footer, Header } from './components/Layout';
import { SchoolCrest } from './components/SchoolCrest';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from './config/branding';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  AcademicsPage,
  AdministrationPage,
  AdmissionsPage,
  ComingSoonPage,
  ContactPage,
  CustomCmsPageView,
  DownloadsPage,
  FacultyPage,
  GalleryPage,
  LegalPage,
  NoticesPage,
} from './pages/PublicPages';
import { PortalAuthPage } from './pages/PortalAuthPage';
import { PortalDashboardPage } from './pages/PortalDashboardPage';
import { StaffAuthPage } from './pages/StaffAuthPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { AdmissionApplyPage } from './pages/AdmissionApplyPage';
import { AdmissionTrackPage } from './pages/AdmissionTrackPage';
import { VerifyReceiptPage } from './pages/VerifyReceiptPage';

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
      <p className="text-xs text-slate-500">Bahakati, Paglahat, Dhubri (Assam) 783332</p>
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

    switch (route) {
      case '/':
        return <HomePage />;
      case '/about':
        return <AboutPage />;
      case '/administration':
        return <AdministrationPage />;
      case '/academics':
        return <AcademicsPage />;
      case '/admission':
      case '/admissions':
        return <AdmissionsPage />;
      case '/admission/apply':
        return <AdmissionApplyPage />;
      case '/admission/track':
        return <AdmissionTrackPage />;
      case '/admission/verify-receipt':
        return <VerifyReceiptPage />;
      case '/notices':
        return <NoticesPage />;
      case '/downloads':
        return <DownloadsPage />;
      case '/coming-soon':
        return <ComingSoonPage />;
      case '/gallery':
        return <GalleryPage />;
      case '/faculty':
        return <FacultyPage />;
      case '/contact':
        return <ContactPage />;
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
