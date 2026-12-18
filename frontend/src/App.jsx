import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { Loader } from './components/Loader';
import { LoginPage } from './pages/LoginPage';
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
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader label="Restoring session..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route
                path="employees"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER']}>
                    <EmployeesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="departments"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'HR']}>
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="modules" element={<ModulesPage />} />
              <Route path="call-audits" element={<CallAuditsPage />} />
              <Route path="mock-sales" element={<MockSalesPage />} />
              <Route path="assessments/practice" element={<AssessmentsPage type="PRACTICE" />} />
              <Route path="assessments/final" element={<AssessmentsPage type="FINAL" />} />
              <Route path="attempts" element={<AttemptsPage />} />
              <Route path="feedback-retraining" element={<FeedbackRetrainingPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
