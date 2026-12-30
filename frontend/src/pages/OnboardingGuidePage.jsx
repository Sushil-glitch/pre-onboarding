import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlayCircle, CheckCircle2, ArrowRight, Clock, ShieldCheck } from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';

const CHAPTERS = [
  { label: '1. Getting Started & Approval Flow', time: 0, display: '0:00' },
  { label: '2. Call Audit Trainee Portal', time: 105, display: '1:45' },
  { label: '3. Full Stack Developer Portal', time: 172, display: '2:52' },
  { label: '4. Business Analyst (15-Day Portal)', time: 259, display: '4:19' },
  { label: '5. Data Analyst (CSV & Validator)', time: 303, display: '5:03' },
  { label: '6. Daily Training Lifecycle', time: 361, display: '6:01' },
];

export function OnboardingGuidePage() {
  const { user } = useAuth();
  const videoRef = useRef(null);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [watched, setWatched] = useState(() => localStorage.getItem(`kt_watched_${user?.id || 'guest'}`) === '1');
  const dashboardPath = getDashboardPath(user);

  const jumpTo = (sec) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = sec;
    el.play().catch(() => {});
    setHasPlayed(true);
  };

  const markWatched = () => {
    localStorage.setItem(`kt_watched_${user?.id || 'guest'}`, '1');
    setWatched(true);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700">
            <PlayCircle className="h-3.5 w-3.5" />
            Trainee Walkthrough
          </span>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
            Onboarding Guide &amp; Dashboard Walkthrough
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Watch this quick walkthrough to understand your assigned dashboard, training modules, assessments, and submission flow.
          </p>
        </div>

        <Link
          to={dashboardPath}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors"
        >
          Continue to My Dashboard
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Zero-impact streaming video player (preload="none" so 0 video bytes load until Play) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
        <div className="bg-slate-950 aspect-video w-full relative">
          <video
            ref={videoRef}
            controls
            playsInline
            preload="none"
            poster="/videos/user-kt-poster.jpg"
            onPlay={() => setHasPlayed(true)}
            onEnded={markWatched}
            className="w-full h-full object-contain"
          >
            <source src="/videos/user-kt.mp4" type="video/mp4" />
            Your browser does not support embedded video playback.
          </video>
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1 font-medium">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              6 min 43 sec
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
              Streams on demand — zero impact on dashboard load speed
            </span>
          </div>

          <button
            type="button"
            onClick={markWatched}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium border transition-colors ${
              watched
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {watched ? 'Marked as Watched' : 'Mark as Watched'}
          </button>
        </div>
      </div>

      {/* Clickable Chapters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Jump to Chapter</h2>
          {!hasPlayed && (
            <span className="text-[11px] text-slate-500">Click any chapter to start streaming</span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {CHAPTERS.map((ch) => (
            <button
              key={ch.label}
              type="button"
              onClick={() => jumpTo(ch.time)}
              className="text-left px-3 py-2.5 rounded-md border border-slate-200 hover:border-teal-300 hover:bg-teal-50/60 transition-colors flex items-center justify-between gap-2"
            >
              <span className="text-xs font-medium text-slate-800">{ch.label}</span>
              <span className="text-[11px] font-mono text-teal-700 shrink-0">{ch.display}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
