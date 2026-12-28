import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Lock, Mail, AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';
import { api, wakeUpBackend } from '../api/client';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pendingStatus, setPendingStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotErr, setForgotErr] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);

  useEffect(() => {
    wakeUpBackend();
    const urlInvite = searchParams.get('inviteToken');
    if (urlInvite) {
      setResetToken(urlInvite);
      setForgotStep('invite');
      setForgotOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      navigate(getDashboardPath(user), { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPendingStatus(null);
    setSubmitting(true);
    try {
      const authenticatedUser = await login(email, password);
      navigate(authenticatedUser.dashboardPath || getDashboardPath(authenticatedUser), { replace: true });
    } catch (err) {
      if (err.code === 'ACCOUNT_PENDING') {
        setPendingStatus(
          err.statusInfo || { email, accountStatus: 'PENDING' }
        );
        return;
      }
      if (err.code === 'ACCOUNT_REJECTED') {
        navigate('/pending-approval', {
          replace: true,
          state: { statusInfo: err.statusInfo || { email, accountStatus: 'REJECTED', rejectionReason: err.message } },
        });
        return;
      }
      setError(err.message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 shadow-xs"
      >
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
              OP
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">OnboardPro</h1>
              <p className="text-xs text-slate-500">Multi-Department Pre-Onboarding Portal</p>
            </div>
          </Link>
          <Link to="/" className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        {pendingStatus && (
          <div className="mb-4 p-3.5 rounded-md bg-amber-50 border border-amber-300 space-y-1.5 text-xs text-amber-900">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Admin Approval Pending</span>
            </div>
            <p className="leading-relaxed">
              Your account (<strong>{pendingStatus.email || email}</strong>) is awaiting Super Admin approval. You will stay on this status until an admin approves your account and assigns your role &amp; department.
            </p>
            <Link
              to="/pending-approval"
              state={{ statusInfo: pendingStatus }}
              className="inline-block font-medium text-amber-800 underline hover:text-amber-950"
            >
              View full approval status
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-md bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 p-0.5"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <button
              type="button"
              onClick={() => {
                setForgotOpen(true);
                setForgotEmail(email);
                setForgotMsg('');
                setForgotErr('');
                setForgotStep('invite');
              }}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Have an invite token?
            </button>
            <button
              type="button"
              onClick={() => {
                setForgotOpen(true);
                setForgotEmail(email);
                setForgotMsg('');
                setForgotErr('');
                setForgotStep('request');
              }}
              className="text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
          <Link to="/pending-approval" className="text-slate-600 hover:text-slate-900">
            Check approval status
          </Link>
          <Link to="/register" className="font-medium text-teal-700 hover:text-teal-900">
            Create an account
          </Link>
        </div>

        <p className="mt-3 text-[11px] text-slate-500 text-center">
          New registrations require Super Admin approval before dashboard access is granted.
        </p>
      </motion.div>

      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {forgotStep === 'request'
                  ? 'Request Password Reset'
                  : forgotStep === 'invite'
                  ? 'Accept Invitation & Set Password'
                  : 'Enter Reset Token'}
              </h2>
              <button type="button" onClick={() => setForgotOpen(false)} className="text-xs text-slate-500 hover:text-slate-900">
                Close
              </button>
            </div>
            {forgotMsg && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2.5 rounded">{forgotMsg}</p>}
            {forgotErr && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded">{forgotErr}</p>}

            {forgotStep === 'request' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setForgotErr('');
                  setForgotMsg('');
                  setForgotBusy(true);
                  try {
                    const res = await api.post('/auth/forgot-password', { email: forgotEmail });
                    setForgotMsg(res.message || 'Password reset instructions issued.');
                    setForgotStep('reset');
                  } catch (err) {
                    setForgotErr(err.message || 'Request failed');
                  } finally {
                    setForgotBusy(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  placeholder="Enter your work email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <div className="flex justify-between items-center">
                  <button type="button" onClick={() => setForgotStep('reset')} className="text-xs text-slate-500 hover:text-slate-900">
                    Already have a token?
                  </button>
                  <button type="submit" disabled={forgotBusy} className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50">
                    {forgotBusy ? 'Sending...' : 'Request Reset'}
                  </button>
                </div>
              </form>
            ) : forgotStep === 'invite' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setForgotErr('');
                  setForgotMsg('');
                  setForgotBusy(true);
                  try {
                    const res = await api.post('/auth/accept-invite', { token: resetToken, password: resetPassword });
                    setForgotMsg(res.message || 'Account activated! You can now sign in.');
                  } catch (err) {
                    setForgotErr(err.message || 'Invalid or expired invite token');
                  } finally {
                    setForgotBusy(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  required
                  minLength={10}
                  placeholder="Invitation Token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Create Password (min 6 chars)"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <div className="flex justify-between items-center">
                  <button type="button" onClick={() => setForgotStep('request')} className="text-xs text-slate-500 hover:text-slate-900">
                    Back
                  </button>
                  <button type="submit" disabled={forgotBusy} className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-50">
                    {forgotBusy ? 'Activating...' : 'Activate Account'}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setForgotErr('');
                  setForgotMsg('');
                  setForgotBusy(true);
                  try {
                    const res = await api.post('/auth/reset-password', { token: resetToken, newPassword: resetPassword });
                    setForgotMsg(res.message || 'Password reset successful. You can now sign in.');
                  } catch (err) {
                    setForgotErr(err.message || 'Reset failed');
                  } finally {
                    setForgotBusy(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  required
                  minLength={10}
                  placeholder="Reset Token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="New Password (min 6 chars)"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <div className="flex justify-between items-center">
                  <button type="button" onClick={() => setForgotStep('request')} className="text-xs text-slate-500 hover:text-slate-900">
                    Back
                  </button>
                  <button type="submit" disabled={forgotBusy} className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-50">
                    {forgotBusy ? 'Resetting...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
