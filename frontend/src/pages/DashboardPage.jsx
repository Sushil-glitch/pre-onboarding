import { useEffect, useState, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, LineChart, Line } from 'recharts';
import { Users, CheckCircle2, Clock, AlertTriangle, BookOpen, Award } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

function StatBox({ label, value, icon: Icon }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-semibold text-slate-900 mt-1">{value}</p>
      </div>
      <div className="h-9 w-9 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center">
        <Icon className="h-4 w-4" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback((silent = false) => {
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
  }, [toast]);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Pre-Onboarding Overview</h1>
          <p className="text-xs text-slate-500">Live trainee readiness, department performance, and certification metrics.</p>
        </div>
        <button
          onClick={downloadReport}
          className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
        >
          Export Performance CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatBox label="Total Trainees" value={s.totalTrainees} icon={Users} />
        <StatBox label="Onboarding Approved" value={s.approvedCount} icon={CheckCircle2} />
        <StatBox label="Final Pass Rate" value={`${s.passRate}%`} icon={Award} />
        <StatBox label="Active Retraining" value={s.retrainingCount} icon={Clock} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Department Performance</h2>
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

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Assessment Attempts</h2>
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
  );
}
