const STYLES = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PASSED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  ONBOARDING: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  HOLD: 'bg-amber-50 text-amber-700 border-amber-200',
  ASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
  RETRAINING: 'bg-orange-50 text-orange-700 border-orange-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  PRACTICE: 'bg-sky-50 text-sky-700 border-sky-200',
  FINAL: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SUPER_ADMIN: 'bg-slate-900 text-white border-slate-900',
  HR: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TRAINER_MANAGER: 'bg-teal-50 text-teal-700 border-teal-200',
  TRAINEE: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function Badge({ value, label }) {
  const key = String(value || '').toUpperCase();
  const cls = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border ${cls}`}>
      {label || String(value || '').replace(/_/g, ' ')}
    </span>
  );
}
