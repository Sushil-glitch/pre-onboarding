import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Headphones, MessageSquare, CheckCircle2, ArrowUpRight, X } from 'lucide-react';

const TRACKS = [
  {
    id: 'call-audit',
    title: 'Call Audit',
    accent: 'navy',
    icon: Headphones,
    summary:
      'Prepare QA analysts to evaluate recorded customer interactions, verify mandatory disclosures, and score calls against weighted compliance rubrics.',
    capabilities: [
      'Call quality evaluation against structured criteria',
      'Customer verification and disclosure compliance checks',
      'Recorded conversation analysis with transcript review',
      'Weighted evaluation checklists and quality scoring',
      'Automated gap analysis and missed criteria breakdown',
      'Timed Call Audit certification assessment',
    ],
    outcomes: [
      'Identify compliance violations accurately before live QA work',
      'Align audit scoring with expert trainer benchmarks',
    ],
  },
  {
    id: 'salespoint',
    title: 'SalesPoint',
    accent: 'teal',
    icon: MessageSquare,
    summary:
      'Equip sales representatives to run consultative discovery, frame product value clearly, and handle real-world customer objections.',
    capabilities: [
      'Structured customer communication and active listening',
      'Product understanding and value-led pitch framing',
      'Customer requirement identification during discovery',
      'Branching objection handling simulations',
      'Written sales pitch practice with trainer scoring',
      'Timed SalesPoint certification assessment',
    ],
    outcomes: [
      'Respond to pricing and competitor objections with confidence',
      'Demonstrate consistent discovery structure before live calls',
    ],
  },
];

export function TracksSection() {
  const [modalTrack, setModalTrack] = useState(null);
  const [auditChecks, setAuditChecks] = useState({ disclosure: true, verification: false });
  const [salesStep, setSalesStep] = useState(0);

  const salesResponses = [
    {
      label: 'Acknowledge & Ask Discovery',
      reply: '"I understand budget is key. Which manual reporting tasks take your team the most time each week?"',
      tag: 'Recommended',
    },
    {
      label: 'Frame Value vs. Cost',
      reply: '"Teams saving 6 hours weekly recover the subscription difference within the first month."',
      tag: 'Value Framing',
    },
  ];

  return (
    <section id="departments" className="py-12 md:py-24 bg-white border-y border-[#E2E8F0]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">Department Training Tracks</p>
          <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
            Training Designed Around Your Role
          </h2>
          <p className="text-base text-[#475569] leading-relaxed">
            Explore department-specific learning paths built around the responsibilities employees will handle.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Panel 1: Call Audit */}
          <div className="rounded-[18px] border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#0F172A] text-white flex items-center justify-center">
                  <Headphones className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-200/70 text-[#0F172A]">
                  Quality Assurance Track
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-[#0F172A]">Call Audit</h3>
                <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{TRACKS[0].summary}</p>
              </div>

              {/* Interactive Sample Call Evaluation Preview */}
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                  <span>Sample Evaluation Checklist</span>
                  <span className="text-[#0F172A]">
                    Score: {((auditChecks.disclosure ? 50 : 0) + (auditChecks.verification ? 50 : 0))}%
                  </span>
                </div>
                <label className="flex items-center justify-between gap-2 text-xs text-[#0F172A] p-2 rounded-lg bg-[#F8FAFC] cursor-pointer">
                  <span>Recording disclosure stated at call start</span>
                  <input
                    type="checkbox"
                    checked={auditChecks.disclosure}
                    onChange={(e) => setAuditChecks((c) => ({ ...c, disclosure: e.target.checked }))}
                    className="accent-[#0F172A] h-4 w-4"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs text-[#0F172A] p-2 rounded-lg bg-[#F8FAFC] cursor-pointer">
                  <span>Two-factor customer identity verified</span>
                  <input
                    type="checkbox"
                    checked={auditChecks.verification}
                    onChange={(e) => setAuditChecks((c) => ({ ...c, verification: e.target.checked }))}
                    className="accent-[#0F172A] h-4 w-4"
                  />
                </label>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#475569]">
                {TRACKS[0].capabilities.slice(0, 4).map((cap) => (
                  <li key={cap} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0F172A] shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setModalTrack(TRACKS[0])}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#020617] text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
              >
                Explore Track
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Panel 2: SalesPoint */}
          <div className="rounded-[18px] border border-[#0D9488]/25 bg-[#CCFBF1]/25 p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#0D9488] text-white flex items-center justify-center">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                  Consultative Sales Track
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-[#0F172A]">SalesPoint</h3>
                <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{TRACKS[1].summary}</p>
              </div>

              {/* Interactive Sales Conversation Preview */}
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                  <span>Sample Objection Response</span>
                  <div className="flex gap-1">
                    {salesResponses.map((r, i) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => setSalesStep(i)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                          salesStep === i ? 'bg-[#0D9488] text-white' : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                        }`}
                      >
                        Step {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
                  <span className="text-[10px] font-bold uppercase text-[#0F766E]">{salesResponses[salesStep].tag}</span>
                  <p className="text-[#0F172A] leading-relaxed">{salesResponses[salesStep].reply}</p>
                </div>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#475569]">
                {TRACKS[1].capabilities.slice(0, 4).map((cap) => (
                  <li key={cap} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setModalTrack(TRACKS[1])}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
              >
                Explore Track
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Accessible Track Detail Modal */}
      <AnimatePresence>
        {modalTrack && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="track-modal-title"
            className="fixed inset-0 z-50 bg-[#020617]/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setModalTrack(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E2E8F0] rounded-[18px] max-w-lg w-full p-6 space-y-5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Training Track Overview</span>
                  <h3 id="track-modal-title" className="text-xl font-bold text-[#0F172A] mt-0.5">
                    {modalTrack.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalTrack(null)}
                  aria-label="Close track details"
                  className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">{modalTrack.summary}</p>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">Included Capabilities</p>
                <ul className="space-y-1.5 text-xs text-[#475569]">
                  {modalTrack.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5">
                <p className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">Learning Outcomes</p>
                <ul className="space-y-1 text-xs text-[#475569]">
                  {modalTrack.outcomes.map((out) => (
                    <li key={out}>• {out}</li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setModalTrack(null)}
                  className="px-4 py-2 bg-[#0F172A] hover:bg-[#020617] text-white text-xs font-semibold rounded-xl"
                >
                  Close Preview
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
