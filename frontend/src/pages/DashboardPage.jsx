import { useEffect, useState, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BookOpen,
  Award,
  UserPlus,
  CalendarClock,
  ArrowRight,
  Copy,
  Check,
  Phone,
  Workflow,
  ClipboardList,
  AlertCircle,
  Download,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

function StatBox({ label, value, icon: Icon, accent = 'bg-slate-100 text-slate-600' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-semibold text-slate-900 mt-1">{value}</p>
      </div>
      <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${accent}`}>
        <Icon className="h-4 w-4" />
      </div>
    </div>
  );
}

const SELECTION_BADGE = {
  Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Hold: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
};

function HrSopQuickPanel({ toast }) {
  const [sop, setSop] = useState(null);
  const [sopTab, setSopTab] = useState('workflow');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    api
      .get('/hr-recruitment/sop')
      .then((res) => setSop(res.data))
      .catch(() => {});
  }, []);

  if (!sop) return null;

  const copyText = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast('Clipboard permission blocked', 'error');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">HR Recruitment SOP — Quick Operational Hub</h2>
          <p className="text-xs text-slate-500">
            Akshara 12-step hiring procedure, call/email templates, roles, and Day-1 handover checklist.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'workflow', label: '12-Step Flow', icon: Workflow },
            { key: 'scripts', label: 'Scripts & Emails', icon: Phone },
            { key: 'roles', label: 'Roles & POCs', icon: ClipboardList },
            { key: 'checklist', label: 'Checklist (21)', icon: CheckCircle2 },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setSopTab(key)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sopTab === key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {sopTab === 'workflow' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {sop.stages.map((st) => (
            <div key={st.step} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-1">
              <div className="flex items-center gap-2">
                <span className="h-5 w-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {st.step}
                </span>
                <p className="text-xs font-semibold text-slate-900 truncate">{st.title}</p>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{st.shortFlow}</p>
              {st.confirmationNote && (
                <p className="text-[10px] text-amber-700 flex items-center gap-1 pt-0.5">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  <span className="truncate">{st.confirmationNote}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {sopTab === 'scripts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {[...sop.phoneScripts, ...sop.emailFormats].map((item) => {
            const fullText = item.subject ? `Subject: ${item.subject}\n\n${item.body}` : item.body;
            return (
              <div key={item.id} className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-500">{item.stage}</p>
                  </div>
                  <button
                    onClick={() => copyText(item.id, fullText)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    {copiedId === item.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === item.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
                {item.subject && (
                  <p className="text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded px-2 py-1">
                    Subject: {item.subject}
                  </p>
                )}
                <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-600 leading-relaxed max-h-28 overflow-y-auto">
                  {item.body}
                </pre>
              </div>
            );
          })}
        </div>
      )}

      {sopTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {sop.rolesAndResponsibilities.map((r) => (
            <div key={r.role} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60">
              <p className="text-xs font-semibold text-slate-900">{r.role}</p>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{r.responsibilities}</p>
            </div>
          ))}
        </div>
      )}

      {sopTab === 'checklist' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {sop.checklistGroups.map((g) => (
            <div key={g.key} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">{g.title}</p>
              <ul className="space-y-1 text-[11px] text-slate-600 list-disc list-inside">
                {g.items.map((it) => (
                  <li key={it.id}>{it.label}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Careers Mail: <strong className="text-slate-700 font-mono">careers@aksharaenterprises.info</strong> (Zoho Mail / Meeting · 15-min reminder)</span>
          <span>Timings: <strong className="text-slate-700">{sop.meta.standardOfficeTimings}</strong></span>
        </div>
        <Link
          to="/hr-recruitment"
          className="inline-flex items-center gap-1 font-medium text-slate-900 hover:underline"
        >
          Open full ATS Candidate Tracker &amp; interactive placeholder filler
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      api
        .get('/analytics/dashboard')
        .then((res) => setData(res.data))
        .catch((err) => {
          if (!silent) toast(err.message || 'Failed to load dashboard', 'error');
        })
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [toast]
  );

  useEffect(() => {
    loadDashboard(false);
    const onSync = () => loadDashboard(true);
    window.addEventListener('app:sync', onSync);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadDashboard(true);
    }, 10000);
    return () => {
      window.removeEventListener('app:sync', onSync);
      clearInterval(interval);
    };
  }, [loadDashboard]);

  if (user.role === 'TRAINEE') {
    if (user.department?.code === 'TECHNOLOGY') return <Navigate to="/tech/dashboard" replace />;
    if (user.department?.code === 'BUSINESS_ANALYST') return <Navigate to="/ba-practice" replace />;
    if (user.department?.code === 'DATA_ANALYST') return <Navigate to="/da-practice" replace />;
    if (user.department?.code === 'BUSINESS_OPERATIONS') return <Navigate to="/biz-ops" replace />;
  }

  if (loading) return <Loader label="Loading dashboard metrics..." />;
  if (!data) return <p className="text-sm text-slate-500">Unable to load dashboard.</p>;

  if (user.role === 'TRAINEE') {
    const s = data.summary;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Welcome, {user.fullName}</h1>
            <p className="text-xs text-slate-500">Track your pre-onboarding training, assessments, and readiness.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Onboarding Status:</span>
            <Badge value={s.onboardingStatus} />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatBox label="Modules Completed" value={`${s.completedModules} / ${s.totalModules}`} icon={BookOpen} />
          <StatBox label="Avg Practice Score" value={`${s.avgPracticeScore}%`} icon={CheckCircle2} />
          <StatBox label="Best Final Score" value={s.bestFinalScore !== null ? `${s.bestFinalScore}%` : '—'} icon={Award} />
          <StatBox label="Pending Retraining" value={s.pendingRetraining} icon={AlertTriangle} />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Assessment Score Trend</h2>
          {data.scoreTrend.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Complete a practice or final assessment to see your score trend.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="#4f46e5" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    );
  }

  const s = data.summary;
  const rec = data.recruitment;

  const downloadReport = async () => {
    try {
      const csv = await api.get('/analytics/performance/csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'performance-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('Performance CSV exported');
    } catch (err) {
      toast(err.message || 'Failed to export CSV', 'error');
    }
  };

  const downloadRecruitmentCsv = async () => {
    try {
      const blobData = await api.get('/hr-recruitment/candidates/export/csv', { responseType: 'blob' });
      const blob = new Blob([blobData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hr-candidate-tracker.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('HR Candidate Tracker CSV exported');
    } catch (err) {
      toast(err.message || 'Failed to export recruitment CSV', 'error');
    }
  };

  const isHr = user.role === 'HR';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            {isHr ? 'HR Recruitment & Onboarding Dashboard' : 'Pre-Onboarding Overview'}
          </h1>
          <p className="text-xs text-slate-500">
            {isHr
              ? 'Manage the 12-step recruitment pipeline, candidate coordination, SOP scripts, and trainee onboarding readiness.'
              : 'Live trainee readiness, department performance, and certification metrics.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(isHr || user.role === 'SUPER_ADMIN') && (
            <Link
              to="/hr-recruitment"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Open Full ATS &amp; SOP
            </Link>
          )}
          {isHr && (
            <button
              onClick={downloadRecruitmentCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
            >
              <Download className="h-3.5 w-3.5" />
              Export ATS CSV
            </button>
          )}
          <button
            onClick={downloadReport}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
          >
            Export Performance CSV
          </button>
        </div>
      </div>

      {/* HR Recruitment Pipeline Section (Prominent on /hr/dashboard, compact summary on /super-admin/dashboard) */}
      {rec && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">HR Recruitment Pipeline</h2>
            <Link to="/hr-recruitment" className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">
              Manage candidates <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatBox label="Total Candidates" value={rec.summary.total} icon={Users} accent="bg-slate-100 text-slate-700" />
            <StatBox label="Scheduled / Active" value={rec.summary.scheduled} icon={CalendarClock} accent="bg-blue-50 text-blue-700" />
            <StatBox label="Pending Feedback" value={rec.summary.pending} icon={Clock} accent="bg-amber-50 text-amber-700" />
            <StatBox label="Selected" value={rec.summary.selected} icon={CheckCircle2} accent="bg-emerald-50 text-emerald-700" />
            <StatBox label="Payroll / Onboarding" value={rec.summary.handedOver} icon={Award} accent="bg-indigo-50 text-indigo-700" />
          </div>

          {isHr && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Recruitment Stage Breakdown</h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rec.pipelineBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Candidates" fill="#0f172a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">Recent Candidates</h3>
                  <Link to="/hr-recruitment" className="text-xs font-medium text-indigo-600 hover:underline">
                    Add / Edit
                  </Link>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 font-medium">Candidate</th>
                        <th className="py-2 font-medium">Category</th>
                        <th className="py-2 font-medium">Stage</th>
                        <th className="py-2 font-medium text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rec.recentCandidates.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500">
                            No candidates logged yet.{' '}
                            <Link to="/hr-recruitment" className="text-slate-900 font-medium underline">
                              Add your first candidate
                            </Link>
                          </td>
                        </tr>
                      ) : (
                        rec.recentCandidates.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="py-2">
                              <Link to="/hr-recruitment" className="font-medium text-slate-800 hover:underline">
                                {c.candidateName}
                              </Link>
                              {c.roleApplied && <div className="text-[11px] text-slate-400">{c.roleApplied}</div>}
                            </td>
                            <td className="py-2 text-slate-600">{c.category}</td>
                            <td className="py-2 text-slate-600 truncate max-w-[160px]">
                              <div>{c.interviewStatus}</div>
                              {c.interviewMode === 'Online (Zoho Meeting)' && (
                                <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-medium">
                                  Online · Zoho
                                </span>
                              )}
                            </td>
                            <td className="py-2 text-right">
                              <span className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-medium ${SELECTION_BADGE[c.selectionStatus] || SELECTION_BADGE.Pending}`}>
                                {c.selectionStatus}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {isHr && <HrSopQuickPanel toast={toast} />}
        </div>
      )}

      {/* Existing Pre-Onboarding Overview (preserved cleanly for all staff roles) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Pre-Onboarding &amp; Training Readiness</h2>
          <Link to="/employees" className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">
            View employees <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatBox label="Total Trainees" value={s.totalTrainees} icon={Users} />
          <StatBox label="Onboarding Approved" value={s.approvedCount} icon={CheckCircle2} />
          <StatBox label="Final Pass Rate" value={`${s.passRate}%`} icon={Award} />
          <StatBox label="Active Retraining" value={s.retrainingCount} icon={Clock} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Department Performance</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departmentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="avgScore" name="Avg Final Score %" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="passRate" name="Pass Rate %" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Assessment Attempts</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Trainee</th>
                    <th className="py-2 font-medium">Assessment</th>
                    <th className="py-2 font-medium">Type</th>
                    <th className="py-2 font-medium text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">No attempts submitted yet.</td>
                    </tr>
                  ) : (
                    data.recentAttempts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 font-medium text-slate-800">{a.trainee?.fullName}</td>
                        <td className="py-2 text-slate-600 truncate max-w-[160px]">{a.assessment?.title}</td>
                        <td className="py-2"><Badge value={a.assessment?.type} /></td>
                        <td className="py-2 text-right font-semibold text-slate-900">{a.score ?? 0}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
