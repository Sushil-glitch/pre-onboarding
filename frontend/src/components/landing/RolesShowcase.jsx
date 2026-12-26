import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, GraduationCap, ShieldCheck, CheckCircle2, ArrowLeftRight } from 'lucide-react';

const ROLES = [
  {
    id: 'TRAINEE',
    label: 'Trainee (Employee)',
    badge: 'TRAINEE',
    icon: User,
    headline: 'Complete structured training and demonstrate readiness',
    responsibilities: [
      'Access assigned department training modules and SOPs',
      'Complete Call Audit QA checklists and SalesPoint pitch scenarios',
      'Attempt timed Practice drills and Final certification exams',
      'Review trainer feedback, scores, and retraining tasks',
    ],
    collaboration:
      'Receives module and assessment assignments from Trainers and HR; submits practice and exams for Trainer evaluation and HR approval.',
    preview: {
      title: 'Trainee Readiness Dashboard (Sample Data)',
      metrics: [
        { label: 'Modules Completed', value: '4 / 5' },
        { label: 'Avg Practice Score', value: '88%' },
        { label: 'Onboarding Status', value: 'UNDER REVIEW' },
      ],
      items: [
        { name: 'Call Audit Compliance SOP', status: 'Completed' },
        { name: 'Inbound Billing QA Practice', status: '88% Auto-Score' },
        { name: 'Final Certification Exam', status: 'Submitted' },
      ],
    },
  },
  {
    id: 'TRAINER_MANAGER',
    label: 'Trainer / Manager',
    badge: 'TRAINER_MANAGER',
    icon: GraduationCap,
    headline: 'Coach trainees, evaluate submissions, and verify readiness',
    responsibilities: [
      'Create or bulk-import training modules and verify drafts before publishing',
      'Build Call Audit and SalesPoint scenarios and timed assessments',
      'Evaluate descriptive attempts and review practice submissions',
      'Provide structured feedback, assign retraining, and mark Ready for Onboarding',
    ],
    collaboration:
      'Guides Trainees through coaching and evaluations, then notifies HR when a trainee is Ready for Onboarding.',
    preview: {
      title: 'Trainer Evaluation Workspace (Sample Data)',
      metrics: [
        { label: 'Assigned Trainees', value: '12' },
        { label: 'Pending Evaluations', value: '3' },
        { label: 'Ready for Approval', value: '2' },
      ],
      items: [
        { name: 'Descriptive Final Attempt — A. Patel', status: 'Evaluate' },
        { name: 'SalesPoint Pitch — M. Chen', status: 'Reviewed (91%)' },
        { name: 'Draft Module: PCI Compliance', status: 'Verify & Approve' },
      ],
    },
  },
  {
    id: 'HR_ADMIN',
    label: 'HR & Super Admin',
    badge: 'HR / SUPER_ADMIN',
    icon: ShieldCheck,
    headline: 'Allocate teams, monitor readiness, and grant final approval',
    responsibilities: [
      'Register new employees and allocate departments and trainers',
      'Manage departments, roles, and platform settings',
      'Monitor cross-department completion, pass rates, and CSV reports',
      'Review trainer verifications and grant final Onboarding Approval',
    ],
    collaboration:
      'Provisions Trainee accounts and assigns Trainers; reviews Trainer-verified readiness records to grant final Onboarding Approval.',
    preview: {
      title: 'HR & Admin Operations Overview (Sample Data)',
      metrics: [
        { label: 'Active Trainees', value: '28' },
        { label: 'Final Pass Rate', value: '91.4%' },
        { label: 'Pending Approvals', value: '4' },
      ],
      items: [
        { name: 'Call Audit Dept · 14 Trainees', status: '92% Pass Rate' },
        { name: 'SalesPoint Dept · 14 Trainees', status: '90% Pass Rate' },
        { name: 'A. Patel — Ready for Onboarding', status: 'Approve' },
      ],
    },
  },
];

export function RolesShowcase() {
  const [selectedId, setSelectedId] = useState('TRAINEE');
  const activeRole = ROLES.find((r) => r.id === selectedId) || ROLES[0];

  return (
    <section className="py-12 md:py-24 bg-white border-y border-[#E2E8F0]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">Connected Workflow</p>
            <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
              One Platform. Three Connected Roles.
            </h2>
            <p className="text-base text-[#475569] leading-relaxed">
              Everyone involved in the onboarding process works together through a shared training and evaluation workflow.
            </p>
          </div>

          {/* Role Switcher */}
          <div
            role="tablist"
            aria-label="Platform User Roles"
            className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]"
          >
            {ROLES.map((r) => {
              const Icon = r.icon;
              const isActive = r.id === selectedId;
              return (
                <button
                  key={r.id}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{r.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeRole.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
          >
            {/* Left: Role Details */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[18px] p-6">
              <div className="space-y-4">
                <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-[#CCFBF1] text-[#0F766E]">
                  {activeRole.badge}
                </span>
                <h3 className="text-xl font-bold text-[#0F172A] leading-snug">{activeRole.headline}</h3>
                <ul className="space-y-2.5 text-sm text-[#475569]">
                  {activeRole.responsibilities.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#0F766E] flex items-center gap-1.5">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Cross-Role Collaboration
                </p>
                <p className="text-xs text-[#475569] leading-relaxed">{activeRole.collaboration}</p>
              </div>
            </div>

            {/* Right: Sanitised Dashboard Preview */}
            <div className="lg:col-span-7 bg-[#0F172A] rounded-[18px] p-5 sm:p-6 text-white flex flex-col justify-between gap-5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
                <div>
                  <p className="text-xs font-bold text-white">{activeRole.preview.title}</p>
                  <p className="text-[11px] text-slate-400">Illustrative role workspace preview</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#0D9488]/20 text-[#CCFBF1] border border-[#0D9488]/40">
                  Sample Data
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeRole.preview.metrics.map((m) => (
                  <div key={m.label} className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5">
                    <p className="text-[11px] text-slate-400">{m.label}</p>
                    <p className="text-lg font-bold text-white mt-1">{m.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800">
                {activeRole.preview.items.map((row) => (
                  <div key={row.name} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-200 truncate">{row.name}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[#CCFBF1] font-semibold shrink-0 text-[11px]">
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
