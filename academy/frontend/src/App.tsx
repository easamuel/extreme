import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SupportChatWidget } from './components/SupportChatWidget';
import { LandingPage } from './pages/LandingPage';
import { ProgrammesPage } from './pages/ProgrammesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { PlatformPage } from './pages/PlatformPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { PricingPage } from './pages/PricingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { AboutPage } from './pages/AboutPage';
import { RefundsPage } from './pages/RefundsPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { GuidesHubPage } from './pages/GuidesHubPage';
import { GuideDetailPage } from './pages/GuideDetailPage';
import { PartnersPage } from './pages/PartnersPage';
import { ScholarshipPage } from './pages/ScholarshipPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Lazy-load authenticated & heavy portals for 100/100 public Core Web Vitals
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const StudentDashboardPage = lazy(() =>
  import('./pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))
);
const ExamRoomPage = lazy(() =>
  import('./pages/ExamRoomPage').then((m) => ({ default: m.ExamRoomPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const TutorDashboardPage = lazy(() =>
  import('./pages/TutorDashboardPage').then((m) => ({ default: m.TutorDashboardPage }))
);
const AcceptTutorInvitePage = lazy(() =>
  import('./pages/AcceptTutorInvitePage').then((m) => ({ default: m.AcceptTutorInvitePage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const VerifyCertificatePage = lazy(() =>
  import('./pages/VerifyCertificatePage').then((m) => ({ default: m.VerifyCertificatePage }))
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);

const RouteLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
    Loading...
  </div>
);

const RequireAuthRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RequireActiveStudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <>{children}</>;
  if (user.enrollmentStatus !== 'ACTIVE' && user.enrollmentStatus !== 'GRADUATED') {
    return <Navigate to="/checkout" replace />;
  }
  return <>{children}</>;
};

const RequireAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteLoader />;
  if (!user) return <Navigate to="/jj/web/admin" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <>{children}</>;
};

const RequireTutorRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'TUTOR' && user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

const ImpersonationBanner: React.FC = () => {
  const { user, impersonating, stopImpersonation } = useAuth();
  const navigate = useNavigate();
  const [returning, setReturning] = useState(false);

  if (!impersonating || !user) return null;

  const handleReturn = async () => {
    setReturning(true);
    try {
      await stopImpersonation();
      navigate('/admin', { replace: true });
    } catch {
      setReturning(false);
    }
  };

  return (
    <div className="sticky top-0 z-[100] bg-[#0a192f] text-white border-b-2 border-[#00ff88] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-[#00ff88]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00ff88]">
          Admin View
        </span>
        <span>
          Logged in as <strong>{user.fullName}</strong> ({user.email})
        </span>
      </div>
      <button
        type="button"
        disabled={returning}
        onClick={handleReturn}
        className="rounded-lg bg-[#00ff88] px-3 py-1 text-xs font-bold text-[#0a192f] hover:bg-white transition-colors disabled:opacity-50 cursor-pointer"
      >
        {returning ? 'Returning...' : 'Return to Admin Dashboard'}
      </button>
    </div>
  );
};

export const AppShell: React.FC = () => {
  const { pathname } = useLocation();
  const isWorkspaceRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/tutor') && !pathname.startsWith('/tutor-invite') ||
    pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <ScrollToTop />
      <ImpersonationBanner />
      {!isWorkspaceRoute && <Navbar />}
      <main className={isWorkspaceRoute ? 'flex-1' : 'flex-1 pt-[76px] sm:pt-[84px]'}>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/academy" element={<LandingPage />} />
            <Route path="/programmes" element={<ProgrammesPage />} />
            <Route
              path="/programmes/ai-software-development"
              element={<Navigate to="/programmes/ai-engineering" replace />}
            />
            <Route path="/programmes/:slug" element={<CourseDetailPage />} />
            <Route path="/platform" element={<PlatformPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/refunds" element={<RefundsPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/guides" element={<GuidesHubPage />} />
            <Route path="/guides/:slug" element={<GuideDetailPage />} />
            <Route path="/partners" element={<PartnersPage />} />
            <Route path="/scholarship" element={<ScholarshipPage />} />
            <Route path="/scholarships" element={<Navigate to="/scholarship" replace />} />
            <Route path="/schorlarship" element={<Navigate to="/scholarship" replace />} />
            <Route path="/schloarship" element={<Navigate to="/scholarship" replace />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/tutor-invite" element={<AcceptTutorInvitePage />} />
            <Route path="/jj/web/admin" element={<AdminLoginPage />} />
            <Route path="/verify" element={<VerifyCertificatePage />} />
            <Route path="/verify/:serialNumber" element={<VerifyCertificatePage />} />

            <Route
              path="/checkout"
              element={
                <RequireAuthRoute>
                  <CheckoutPage />
                </RequireAuthRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireActiveStudentRoute>
                  <StudentDashboardPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/quiz/:courseSlug/:id"
              element={
                <RequireActiveStudentRoute>
                  <ExamRoomPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/test/:courseSlug/:id"
              element={
                <RequireActiveStudentRoute>
                  <ExamRoomPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/quiz/:id"
              element={
                <RequireActiveStudentRoute>
                  <ExamRoomPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/test/:id"
              element={
                <RequireActiveStudentRoute>
                  <ExamRoomPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/exams/:id"
              element={
                <RequireActiveStudentRoute>
                  <ExamRoomPage />
                </RequireActiveStudentRoute>
              }
            />
            <Route
              path="/tutor"
              element={
                <RequireTutorRoute>
                  <TutorDashboardPage />
                </RequireTutorRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdminRoute>
                  <AdminDashboardPage />
                </RequireAdminRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      {!isWorkspaceRoute && <Footer />}
      <SupportChatWidget />
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
