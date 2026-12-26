const STYLES = {
  ONBOARDING_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  READY_FOR_ONBOARDING: 'bg-teal-50 text-teal-700 border-teal-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EVALUATED: 'bg-teal-50 text-teal-700 border-teal-200',
  PASSED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NOT_STARTED: 'bg-slate-100 text-slate-600 border-slate-200',
  TRAINING_IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  PRACTICE_IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  ASSESSMENT_PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  ASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
  RETRAINING_REQUIRED: 'bg-orange-50 text-orange-700 border-orange-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  INACTIVE: 'bg-slate-100 text-slate-500 border-slate-200',
  INVITED: 'bg-sky-50 text-sky-700 border-sky-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ISSUE_REPORTED: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CHANGES_REQUESTED: 'bg-orange-50 text-orange-700 border-orange-200',
  RESUBMITTED: 'bg-sky-50 text-sky-700 border-sky-200',
  DRAFT: 'bg-slate-100 text-slate-600 border-slate-200',
  OPEN: 'bg-sky-50 text-sky-700 border-sky-200',
  WAITING_FOR_EMPLOYEE: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-500 border-slate-200',
  PRACTICE: 'bg-sky-50 text-sky-700 border-sky-200',
  FINAL: 'bg-slate-900 text-white border-slate-900',
  SUPER_ADMIN: 'bg-slate-900 text-white border-slate-900',
  HR: 'bg-teal-50 text-teal-700 border-teal-200',
  TRAINER_MANAGER: 'bg-sky-50 text-sky-700 border-sky-200',
  TRAINEE: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function Badge({ value, label }) {
  const key = String(value || '').toUpperCase();
  const cls = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${cls}`}>
      {label || String(value || '').replace(/_/g, ' ')}
    </span>
  );
}
