import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Headphones, ClipboardCheck, MessageSquare, ShieldCheck } from 'lucide-react';

const STAGES = [
  {
    step: '01',
    title: 'Learn',
    icon: BookOpen,
    summary: 'Study assigned learning materials, company procedures and department-specific training resources.',
    detail:
      'Trainees start in Training Modules, reviewing department SOPs, compliance lessons, PDFs, and external resources assigned by HR or their Trainer/Manager.',
    statusBadge: 'TRAINING IN PROGRESS',
  },
  {
    step: '02',
    title: 'Practise',
    icon: Headphones,
    summary: 'Apply knowledge through realistic exercises and department-specific simulations.',
    detail:
      'Trainees complete Call Audit QA checklists against recorded transcripts and practise branching SalesPoint customer conversations and objection handling.',
    statusBadge: 'PRACTICE IN PROGRESS',
  },
  {
    step: '03',
    title: 'Assessment',
    icon: ClipboardCheck,
    summary: 'Complete assigned assessments to demonstrate understanding and practical competency.',
    detail:
      'Timed Practice and Final assessments feature server-enforced timers, question navigation, autosave, and automated or trainer-assisted scoring.',
    statusBadge: 'ASSESSMENT PENDING',
  },
  {
    step: '04',
    title: 'Feedback',
    icon: MessageSquare,
    summary: 'Review trainer feedback, performance results and areas requiring improvement.',
    detail:
      'Trainers review submissions, leave structured ratings and coaching notes, and assign targeted retraining modules when additional practice is needed.',
    statusBadge: 'UNDER REVIEW',
  },
  {
    step: '05',
    title: 'Approval',
    icon: ShieldCheck,
    summary: 'Complete the applicable evaluation and approval process before operational onboarding.',
    detail:
      'Once the Trainer/Manager marks a trainee Ready for Onboarding, HR or Super Admin reviews the full readiness record and grants final onboarding approval.',
    statusBadge: 'ONBOARDING APPROVED',
  },
];

export function JourneyTimeline() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STAGES[activeIdx];
  const CurrentIcon = current.icon;
  const progressWidth = `${(activeIdx / (STAGES.length - 1)) * 100}%`;

  return (
    <section id="how-it-works" className="py-12 md:py-24 bg-[#F8FAFC]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">How It Works</p>
          <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
            Your Journey from Learning to Approval
          </h2>
          <p className="text-base text-[#475569] leading-relaxed">
            A transparent five-stage workflow connecting trainees, trainers, and HR from day one.
          </p>
        </div>

        {/* Desktop Horizontal Connected Timeline */}
        <div className="hidden md:block relative pt-2">
          <div className="absolute top-7 left-8 right-8 h-0.5 bg-[#E2E8F0]" aria-hidden="true">
            <motion.div
              className="h-full bg-[#0D9488]"
              initial={false}
              animate={{ width: progressWidth }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          <div className="grid grid-cols-5 gap-4 relative">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isActive = idx === activeIdx;
              const isPassed = idx < activeIdx;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-current={isActive ? 'step' : undefined}
                  className="text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded-xl p-2 -m-2"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className={`h-10 w-10 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                        isActive
                          ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-sm'
                          : isPassed
                          ? 'bg-[#0D9488] border-[#0D9488] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#475569] group-hover:border-[#0D9488]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#0F766E]">STAGE {stage.step}</span>
                  <h3 className={`text-sm font-bold mt-0.5 ${isActive ? 'text-[#0F172A]' : 'text-[#475569]'}`}>
                    {stage.title}
                  </h3>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Vertical Connected Timeline */}
        <div className="md:hidden space-y-2.5">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive = idx === activeIdx;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-full text-left p-3.5 rounded-xl border flex items-center gap-3 transition-colors ${
                  isActive ? 'bg-white border-[#0D9488] shadow-xs' : 'bg-white/70 border-[#E2E8F0]'
                }`}
              >
                <div
                  className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-[#475569]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-bold text-[#0F766E]">STAGE {stage.step}</span>
                  <p className="text-sm font-bold text-[#0F172A]">{stage.title}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Stage Preview */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="bg-white border border-[#E2E8F0] rounded-[18px] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#CCFBF1] text-[#0F766E]">
                  Stage {current.step} · {current.title}
                </span>
                <span className="text-[11px] font-mono text-[#475569]">Status: {current.statusBadge}</span>
              </div>
              <h3 className="text-lg font-bold text-[#0F172A]">{current.summary}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{current.detail}</p>
            </div>

            <div className="shrink-0 flex items-center gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
              <div className="h-10 w-10 rounded-xl bg-[#0F172A] text-white flex items-center justify-center">
                <CurrentIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#475569]">Active Milestone</p>
                <p className="text-xs font-bold text-[#0F172A]">
                  {activeIdx + 1} of {STAGES.length} Stages
                </p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
