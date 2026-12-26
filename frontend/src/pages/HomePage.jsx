import { lazy, Suspense, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  ShieldCheck,
  Eye,
  MessageSquare,
  Clock,
  BookOpen,
} from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';
import { wakeUpBackend } from '../api/client';
import { LandingNav } from '../components/landing/LandingNav';
import { HeroDemo } from '../components/landing/HeroDemo';

const TracksSection = lazy(() =>
  import('../components/landing/TracksSection').then((m) => ({ default: m.TracksSection }))
);
const JourneyTimeline = lazy(() =>
  import('../components/landing/JourneyTimeline').then((m) => ({ default: m.JourneyTimeline }))
);
const RolesShowcase = lazy(() =>
  import('../components/landing/RolesShowcase').then((m) => ({ default: m.RolesShowcase }))
);
const CapabilitiesShowcase = lazy(() =>
  import('../components/landing/CapabilitiesShowcase').then((m) => ({ default: m.CapabilitiesShowcase }))
);
const FaqSection = lazy(() =>
  import('../components/landing/FaqSection').then((m) => ({ default: m.FaqSection }))
);

const ABOUT_CONCEPTS = [
  {
    num: '01',
    title: 'Learn the Process',
    desc: 'Understand department-specific procedures, operational standards and compliance requirements.',
  },
  {
    num: '02',
    title: 'Apply Your Knowledge',
    desc: 'Practise realistic workplace situations in a controlled learning environment.',
  },
  {
    num: '03',
    title: 'Demonstrate Readiness',
    desc: 'Complete assessments, receive feedback and progress through the approval process.',
  },
];

const OUTCOMES = [
  {
    icon: CheckCircle2,
    title: 'Improved Employee Readiness',
    desc: 'New hires master department procedures and compliance standards before handling live work.',
  },
  {
    icon: Headphones,
    title: 'Practical Learning Experience',
    desc: 'Hands-on call audit checklists and branching sales conversations build real workplace familiarity.',
  },
  {
    icon: ShieldCheck,
    title: 'Consistent Evaluation',
    desc: 'Weighted rubrics and server-timed assessments keep scoring fair, structured, and auditable.',
  },
  {
    icon: Eye,
    title: 'Clear Progress Visibility',
    desc: 'Trainees, trainers, and HR share real-time visibility into module completion and readiness status.',
  },
  {
    icon: MessageSquare,
    title: 'Structured Trainer Feedback',
    desc: 'Written ratings, strengths, improvement notes, and targeted retraining keep coaching actionable.',
  },
  {
    icon: Clock,
    title: 'Reduced Manual Coordination',
    desc: 'Automated objective scoring, status history tracking, and in-app notifications streamline handoffs.',
  },
];

const fadeUp = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.15 },
  transition: { duration: 0.35, ease: 'easeOut' },
};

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
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col"
        style={{ fontFamily: "'Manrope', Inter, -apple-system, BlinkMacSystemFont, sans-serif" }}
      >
        {/* Sticky Navigation */}
        <LandingNav user={user} onSignInClick={handleSignInClick} />

        <main className="flex-1">
          {/* 3. Hero Section */}
          <section id="home" className="py-12 md:py-24 bg-white border-b border-[#E2E8F0]">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="lg:col-span-6 space-y-6"
              >
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-[#0D9488]/25 bg-[#CCFBF1]/60 text-[#0F766E] text-xs font-bold tracking-wider uppercase">
                  Employee Pre-Onboarding Platform
                </span>

                <h1 className="text-[clamp(2.35rem,4.8vw,4.1rem)] font-extrabold tracking-tight leading-[1.08]">
                  <span className="block text-[#0F172A]">Prepare Today.</span>
                  <span className="block text-[#0F766E]">Perform Tomorrow.</span>
                </h1>

                <p className="text-[clamp(1rem,1.4vw,1.125rem)] text-[#475569] leading-relaxed max-w-xl">
                  Build the knowledge, practical skills and confidence needed for your role through structured
                  training, realistic workplace scenarios, assessments and personalised trainer feedback.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSignInClick}
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#0F172A] hover:bg-[#020617] text-white text-sm font-semibold rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                  >
                    <span>{user ? 'Go to Dashboard' : 'Sign In to Get Started'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <a
                    href="#departments"
                    className="inline-flex items-center justify-center px-5 py-3 border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                  >
                    Explore Training Tracks
                  </a>
                </div>

                <p className="text-xs sm:text-sm font-medium text-[#475569] pt-1">
                  Structured learning. Practical experience. Confident beginnings.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="lg:col-span-6"
              >
                <HeroDemo />
              </motion.div>
            </div>
          </section>

          {/* 4. About OnboardPro */}
          <section id="about" className="py-12 md:py-24 bg-[#F8FAFC]">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <motion.div {...fadeUp} className="lg:col-span-7 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">About OnboardPro</p>
                  <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-[#0F172A] tracking-tight leading-tight">
                    Built for Day-One Readiness
                  </h2>
                  <p className="text-base text-[#475569] leading-relaxed">
                    Starting a new role involves more than understanding company policies. Employees need practical
                    experience, clear guidance and confidence before handling real responsibilities.
                  </p>
                  <p className="text-base text-[#475569] leading-relaxed">
                    OnboardPro brings learning materials, practical simulations, assessments and trainer feedback
                    together in one structured pre-onboarding journey.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {ABOUT_CONCEPTS.map((c) => (
                    <div key={c.num} className="space-y-1.5 border-t-2 border-[#0D9488]/40 pt-3">
                      <span className="text-xs font-mono font-bold text-[#0F766E]">{c.num}.</span>
                      <h3 className="text-sm font-bold text-[#0F172A]">{c.title}</h3>
                      <p className="text-xs text-[#475569] leading-relaxed">{c.desc}</p>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Accurate Application Preview */}
              <motion.div
                {...fadeUp}
                className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-[18px] p-5 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-[#0F172A] text-white flex items-center justify-center">
                      <BookOpen className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Pre-Onboarding Pipeline</p>
                      <p className="text-[11px] text-[#475569]">Sample trainee readiness view</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#CCFBF1] text-[#0F766E]">
                    Sample Data
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">1. Department Modules</span>
                    <span className="text-[#0F766E] font-bold">Completed</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">2. Call Audit & Sales Practice</span>
                    <span className="text-[#0F766E] font-bold">Submitted</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">3. Final Certification Exam</span>
                    <span className="text-[#0F172A] font-bold">Ready for Review</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* Lazy-loaded interactive sections below the fold */}
          <Suspense fallback={<div className="py-16 text-center text-xs text-[#475569]">Loading section...</div>}>
            {/* 5. Department Training Tracks */}
            <TracksSection />

            {/* 6. How It Works */}
            <JourneyTimeline />

            {/* 7. One Platform, Three Roles */}
            <RolesShowcase />

            {/* 8. Platform Capabilities */}
            <CapabilitiesShowcase />
          </Suspense>

          {/* 9. Why OnboardPro */}
          <section className="py-12 md:py-24 bg-[#0F172A] text-white">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
              <motion.div {...fadeUp} className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#CCFBF1]">Why OnboardPro</p>
                <h2 className="text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-white tracking-tight leading-tight">
                  Better Preparation. More Confident Teams.
                </h2>
                <p className="text-base text-slate-300 leading-relaxed">
                  Structured pre-onboarding gives employees clarity and gives trainers and HR an auditable path to readiness.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {OUTCOMES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.title}
                      {...fadeUp}
                      className="rounded-[16px] border border-slate-800 bg-slate-900/60 p-6 space-y-3"
                    >
                      <div className="h-9 w-9 rounded-xl bg-[#0D9488]/20 text-[#CCFBF1] flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-base font-bold text-white">{item.title}</h3>
                      <p className="text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 10. FAQ */}
          <Suspense fallback={<div className="py-12 text-center text-xs text-[#475569]">Loading FAQ...</div>}>
            <FaqSection />
          </Suspense>

          {/* 11. Final Call to Action */}
          <section
            className="py-14 md:py-20 bg-[#020617] text-white relative overflow-hidden"
            style={{
              backgroundImage: 'radial-gradient(rgba(204, 251, 241, 0.08) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          >
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 relative z-10">
              <div className="max-w-xl space-y-2.5">
                <h2 className="text-[clamp(1.75rem,3vw,2.4rem)] font-bold tracking-tight">
                  Ready to Begin Your Training?
                </h2>
                <p className="text-base text-slate-300 leading-relaxed">
                  Access your assigned learning materials, complete practical exercises and take the next step towards
                  your onboarding.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignInClick}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold rounded-xl transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1]"
              >
                <span>{user ? 'Go to Dashboard' : 'Sign In to Portal'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </main>

        {/* 12. Footer */}
        <footer className="bg-white border-t border-[#E2E8F0] py-12">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#E2E8F0]">
              <div className="space-y-3">
                <Link to="/" className="inline-flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-[#0F172A] text-white flex items-center justify-center text-xs font-bold">
                    OP
                  </div>
                  <span className="font-bold text-base text-[#0F172A]">OnboardPro</span>
                </Link>
                <p className="text-xs text-[#475569] leading-relaxed max-w-xs">
                  Pre-onboarding training, Call Audit & SalesPoint practice, timed assessments, and approval workflows.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Platform</p>
                <ul className="space-y-2 text-xs text-[#475569]">
                  <li><a href="#about" className="hover:text-[#0F172A]">About</a></li>
                  <li><a href="#departments" className="hover:text-[#0F172A]">Training Tracks</a></li>
                  <li><a href="#how-it-works" className="hover:text-[#0F172A]">How It Works</a></li>
                  <li><a href="#features" className="hover:text-[#0F172A]">Features</a></li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Resources</p>
                <ul className="space-y-2 text-xs text-[#475569]">
                  <li><a href="#faq" className="hover:text-[#0F172A]">FAQ</a></li>
                  <li>
                    <button type="button" onClick={handleSignInClick} className="hover:text-[#0F172A]">
                      {user ? 'Dashboard' : 'Sign In'}
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Access & Support</p>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Accounts are provisioned by HR or Super Admin. Contact your internal HR team or assigned trainer for
                  credentials or assistance.
                </p>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#475569]">
              <p>© {new Date().getFullYear()} OnboardPro. All rights reserved.</p>
              <p className="text-[11px] text-slate-400">Call Audit & SalesPoint Pre-Onboarding Platform</p>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
