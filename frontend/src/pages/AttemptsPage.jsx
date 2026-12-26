import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function AttemptsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);
  const [attempts, setAttempts] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [evalModal, setEvalModal] = useState(null);
  const [evalForm, setEvalForm] = useState({ score: 80, evaluationNotes: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    const q = typeFilter ? `?type=${typeFilter}` : '';
    api
      .get(`/assessments/attempts/history${q}`)
      .then((res) => setAttempts(res.data))
      .catch((err) => {
        if (!silent) toast(err.message || 'Failed to load attempts', 'error');
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [typeFilter, toast]);

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    const onSync = () => load(true);
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, [load]);

  const handleEvaluate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/assessments/attempts/${evalModal.id}/evaluate`, {
        score: Number(evalForm.score),
        evaluationNotes: evalForm.evaluationNotes,
      });
      toast('Attempt evaluated successfully');
      setEvalModal(null);
      load(false);
    } catch (err) {
      toast(err.message || 'Evaluation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Attempt History</h1>
          <p className="text-xs text-slate-500">Complete audit log of practice and final assessment attempts.</p>
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value="">All Types</option>
          <option value="PRACTICE">Practice Only</option>
          <option value="FINAL">Final Only</option>
        </select>
      </div>

      {loading ? (
        <Loader label="Loading attempt history..." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                {isStaff && <th className="px-4 py-2.5 font-medium">Trainee</th>}
                <th className="px-4 py-2.5 font-medium">Assessment</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Score</th>
                <th className="px-4 py-2.5 font-medium">Outcome</th>
                <th className="px-4 py-2.5 font-medium">Submitted</th>
                {isStaff && <th className="px-4 py-2.5 font-medium text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attempts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">No attempts recorded yet.</td>
                </tr>
              ) : (
                attempts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    {isStaff && (
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {a.trainee?.fullName} <span className="text-slate-400">({a.trainee?.employeeCode})</span>
                      </td>
                    )}
                    <td className="px-4 py-2.5 font-medium text-slate-800">{a.assessment?.title}</td>
                    <td className="px-4 py-2.5"><Badge value={a.assessment?.type} /></td>
                    <td className="px-4 py-2.5"><Badge value={a.status} /></td>
                    <td className="px-4 py-2.5 font-semibold">{a.score !== null ? `${a.score}%` : '—'}</td>
                    <td className="px-4 py-2.5">
                      {a.passed === null ? '—' : <Badge value={a.passed ? 'PASSED' : 'FAILED'} />}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : 'In progress'}
                    </td>
                    {isStaff && (
                      <td className="px-4 py-2.5 text-right">
                        {a.manualEvaluationPending ? (
                          <button
                            onClick={() => {
                              setEvalModal(a);
                              setEvalForm({ score: a.score ?? 80, evaluationNotes: '' });
                            }}
                            className="px-2.5 py-1 text-xs bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 rounded font-medium"
                          >
                            Evaluate
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {evalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleEvaluate} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Evaluate Attempt — {evalModal.trainee?.fullName}</h3>
            <p className="text-xs text-slate-500">{evalModal.assessment?.title}</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Final Score (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={evalForm.score}
                  onChange={(e) => setEvalForm({ ...evalForm, score: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Evaluation Notes</label>
                <textarea
                  required
                  rows={3}
                  value={evalForm.evaluationNotes}
                  onChange={(e) => setEvalForm({ ...evalForm, evaluationNotes: e.target.value })}
                  placeholder="Provide detailed feedback on descriptive/practical answers..."
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEvalModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-50">
                {saving ? 'Saving...' : 'Submit Evaluation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
