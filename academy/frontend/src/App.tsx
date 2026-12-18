import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { ProgrammesPage } from './pages/ProgrammesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { PlatformPage } from './pages/PlatformPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { PricingPage } from './pages/PricingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { ExamRoomPage } from './pages/ExamRoomPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';

const RequireAuthRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
        Verifying session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RequireActiveStudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
        Verifying enrollment status...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <>{children}</>;
  if (user.enrollmentStatus !== 'ACTIVE' && user.enrollmentStatus !== 'GRADUATED') {
    return <Navigate to="/checkout" replace />;
  }
  return <>{children}</>;
};

const RequireAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
        Verifying administrator access...
      </div>
    );
  }
  if (!user) return <Navigate to="/jj/web/admin" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <>{children}</>;
};

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

const AppShell: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/academy" element={<LandingPage />} />
          <Route path="/programmes" element={<ProgrammesPage />} />
          <Route path="/programmes/:slug" element={<CourseDetailPage />} />
          <Route path="/platform" element={<PlatformPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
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
            path="/exams/:id"
            element={
              <RequireActiveStudentRoute>
                <ExamRoomPage />
              </RequireActiveStudentRoute>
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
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
