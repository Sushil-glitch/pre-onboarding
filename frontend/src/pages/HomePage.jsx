import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Headphones,
  Briefcase,
  ClipboardCheck,
  MessageSquare,
  BarChart3,
  CheckCircle2,
  ShieldCheck,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';
import { wakeUpBackend } from '../api/client';

const fadeUp = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.35 },
};

const WORKFLOW_STEPS = [
  { step: '01', title: 'Learn', desc: 'Complete department SOPs, compliance lessons, and training materials.' },
  { step: '02', title: 'Practise', desc: 'Audit anonymized calls and run branching SalesPoint customer scenarios.' },
  { step: '03', title: 'Assessment', desc: 'Take timed practice drills and controlled final certification exams.' },
  { step: '04', title: 'Feedback', desc: 'Receive trainer scoring, strengths, weaknesses, and targeted coaching.' },
  { step: '05', title: 'Onboarding Approval', desc: 'HR and Super Admin review readiness and grant final approval.' },
];

const FEATURES = [
  { icon: BookOpen, title: 'Learning Materials', desc: 'Structured SOPs, videos, PDFs, and mandatory compliance lessons with deadline tracking.' },
  { icon: Headphones, title: 'Mock Call Audits', desc: 'Audio playback controls, transcripts, and weighted QA checklists compared against expert keys.' },
  { icon: Briefcase, title: 'Sales Scenarios', desc: 'Branching customer conversations, objection handling, and consultative pitch exercises.' },
  { icon: BarChart3, title: 'Performance Tracking', desc: 'Real-time completion rates, attempt history, accuracy trends, and CSV exports.' },
  { icon: MessageSquare, title: 'Trainer Feedback', desc: 'Written evaluations, improvement suggestions, and automated retraining assignments.' },
  { icon: ClipboardCheck, title: 'Timed Assessments', desc: 'Randomized questions, answer autosave, flag-for-review, and server-side scoring.' },
];

const BENEFITS = [
  { icon: CheckCircle2, title: 'Improved Employee Readiness', desc: 'New hires master workflows and compliance rules before handling live customers.' },
  { icon: Headphones, title: 'Practical Experience', desc: 'Hands-on call auditing and realistic sales objections build day-one confidence.' },
  { icon: ShieldCheck, title: 'Consistent Evaluation', desc: 'Weighted rubrics and server-enforced assessments ensure fair, auditable scoring.' },
  { icon: Clock, title: 'Reduced Manual Effort', desc: 'Automated grading, progress tracking, and approval workflows save trainer and HR hours.' },
];

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    wakeUpBackend();
  }, []);

  const handleSignInClick = () => {
    if (user) {
      navigate(getDashboardPath(user.role));
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
              OP
            </div>
            <span className="font-semibold text-base text-slate-900 tracking-tight">OnboardPro</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-slate-900 transition-colors">Home</a>
            <a href="#about" className="hover:text-slate-900 transition-colors">About</a>
            <a href="#departments" className="hover:text-slate-900 transition-colors">Training Modules</a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">How It Works</a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                onClick={() => navigate(getDashboardPath(user.role))}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-md transition-colors"
              >
                Dashboard
              </button>
            ) : (
              <button
                onClick={handleSignInClick}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md transition-colors"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section id="home" className="py-16 lg:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-5"
            >
              <span className="inline-flex items-center px-2.5 py-1 rounded border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold">
                Call Audit & SalesPoint Pre-Onboarding
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-tight">
                Prepare Today. Perform Tomorrow.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                A structured pre-onboarding training and assessment platform where new employees complete process
                learning, practise real-world Call Audit and SalesPoint scenarios, and qualify for live operations.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={handleSignInClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md transition-colors"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#how-it-works"
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-md transition-colors"
                >
                  How It Works
                </a>
              </div>
            </motion.div>

            {/* Clean Training Dashboard Preview */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Onboarding Readiness Overview</p>
                  <p className="text-[11px] text-slate-500">Live training & certification progress</p>
                </div>
                <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-teal-50 text-teal-700 border border-teal-200">
                  Verified Workflow
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white border border-slate-200 rounded p-3">
                  <p className="text-[11px] text-slate-500">Modules</p>
                  <p className="text-lg font-semibold text-slate-900 mt-0.5">100%</p>
                </div>
                <div className="bg-white border border-slate-200 rounded p-3">
                  <p className="text-[11px] text-slate-500">Audit Score</p>
                  <p className="text-lg font-semibold text-teal-700 mt-0.5">92%</p>
                </div>
                <div className="bg-white border border-slate-200 rounded p-3">
                  <p className="text-[11px] text-slate-500">Final Exam</p>
                  <p className="text-lg font-semibold text-slate-900 mt-0.5">Passed</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5 text-teal-600" />
                    Call Audit QA & Compliance Track
                  </span>
                  <span className="text-slate-500">Stage 4 / 5</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full w-4/5 bg-teal-600 rounded-full" />
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="py-14 max-w-7xl mx-auto px-4 sm:px-6">
          <motion.div {...fadeUp} className="max-w-3xl">
            <h2 className="text-2xl font-semibold text-slate-900">Built for Day-One Operational Readiness</h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Before employees join live Call Audit or SalesPoint teams, they need more than slide decks. OnboardPro
              combines structured company SOPs, realistic practice simulations, timed assessments, and trainer
              evaluations into one accountable pre-onboarding pipeline—ensuring every hire meets quality and
              compliance benchmarks before approval.
            </p>
          </motion.div>
        </section>

        {/* Training Departments */}
        <section id="departments" className="py-14 bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <motion.div {...fadeUp}>
              <h2 className="text-2xl font-semibold text-slate-900">Department Training Tracks</h2>
              <p className="text-sm text-slate-500 mt-1">Role-aligned learning paths for Call Audit and SalesPoint.</p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <motion.div
                {...fadeUp}
                whileHover={{ y: -2 }}
                className="border border-slate-200 rounded-lg p-6 bg-slate-50/50 space-y-3"
              >
                <div className="h-9 w-9 rounded bg-slate-900 text-white flex items-center justify-center">
                  <Headphones className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">Call Audit</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Trainees learn QA rubrics, PCI/PII compliance rules, and mandatory disclosure checks. They practise
                  with anonymized call recordings, adjustable playback speeds, and weighted audit forms compared
                  against expert evaluations.
                </p>
                <ul className="text-xs text-slate-700 space-y-1 pt-1">
                  <li>• Recorded call auditing with transcript & checklist</li>
                  <li>• Automatic gap analysis & missed criteria breakdown</li>
                  <li>• Timed Call Audit certification exam</li>
                </ul>
              </motion.div>

              <motion.div
                {...fadeUp}
                whileHover={{ y: -2 }}
                className="border border-slate-200 rounded-lg p-6 bg-slate-50/50 space-y-3"
              >
                <div className="h-9 w-9 rounded bg-teal-600 text-white flex items-center justify-center">
                  <Briefcase className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">SalesPoint</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Trainees master consultative SPIN discovery, product value framing, and objection handling. Branching
                  customer scenarios and descriptive pitch exercises prepare reps for real sales conversations.
                </p>
                <ul className="text-xs text-slate-700 space-y-1 pt-1">
                  <li>• Branching customer conversation simulations</li>
                  <li>• Objection handling & pitch evaluation by trainers</li>
                  <li>• Timed SalesPoint certification assessment</li>
                </ul>
              </motion.div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-14 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <motion.div {...fadeUp}>
            <h2 className="text-2xl font-semibold text-slate-900">How It Works</h2>
            <p className="text-sm text-slate-500 mt-1">A transparent five-stage qualification workflow.</p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {WORKFLOW_STEPS.map((item) => (
              <motion.div
                key={item.step}
                {...fadeUp}
                className="bg-white border border-slate-200 rounded-lg p-4 space-y-2"
              >
                <span className="text-xs font-mono font-semibold text-teal-700">{item.step}</span>
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Platform Features */}
        <section className="py-14 bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <motion.div {...fadeUp}>
              <h2 className="text-2xl font-semibold text-slate-900">Platform Features</h2>
              <p className="text-sm text-slate-500 mt-1">Everything required to train, evaluate, and approve new hires.</p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <motion.div
                    key={f.title}
                    {...fadeUp}
                    whileHover={{ y: -2 }}
                    className="border border-slate-200 rounded-lg p-4 bg-white space-y-2"
                  >
                    <Icon className="h-4 w-4 text-teal-600" />
                    <h3 className="text-sm font-semibold text-slate-900">{f.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <motion.div {...fadeUp}>
            <h2 className="text-2xl font-semibold text-slate-900">Why OnboardPro</h2>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <motion.div key={b.title} {...fadeUp} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                  <Icon className="h-4 w-4 text-slate-900" />
                  <h3 className="text-sm font-semibold text-slate-900">{b.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{b.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-14 bg-slate-900 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold">Ready to begin your assigned training?</h2>
              <p className="text-sm text-slate-300">
                Sign in with your company-issued credentials to access your modules and assessments.
              </p>
            </div>
            <button
              onClick={handleSignInClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-md transition-colors shrink-0"
            >
              {user ? 'Go to Dashboard' : 'Sign In to Portal'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
              OP
            </div>
            <span className="font-semibold text-slate-900">OnboardPro</span>
            <span>·</span>
            <span>© {new Date().getFullYear()} All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#about" className="hover:text-slate-900">About</a>
            <a href="#departments" className="hover:text-slate-900">Departments</a>
            <a href="#how-it-works" className="hover:text-slate-900">How It Works</a>
            <a href="mailto:support@onboardpro.local" className="hover:text-slate-900">Contact Support</a>
            <span className="text-slate-400">Privacy Policy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
