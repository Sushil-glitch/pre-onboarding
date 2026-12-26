import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Minus } from 'lucide-react';

const FAQS = [
  {
    q: 'What is OnboardPro?',
    a: 'OnboardPro is a pre-onboarding training, practice, assessment, and approval platform designed for Call Audit and SalesPoint teams. It brings learning materials, realistic simulations, timed assessments, and trainer evaluations into one structured workflow.',
  },
  {
    q: 'Who can access the platform?',
    a: 'Access is restricted to authorised personnel with company-issued accounts across four roles: Trainee (Employee), Trainer / Manager, HR, and Super Admin.',
  },
  {
    q: 'How do I receive my training credentials?',
    a: 'Employee accounts are provisioned by HR or a Super Admin, who assign your department and trainer. Use the Sign In button to log in with your issued work email and password.',
  },
  {
    q: 'How are training modules assigned?',
    a: 'Modules are linked to your allocated department (Call Audit, SalesPoint, or shared compliance) and can also be directly assigned to you by a Trainer/Manager or HR.',
  },
  {
    q: 'What is the difference between Call Audit and SalesPoint training?',
    a: 'Call Audit focuses on quality assurance rubrics, compliance disclosures, and auditing recorded call transcripts. SalesPoint focuses on consultative discovery, branching customer conversations, pitch delivery, and objection handling.',
  },
  {
    q: 'How are assessments conducted?',
    a: 'Assessments are divided into Practice and Final exams. Each attempt uses a server-enforced countdown timer, question navigation, flag-for-review, and automatic answer saving. Objective questions are auto-scored upon submission, while descriptive or practical responses are evaluated by a trainer.',
  },
  {
    q: 'What happens if I do not pass an assessment?',
    a: 'If a final assessment score is below the configured passing threshold, your status updates to Retraining Required. Your Trainer/Manager can assign targeted retraining modules before you attempt the assessment again.',
  },
  {
    q: 'How can I view trainer feedback?',
    a: 'Once signed in, open the Feedback & Retraining page from the sidebar or click an incoming notification in the top bar to view ratings, comments, and any assigned retraining items.',
  },
  {
    q: 'How is onboarding approval determined?',
    a: 'After completing your training, practice exercises, and final assessment, your Trainer/Manager reviews your readiness and updates your status. Final Onboarding Approval is granted by HR or Super Admin and recorded in your status history.',
  },
  {
    q: 'Who should I contact if I face technical issues?',
    a: 'Please reach out to your HR representative or assigned Trainer/Manager for account access, department allocation, or technical support.',
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section id="faq" className="py-12 md:py-24 bg-white border-t border-[#E2E8F0]">
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">Support & Clarity</p>
          <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-base text-[#475569]">
            Clear answers about training tracks, assessments, feedback, and onboarding approval.
          </p>
        </div>

        <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded-lg"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#0F172A]">{item.q}</span>
                  <span className="h-7 w-7 rounded-full border border-[#E2E8F0] flex items-center justify-center shrink-0 text-[#475569]">
                    {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <p className="text-sm text-[#475569] leading-relaxed pt-2.5 pr-8">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
