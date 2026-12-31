import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth, getDashboardPath } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { Loader } from './components/Loader';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const UserManagementPage = lazy(() => import('./pages/UserManagementPage').then((m) => ({ default: m.UserManagementPage })));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage })));
const DepartmentsPage = lazy(() => import('./pages/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })));
const ModulesPage = lazy(() => import('./pages/ModulesPage').then((m) => ({ default: m.ModulesPage })));
const CallAuditsPage = lazy(() => import('./pages/CallAuditsPage').then((m) => ({ default: m.CallAuditsPage })));
const PitchingPracticePage = lazy(() => import('./pages/PitchingPracticePage').then((m) => ({ default: m.PitchingPracticePage })));
const BaPracticePage = lazy(() => import('./pages/ba/BaPracticePage').then((m) => ({ default: m.BaPracticePage })));
const DaPracticePage = lazy(() => import('./pages/da/DaPracticePage').then((m) => ({ default: m.DaPracticePage })));
const BusinessOpsPage = lazy(() => import('./pages/bizops/BusinessOpsPage').then((m) => ({ default: m.BusinessOpsPage })));
const MockSalesPage = lazy(() => import('./pages/MockSalesPage').then((m) => ({ default: m.MockSalesPage })));
const AssessmentsPage = lazy(() => import('./pages/AssessmentsPage').then((m) => ({ default: m.AssessmentsPage })));
const AttemptsPage = lazy(() => import('./pages/AttemptsPage').then((m) => ({ default: m.AttemptsPage })));
const FeedbackRetrainingPage = lazy(() => import('./pages/FeedbackRetrainingPage').then((m) => ({ default: m.FeedbackRetrainingPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const OnboardingGuidePage = lazy(() => import('./pages/OnboardingGuidePage').then((m) => ({ default: m.OnboardingGuidePage })));
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const EmailManagementPage = lazy(() => import('./pages/EmailManagementPage').then((m) => ({ default: m.EmailManagementPage })));
const HrRecruitmentPage = lazy(() => import('./pages/HrRecruitmentPage').then((m) => ({ default: m.HrRecruitmentPage })));
const TechDashboardPage = lazy(() => import('./pages/tech/TechDashboardPage').then((m) => ({ default: m.TechDashboardPage })));
const TechProfilePage = lazy(() => import('./pages/tech/TechProfilePage').then((m) => ({ default: m.TechProfilePage })));
const SystemSetupPage = lazy(() => import('./pages/tech/SystemSetupPage').then((m) => ({ default: m.SystemSetupPage })));
const AssignmentsPage = lazy(() => import('./pages/tech/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage })));
const ProjectLibraryPage = lazy(() => import('./pages/tech/ProjectLibraryPage').then((m) => ({ default: m.ProjectLibraryPage })));
const ResourcesPage = lazy(() => import('./pages/tech/ResourcesPage').then((m) => ({ default: m.ResourcesPage })));
const SupportPage = lazy(() => import('./pages/tech/SupportPage').then((m) => ({ default: m.SupportPage })));
const CertificatePage = lazy(() => import('./pages/tech/CertificatePage').then((m) => ({ default: m.CertificatePage })));

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader label="Restoring session..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <UnauthorizedPage />;
  return children;
}

function RoleDashboardRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader label="Loading dashboard..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardPath(user)} replace />;
}

function TraineeDashboardGate() {
  const { user } = useAuth();
  if (user?.department?.code === 'TECHNOLOGY') {
    return <Navigate to="/tech/dashboard" replace />;
  }
  if (user?.department?.code === 'BUSINESS_ANALYST') {
    return <Navigate to="/ba-practice" replace />;
  }
  if (user?.department?.code === 'DATA_ANALYST') {
    return <Navigate to="/da-practice" replace />;
  }
  if (user?.department?.code === 'BUSINESS_OPERATIONS') {
    return <Navigate to="/biz-ops" replace />;
  }
  return <DashboardPage />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader label="Loading page..." /></div>}>
            <Routes>
            {/* Public Homepage, Login & Registration */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/pending-approval" element={<PendingApprovalPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Authenticated Role-Based Workspace */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<RoleDashboardRedirect />} />
              <Route
                path="/super-admin/dashboard"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/users"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN']}>
                    <UserManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/hr/dashboard"
                element={
                  <ProtectedRoute roles={['HR']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/trainer/dashboard"
                element={
                  <ProtectedRoute roles={['TRAINER_MANAGER']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/trainee/dashboard"
                element={
                  <ProtectedRoute roles={['TRAINEE']}>
                    <TraineeDashboardGate />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employees"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER']}>
                    <EmployeesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/departments"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR']}>
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding-guide"
                element={
                  <ProtectedRoute roles={['TRAINEE']}>
                    <OnboardingGuidePage />
                  </ProtectedRoute>
                }
              />
              <Route path="/modules" element={<ModulesPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/pitching-practice" element={<PitchingPracticePage />} />
              <Route path="/ba-practice" element={<BaPracticePage />} />
              <Route path="/da-practice" element={<DaPracticePage />} />
              <Route path="/biz-ops" element={<BusinessOpsPage />} />
              <Route path="/call-audits" element={<Navigate to="/pitching-practice" replace />} />
              <Route path="/mock-sales" element={<MockSalesPage />} />
              <Route path="/assessments/practice" element={<AssessmentsPage type="PRACTICE" />} />
              <Route path="/assessments/final" element={<AssessmentsPage type="FINAL" />} />
              <Route path="/attempts" element={<AttemptsPage />} />
              <Route path="/feedback-retraining" element={<FeedbackRetrainingPage />} />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/email-management"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR']}>
                    <EmailManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/hr-recruitment"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR']}>
                    <HrRecruitmentPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/tech/dashboard" element={<TechDashboardPage />} />
              <Route path="/tech/profile" element={<TechProfilePage />} />
              <Route path="/tech/setup" element={<SystemSetupPage />} />
              <Route path="/tech/assignments" element={<AssignmentsPage />} />
              <Route path="/tech/projects" element={<ProjectLibraryPage />} />
              <Route path="/tech/resources" element={<ResourcesPage />} />
              <Route path="/tech/support" element={<SupportPage />} />
              <Route path="/tech/certificate" element={<CertificatePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
