import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, RotateCcw, CheckCircle2, XCircle, Headphones, Briefcase } from 'lucide-react';

const DEMO_DATA = {
  callAudit: {
    id: 'callAudit',
    label: 'Call Audit',
    icon: Headphones,
    title: 'Inbound Billing Inquiry — QA Check',
    durationSec: 24,
    transcript: [
      { time: '00:02', speaker: 'Agent', text: 'Thank you for calling Support. This call may be recorded for quality assurance.' },
      { time: '00:08', speaker: 'Customer', text: 'Hi, I need to check the balance on my account.' },
      { time: '00:14', speaker: 'Agent', text: 'Sure, your current balance is $142.00 due on Friday.' },
    ],
    question: "Did the agent verify the customer's identity before discussing account information?",
    options: [
      'Yes — the agent gave the recording disclosure and verified the caller',
      'No — the agent shared account balance without verifying customer identity',
      'Not applicable — balance inquiries do not require verification',
    ],
    correctIndex: 1,
    explanation:
      'Correct. While the agent stated the recording disclosure, they shared account balance details before completing customer identity verification.',
  },
  salesPoint: {
    id: 'salesPoint',
    label: 'SalesPoint',
    icon: Briefcase,
    title: 'Consultative Objection Handling — Retail POS',
    durationSec: 24,
    transcript: [
      { time: '00:03', speaker: 'Customer', text: 'Your platform looks solid, but the pricing is higher than our current tool.' },
      { time: '00:10', speaker: 'Rep', text: 'I understand budget matters. Can I ask how much time your team spends reconciling reports weekly?' },
      { time: '00:18', speaker: 'Customer', text: 'Usually around six hours every week across two managers.' },
    ],
    question: 'A customer believes the product is too expensive. How would you respond?',
    options: [
      'Offer an immediate 30% discount before understanding their workflow',
      'Acknowledge the concern, ask discovery questions, and frame value around time saved',
      'End the call and send a generic pricing sheet by email',
    ],
    correctIndex: 1,
    explanation:
      'Correct. Effective SalesPoint responses acknowledge the concern, uncover operational pain points, and connect pricing to measurable value.',
  },
};

const WAVEFORM_BARS = [28, 48, 72, 40, 88, 62, 35, 78, 92, 54, 42, 84, 66, 38, 74, 58, 44, 80, 50, 32];

export function HeroDemo() {
  const [activeTab, setActiveTab] = useState('callAudit');
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [reviewed, setReviewed] = useState(false);

  const demo = DEMO_DATA[activeTab];

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= demo.durationSec) {
          setPlaying(false);
          return demo.durationSec;
        }
        return prev + 1;
      });
    }, 350);
    return () => clearInterval(id);
  }, [playing, demo.durationSec]);

  const switchTab = (tabKey) => {
    setActiveTab(tabKey);
    setPlaying(false);
    setElapsed(0);
    setSelectedOption(null);
    setReviewed(false);
  };

  const handleReset = () => {
    setPlaying(false);
    setElapsed(0);
    setSelectedOption(null);
    setReviewed(false);
  };

  const progressPct = Math.round((elapsed / demo.durationSec) * 100);
  const activeLineIdx = elapsed < 8 ? 0 : elapsed < 16 ? 1 : 2;
  const isCorrect = selectedOption === demo.correctIndex;

  return (
    <div className="relative">
      {/* Subtle mint + lightweight grid backdrop */}
      <div
        aria-hidden="true"
        className="absolute -inset-3 sm:-inset-5 rounded-[24px] bg-[#CCFBF1]/55 border border-[#0D9488]/15"
        style={{
          backgroundImage:
            'radial-gradient(rgba(15, 23, 42, 0.08) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />

      <div className="relative bg-white border border-[#E2E8F0] rounded-[18px] shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] overflow-hidden">
        {/* Top bar with tabs */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#E2E8F0]">
            {Object.values(DEMO_DATA).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#CCFBF1] text-[#0F766E]">
            Sample Exercise
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="p-4 sm:p-5 space-y-4"
          >
            {/* Scenario header + playback simulation */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0F172A]">{demo.title}</p>
                <span className="text-[11px] font-mono text-[#475569]">
                  00:{String(elapsed).padStart(2, '0')} / 00:{String(demo.durationSec).padStart(2, '0')}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pause scenario playback' : 'Play scenario playback'}
                  className="h-8 w-8 rounded-full bg-[#0F172A] hover:bg-[#020617] text-white flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                </button>

                {/* Waveform / progress visualization */}
                <div className="flex-1 flex items-center gap-1 h-7" aria-hidden="true">
                  {WAVEFORM_BARS.map((height, idx) => {
                    const barPct = ((idx + 1) / WAVEFORM_BARS.length) * 100;
                    const filled = barPct <= progressPct;
                    return (
                      <div
                        key={idx}
                        style={{ height: `${height}%` }}
                        className={`flex-1 rounded-full transition-colors duration-200 ${
                          filled ? 'bg-[#0D9488]' : 'bg-slate-200'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Transcript snippet */}
              <div className="space-y-1.5 pt-1">
                {demo.transcript.map((line, idx) => (
                  <div
                    key={idx}
                    className={`text-[11px] px-2.5 py-1.5 rounded-lg border transition-colors ${
                      playing && activeLineIdx === idx
                        ? 'bg-white border-[#0D9488]/40 text-[#0F172A]'
                        : 'bg-white/70 border-transparent text-[#475569]'
                    }`}
                  >
                    <span className="font-semibold text-[#0F172A]">{line.speaker}</span>{' '}
                    <span className="text-slate-400 font-mono text-[10px]">({line.time})</span>: {line.text}
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Question */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#0F172A] leading-snug">{demo.question}</p>

              <div className="space-y-1.5" role="radiogroup" aria-label={demo.question}>
                {demo.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const showCorrect = reviewed && idx === demo.correctIndex;
                  const showWrong = reviewed && isSelected && idx !== demo.correctIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={reviewed}
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all flex items-start gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                        showCorrect
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                          : showWrong
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : isSelected
                          ? 'bg-[#CCFBF1]/45 border-[#0D9488] text-[#0F172A] font-medium'
                          : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#475569]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 h-3.5 w-3.5 rounded-full border shrink-0 flex items-center justify-center ${
                          isSelected ? 'border-[#0D9488] bg-[#0D9488]' : 'border-slate-300'
                        }`}
                      >
                        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {reviewed && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    isCorrect
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <p className="leading-relaxed">{demo.explanation}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => selectedOption !== null && setReviewed(true)}
                  disabled={selectedOption === null || reviewed}
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#0D9488] disabled:opacity-45 text-white text-xs font-semibold rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                >
                  Review Answer
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
