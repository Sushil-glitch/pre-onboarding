import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth, getDashboardPath } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { Loader } from './components/Loader';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { ModulesPage } from './pages/ModulesPage';
import { CallAuditsPage } from './pages/CallAuditsPage';
import { MockSalesPage } from './pages/MockSalesPage';
import { AssessmentsPage } from './pages/AssessmentsPage';
import { AttemptsPage } from './pages/AttemptsPage';
import { FeedbackRetrainingPage } from './pages/FeedbackRetrainingPage';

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
  return <Navigate to={getDashboardPath(user.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Homepage & Login */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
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
                    <DashboardPage />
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
              <Route path="/modules" element={<ModulesPage />} />
              <Route path="/call-audits" element={<CallAuditsPage />} />
              <Route path="/mock-sales" element={<MockSalesPage />} />
              <Route path="/assessments/practice" element={<AssessmentsPage type="PRACTICE" />} />
              <Route path="/assessments/final" element={<AssessmentsPage type="FINAL" />} />
              <Route path="/attempts" element={<AttemptsPage />} />
              <Route path="/feedback-retraining" element={<FeedbackRetrainingPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
