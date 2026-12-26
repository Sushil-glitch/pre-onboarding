import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Headphones, Briefcase, BarChart3, MessageSquare, ClipboardCheck, CheckCircle2, Clock } from 'lucide-react';

const CAPABILITIES = [
  {
    id: 'materials',
    num: '01',
    title: 'Learning Materials',
    icon: BookOpen,
    description:
      'Deliver structured SOPs, compliance guides, PDFs, and external links with mandatory completion tracking and manager draft verification.',
    previewTitle: 'Module Viewer — Compliance Fundamentals (Sample Data)',
    previewBody: (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#0F172A]">Module Completion</span>
          <span className="font-bold text-[#0F766E]">100% Completed</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full w-full bg-[#0D9488] rounded-full" />
        </div>
        <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] space-y-1.5">
          <p className="font-semibold text-[#0F172A]">Included Resources</p>
          <p>• Customer Verification Standard Operating Procedure (PDF)</p>
          <p>• Mandatory Recording Disclosure Guidelines (SOP)</p>
        </div>
      </div>
    ),
  },
  {
    id: 'audits',
    num: '02',
    title: 'Mock Call Audits',
    icon: Headphones,
    description:
      'Practise auditing call transcripts with playback speed controls, weighted QA checklists, and automatic comparison against expert keys.',
    previewTitle: 'Call Audit Evaluation — Inbound Support (Sample Data)',
    previewBody: (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
          <span className="font-medium text-[#0F172A]">Auto-Scored Result</span>
          <span className="px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] font-bold">90% Match</span>
        </div>
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between p-2 rounded-lg border border-[#E2E8F0]">
            <span className="text-[#475569]">Recording disclosure stated</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="flex items-center justify-between p-2 rounded-lg border border-[#E2E8F0]">
            <span className="text-[#475569]">Customer identity verified</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'sales',
    num: '03',
    title: 'Sales Scenarios',
    icon: Briefcase,
    description:
      'Navigate branching customer conversations, craft consultative pitches, and handle pricing or competitor objections.',
    previewTitle: 'SalesPoint Branching Scenario (Sample Data)',
    previewBody: (
      <div className="space-y-2.5 text-xs">
        <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-[11px] font-bold uppercase text-[#0F766E]">Customer Persona</p>
          <p className="text-[#0F172A] mt-0.5">Multi-store retail owner evaluating POS reporting speed.</p>
        </div>
        <div className="p-3 rounded-xl border border-[#0D9488]/40 bg-[#CCFBF1]/25 text-[#0F172A]">
          <p className="font-semibold">Selected Path: Discovery Question → Value Framing</p>
          <p className="text-[#475569] mt-1">Ideal pitch unlocked after submission for self-review.</p>
        </div>
      </div>
    ),
  },
  {
    id: 'tracking',
    num: '04',
    title: 'Performance Tracking',
    icon: BarChart3,
    description:
      'Monitor module completion, assessment attempt history, department pass rates, and exportable CSV performance reports.',
    previewTitle: 'Department Readiness Metrics (Sample Data)',
    previewBody: (
      <div className="space-y-3 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-[#475569]">Call Audit Track</span>
            <span className="font-bold text-[#0F172A]">89% Avg</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full w-[89%] bg-[#0F172A] rounded-full" />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-[#475569]">SalesPoint Track</span>
            <span className="font-bold text-[#0F766E]">86% Avg</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full w-[86%] bg-[#0D9488] rounded-full" />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'feedback',
    num: '05',
    title: 'Trainer Feedback',
    icon: MessageSquare,
    description:
      'Provide structured ratings, strengths, improvement areas, and targeted retraining assignments linked to specific modules.',
    previewTitle: 'Coaching & Retraining Log (Sample Data)',
    previewBody: (
      <div className="space-y-2.5 text-xs">
        <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
          <div className="flex justify-between font-semibold text-[#0F172A]">
            <span>Call Audit Evaluation</span>
            <span className="text-[#0F766E]">Rating: 4 / 5</span>
          </div>
          <p className="text-[#475569]">
            "Strong tone and empathy. Review the two-factor verification step before sharing account totals."
          </p>
        </div>
      </div>
    ),
  },
  {
    id: 'assessments',
    num: '06',
    title: 'Timed Assessments',
    icon: ClipboardCheck,
    description:
      'Run controlled Practice and Final exams with server-enforced timers, question flagging, autosave, and post-submit explanations.',
    previewTitle: 'Assessment Centre — Active Exam (Sample Data)',
    previewBody: (
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#0F172A]">Question 3 of 10</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 font-mono font-semibold text-[#0F172A]">
            <Clock className="h-3 w-3" /> 14:22
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`py-1.5 text-center rounded-lg border font-semibold ${
                n === 3
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : n < 3
                  ? 'bg-[#CCFBF1]/60 border-[#0D9488]/40 text-[#0F766E]'
                  : 'bg-white border-[#E2E8F0] text-[#475569]'
              }`}
            >
              {n}
            </div>
          ))}
        </div>
      </div>
    ),
  },
];

export function CapabilitiesShowcase() {
  const [activeId, setActiveId] = useState('materials');
  const active = CAPABILITIES.find((c) => c.id === activeId) || CAPABILITIES[0];
  const ActiveIcon = active.icon;

  return (
    <section id="features" className="py-12 md:py-24 bg-[#F8FAFC]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">Platform Capabilities</p>
          <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
            Everything You Need to Prepare for Your Role
          </h2>
          <p className="text-base text-[#475569] leading-relaxed">
            Explore the core tools trainees, trainers, and HR teams use across the pre-onboarding lifecycle.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Vertical Selectable List */}
          <div className="lg:col-span-5 space-y-2" role="tablist" aria-label="Platform Capabilities">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              const isActive = cap.id === activeId;
              return (
                <button
                  key={cap.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveId(cap.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                    isActive
                      ? 'bg-white border-[#0D9488] shadow-xs'
                      : 'bg-transparent border-transparent hover:bg-white/70 hover:border-[#E2E8F0]'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive ? 'bg-[#0F172A] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-[#0F766E]">{cap.num}</span>
                      <h3 className="text-sm font-bold text-[#0F172A]">{cap.title}</h3>
                    </div>
                    {isActive && (
                      <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{cap.description}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Contextual Preview */}
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-[20px] p-6 sm:p-8 shadow-xs">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
                      <ActiveIcon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#0F172A]">{active.previewTitle}</h3>
                  </div>
                </div>
                {active.previewBody}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
