import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { InternshipsPage } from './pages/student/InternshipsPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { TrainingPage } from './pages/student/TrainingPage';
import { InterviewsPage } from './pages/student/InterviewsPage';
import { ApplicationsPage } from './pages/student/ApplicationsPage';
import { RecruiterDashboard } from './pages/recruiter/RecruiterDashboard';
import { RecruiterApplicants } from './pages/recruiter/RecruiterApplicants';
import { AdminConsole } from './pages/admin/AdminConsole';

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
      <div className="text-center">
        <p className="text-lg font-bold text-[#0F172A]">SkillBridge AI</p>
        <p className="mt-1 text-xs text-[#64748B]">Loading workspace...</p>
      </div>
    </div>
  );
}

function RequireRole({
  allowed,
  children,
}: {
  allowed: Array<'student' | 'recruiter' | 'admin'>;
  children: ReactNode;
}) {
  const { firebaseUser, dbUser, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!firebaseUser || !dbUser) return <Navigate to="/" replace />;
  if (dbUser.role === 'pending') return <Navigate to="/onboarding" replace />;
  if (!allowed.includes(dbUser.role)) {
    const fallback =
      dbUser.role === 'admin'
        ? '/admin'
        : dbUser.role === 'recruiter'
          ? '/recruiter'
          : '/app';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

function HomeGate() {
  const { firebaseUser, dbUser, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!firebaseUser || !dbUser) return <LandingPage />;
  if (dbUser.role === 'pending') return <Navigate to="/onboarding" replace />;
  if (dbUser.role === 'admin') return <Navigate to="/admin" replace />;
  if (dbUser.role === 'recruiter') return <Navigate to="/recruiter" replace />;
  return <Navigate to="/app" replace />;
}

function OnboardingGate() {
  const { firebaseUser, dbUser, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!firebaseUser || !dbUser) return <Navigate to="/" replace />;
  if (dbUser.role !== 'pending') return <Navigate to="/" replace />;
  return <OnboardingPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeGate />} />
          <Route path="/onboarding" element={<OnboardingGate />} />

          {/* Student routes (also accessible by admin preview) */}
          <Route
            path="/app"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <StudentDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/app/internships"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <InternshipsPage />
              </RequireRole>
            }
          />
          <Route
            path="/app/profile"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <StudentProfilePage />
              </RequireRole>
            }
          />
          <Route
            path="/app/training"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <TrainingPage />
              </RequireRole>
            }
          />
          <Route
            path="/app/interviews"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <InterviewsPage />
              </RequireRole>
            }
          />
          <Route
            path="/app/applications"
            element={
              <RequireRole allowed={['student', 'admin']}>
                <ApplicationsPage />
              </RequireRole>
            }
          />

          {/* Recruiter routes (also accessible by admin preview) */}
          <Route
            path="/recruiter"
            element={
              <RequireRole allowed={['recruiter', 'admin']}>
                <RecruiterDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/recruiter/applicants"
            element={
              <RequireRole allowed={['recruiter', 'admin']}>
                <RecruiterApplicants />
              </RequireRole>
            }
          />

          {/* Admin route */}
          <Route
            path="/admin"
            element={
              <RequireRole allowed={['admin']}>
                <AdminConsole />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
