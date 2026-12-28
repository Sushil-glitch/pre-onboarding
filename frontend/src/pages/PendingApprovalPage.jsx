import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Clock, XCircle, CheckCircle2, MailCheck, ArrowLeft, AlertCircle } from 'lucide-react';
import { api } from '../api/client';

export function PendingApprovalPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [statusInfo, setStatusInfo] = useState(location.state?.statusInfo || null);
  const justRegistered = Boolean(location.state?.justRegistered);

  const [verifyMsg, setVerifyMsg] = useState('');
  const [verifyErr, setVerifyErr] = useState('');

  const [email, setEmail] = useState(statusInfo?.email || '');
  const [password, setPassword] = useState('');
  const [checkErr, setCheckErr] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const token = searchParams.get('verifyToken');
    if (!token) return;
    api
      .post('/auth/verify-email', { token })
      .then((res) => setVerifyMsg(res.message || 'Email verified successfully.'))
      .catch((err) => setVerifyErr(err.message || 'Invalid or expired verification link.'));
  }, [searchParams]);

  const handleCheckStatus = async (e) => {
    e.preventDefault();
    setCheckErr('');
    setChecking(true);
    try {
      const res = await api.post('/auth/registration-status', { email: email.trim().toLowerCase(), password });
      setStatusInfo(res.data);
    } catch (err) {
      setCheckErr(err.message || 'Unable to verify status with those credentials.');
    } finally {
      setChecking(false);
    }
  };

  const status = statusInfo?.accountStatus;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
              OP
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">Account Approval Status</h1>
              <p className="text-xs text-slate-500">OnboardPro Registration Review</p>
            </div>
          </Link>
          <Link to="/login" className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            Sign in
          </Link>
        </div>

        {verifyMsg && (
          <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
            <MailCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{verifyMsg}</span>
          </div>
        )}
        {verifyErr && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{verifyErr}</span>
          </div>
        )}

        {statusInfo && (
          <div
            className={`p-4 rounded-lg border text-sm space-y-2 ${
              status === 'ACTIVE'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : status === 'REJECTED'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {status === 'ACTIVE' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : status === 'REJECTED' ? (
                <XCircle className="h-5 w-5 text-rose-600" />
              ) : (
                <Clock className="h-5 w-5 text-amber-600" />
              )}
              <span>
                {status === 'ACTIVE'
                  ? 'Account Approved'
                  : status === 'REJECTED'
                  ? 'Registration Rejected'
                  : status === 'SUSPENDED'
                  ? 'Account Suspended'
                  : 'Admin Approval Pending'}
              </span>
            </div>

            <p className="text-xs leading-relaxed">
              {justRegistered && status === 'PENDING'
                ? `Thank you, ${statusInfo.fullName}. Your registration is complete — Admin Approval Pending. This status will remain until the Super Admin approves your account and assigns your role & department.`
                : status === 'ACTIVE'
                ? `Your account is active as ${statusInfo.role}${statusInfo.department ? ` (${statusInfo.department.name})` : ''}. You may now sign in.`
                : status === 'REJECTED'
                ? statusInfo.rejectionReason || 'Your registration was not approved. Please contact HR or your administrator.'
                : `Hello ${statusInfo.fullName}. Admin Approval Pending — access to dashboards remains locked until a Super Admin approves and assigns your role & department.`}
            </p>

            <div className="pt-2 border-t border-current/15 text-[11px] space-y-1 opacity-90">
              <div>Email: <span className="font-medium">{statusInfo.email}</span></div>
              {statusInfo.emailVerified !== undefined && (
                <div>Email Verification: <span className="font-medium">{statusInfo.emailVerified ? 'Verified' : 'Pending verification link'}</span></div>
              )}
              {statusInfo.registeredAt && (
                <div>Registered: <span className="font-medium">{new Date(statusInfo.registeredAt).toLocaleString()}</span></div>
              )}
            </div>

            {status === 'ACTIVE' && (
              <Link
                to="/login"
                className="mt-2 inline-flex items-center justify-center w-full py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-md"
              >
                Proceed to Sign In
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleCheckStatus} className="space-y-3 pt-2 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-700">Check your latest approval status</p>
          {checkErr && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded">{checkErr}</p>
          )}
          <input
            type="email"
            required
            placeholder="Registered email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="password"
            required
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <button
            type="submit"
            disabled={checking}
            className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium rounded-md"
          >
            {checking ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
          <Link to="/register" className="text-slate-600 hover:text-slate-900">
            New registration
          </Link>
          <Link to="/login" className="font-medium text-teal-700 hover:text-teal-900">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
