import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, ClipboardCheck, Code2, Laptop, Award, Megaphone, LifeBuoy, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-semibold text-slate-900 mt-1">{value}</p>
      </div>
      <div className="h-9 w-9 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4" />
      </div>
    </div>
  );
}

export function TechDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    api
      .get('/tech/tech-dashboard')
      .then((res) => setData(res.data))
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  useEffect(() => {
    load(false);
    const onSync = () => load(true);
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, [load]);

  if (loading) return <Loader label="Loading technical onboarding dashboard..." />;
  if (!data) return <p className="text-sm text-slate-500">Unable to load dashboard.</p>;

  const daysLeft = user?.trainingDeadline
    ? Math.max(0, Math.ceil((new Date(user.trainingDeadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Welcome, {user.fullName}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user.department?.name || 'Technology'}
            {user.specialization ? ` · ${user.specialization.replace(/_/g, ' ')}` : ''}
            {user.reportingManager ? ` · Manager: ${user.reportingManager}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {daysLeft !== null && (
            <span className="text-xs px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
              {daysLeft} days left
            </span>
          )}
          <Badge value={user.onboardingStatus} />
        </div>
      </div>

      {/* Weighted Progress Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900">Overall Onboarding Completion</span>
          <span className="font-semibold text-teal-700">{data.overallProgress}%</span>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-teal-600 rounded-full transition-all duration-300" style={{ width: `${data.overallProgress}%` }} />
        </div>
        <p className="text-[11px] text-slate-500">
          Weighted across Profile (10%), System Setup (10%), Learning Modules (35%), Assessment (15%), Assignments (20%), and Final Approval (10%).
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Profile Completion" value={`${data.profileCompletion}%`} icon={Code2} />
        <StatCard label="System Setup" value={`${data.setupCompleted} / ${data.setupTotal}`} icon={Laptop} />
        <StatCard label="Learning Modules" value={`${data.completedModules} / ${data.totalModules}`} icon={BookOpen} />
        <StatCard label="Best Assessment Score" value={data.bestAssessmentScore !== null ? `${data.bestAssessmentScore}%` : '—'} icon={ClipboardCheck} />
        <StatCard label="Assignments Approved" value={`${data.assignmentsApproved} / ${data.assignmentsTotal}`} icon={CheckCircle2} />
        <StatCard label="Open Support Tickets" value={data.openTickets} icon={LifeBuoy} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[
              { to: '/tech/profile', label: 'Update Technical Profile' },
              { to: '/tech/setup', label: 'Complete System Setup' },
              { to: '/modules', label: 'Continue Learning Hub' },
              { to: '/tech/assignments', label: 'View Practical Assignments' },
              { to: '/tech/projects', label: 'Explore Project Library' },
              { to: '/tech/certificate', label: data.hasCertificate ? 'Download Certificate' : 'Certificate Status' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between px-3 py-2.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Megaphone className="h-4 w-4 text-teal-600" />
            Announcements & Feedback
          </h2>
          {data.announcements.length === 0 && data.recentFeedback.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No announcements or feedback yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.announcements.map((a) => (
                <div key={a.id} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <p className="font-semibold text-slate-900">{a.title}</p>
                  <p className="text-slate-600 mt-0.5">{a.body}</p>
                </div>
              ))}
              {data.recentFeedback.map((f) => (
                <div key={f.id} className="p-2.5 rounded bg-teal-50/50 border border-teal-200">
                  <p className="font-semibold text-slate-900">Feedback from {f.trainer?.fullName}</p>
                  <p className="text-slate-700 mt-0.5">{f.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {data.hasCertificate && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-emerald-900">
            <Award className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold">Onboarding Certificate Ready</p>
              <p className="text-xs text-emerald-700">Your approved completion certificate is available for download.</p>
            </div>
          </div>
          <Link to="/tech/certificate" className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-medium rounded-md hover:bg-emerald-800">
            View Certificate
          </Link>
        </div>
      )}
    </div>
  );
}
