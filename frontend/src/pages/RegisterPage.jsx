import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { User, Mail, Phone, Lock, AlertCircle, ArrowLeft, Eye, EyeOff, CheckCircle2, Clock } from 'lucide-react';
import { api, wakeUpBackend } from '../api/client';

const COMPANY_EMAIL_REGEX = /^[a-z0-9]+([._-][a-z0-9]+)*\.aksharaenterprises@gmail\.com$/i;

export function RegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState(null);

  useEffect(() => {
    wakeUpBackend();
  }, []);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!COMPANY_EMAIL_REGEX.test(form.email.trim().toLowerCase())) {
      setError('Email must follow the format: name.aksharaenterprises@gmail.com');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/register', {
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      setSubmittedInfo(res.data || { fullName: form.fullName.trim(), email: form.email.trim().toLowerCase(), accountStatus: 'PENDING' });
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your details.');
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
              <h1 className="text-base font-semibold text-slate-900">Create Account</h1>
              <p className="text-xs text-slate-500">OnboardPro Pre-Onboarding Registration</p>
            </div>
          </Link>
          <Link to="/login" className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            Sign in
          </Link>
        </div>

        <div className="mb-4 p-3 rounded-md bg-teal-50 border border-teal-200 flex items-start gap-2 text-xs text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            New registrations start in <strong>Pending Approval</strong> status. Our Super Admin will assign your role and department before activating dashboard access.
          </span>
        </div>

        {submittedInfo && (
          <div className="mb-4 p-4 rounded-md bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-amber-900">
              <Clock className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Submitted — Waiting for Approval</span>
            </div>
            <p className="leading-relaxed">
              Thank you, <strong>{submittedInfo.fullName}</strong>. Your registration for{' '}
              <strong>{submittedInfo.email}</strong> has been submitted and is currently{' '}
              <strong>Admin Approval Pending</strong>. You will be able to access your dashboard once the Super Admin approves your account and assigns your role &amp; department.
            </p>
            <div className="pt-1 flex items-center gap-4">
              <Link
                to="/pending-approval"
                state={{ statusInfo: submittedInfo, justRegistered: true }}
                className="font-medium text-amber-800 underline hover:text-amber-950"
              >
                View approval status
              </Link>
              <Link to="/login" className="font-medium text-teal-800 underline hover:text-teal-950">
                Go to Sign In
              </Link>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-md bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="reg-name"
                name="fullName"
                type="text"
                required
                minLength={2}
                value={form.fullName}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="name.aksharaenterprises@gmail.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Format: <span className="font-medium text-slate-700">name.aksharaenterprises@gmail.com</span>
            </p>
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="reg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={form.password}
                onChange={handleChange}
                placeholder="Minimum 8 characters"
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

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-700 mb-1">Confirm Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="reg-confirm"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(submittedInfo)}
            className={`w-full py-2 px-4 text-white text-sm font-medium rounded-md transition-colors mt-2 ${
              submittedInfo
                ? 'bg-emerald-600 cursor-default'
                : 'bg-slate-900 hover:bg-slate-800 disabled:opacity-60'
            }`}
          >
            {submittedInfo ? 'Submitted' : submitting ? 'Submitting...' : 'Register for Approval'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
          <Link to="/pending-approval" className="text-slate-600 hover:text-slate-900">
            Check approval status
          </Link>
          <Link to="/login" className="font-medium text-teal-700 hover:text-teal-900">
            Already approved? Sign in
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
