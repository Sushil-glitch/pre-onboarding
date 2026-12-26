import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function FeedbackRetrainingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [tab, setTab] = useState('feedback');
  const [feedback, setFeedback] = useState([]);
  const [retraining, setRetraining] = useState([]);
  const [trainees, setTrainees] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);

  const [fbForm, setFbForm] = useState({ traineeId: '', category: 'GENERAL', rating: 4, comment: '', actionRequired: false });
  const [rtForm, setRtForm] = useState({ traineeId: '', moduleId: '', reason: '', targetScore: 80 });

  const load = async () => {
    setLoading(true);
    try {
      const reqs = [api.get('/feedback'), api.get('/retraining'), api.get('/modules')];
      if (isStaff) reqs.push(api.get('/users?role=TRAINEE'));
      const [fbRes, rtRes, mRes, uRes] = await Promise.all(reqs);
      setFeedback(fbRes.data);
      setRetraining(rtRes.data);
      setModules(mRes.data);
      if (uRes) setTrainees(uRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const onSync = () => load();
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, []);

  const handleAddFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post('/feedback', { ...fbForm, rating: Number(fbForm.rating) });
      toast('Trainer feedback submitted');
      setFbForm({ traineeId: '', category: 'GENERAL', rating: 4, comment: '', actionRequired: false });
      load();
    } catch (err) {
      toast(err.message || 'Failed to submit feedback', 'error');
    }
  };

  const handleAssignRetraining = async (e) => {
    e.preventDefault();
    try {
      await api.post('/retraining', {
        ...rtForm,
        moduleId: rtForm.moduleId || null,
        targetScore: Number(rtForm.targetScore),
      });
      toast('Retraining assigned');
      setRtForm({ traineeId: '', moduleId: '', reason: '', targetScore: 80 });
      load();
    } catch (err) {
      toast(err.message || 'Failed to assign retraining', 'error');
    }
  };

  const updateRetrainingStatus = async (id, status) => {
    try {
      await api.patch(`/retraining/${id}/status`, { status });
      toast(`Retraining marked ${status.toLowerCase().replace('_', ' ')}`);
      load();
    } catch (err) {
      toast(err.message || 'Failed to update status', 'error');
    }
  };

  if (loading) return <Loader label="Loading feedback & retraining..." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Trainer Feedback & Retraining</h1>
          <p className="text-xs text-slate-500">Coaching feedback and targeted retraining assignments.</p>
        </div>
        <div className="flex rounded-md border border-slate-200 bg-white p-0.5">
          <button
            onClick={() => setTab('feedback')}
            className={`px-3 py-1 text-xs font-medium rounded ${tab === 'feedback' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}
          >
            Feedback ({feedback.length})
          </button>
          <button
            onClick={() => setTab('retraining')}
            className={`px-3 py-1 text-xs font-medium rounded ${tab === 'retraining' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}
          >
            Retraining ({retraining.length})
          </button>
        </div>
      </div>

      {tab === 'feedback' ? (
        <div className="space-y-4">
          {isStaff && (
            <form onSubmit={handleAddFeedback} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h2 className="text-xs font-semibold text-slate-800 flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Leave Trainer Feedback</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select required value={fbForm.traineeId} onChange={(e) => setFbForm({ ...fbForm, traineeId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                  <option value="">Select Trainee</option>
                  {trainees.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <select value={fbForm.category} onChange={(e) => setFbForm({ ...fbForm, category: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                  <option value="GENERAL">General</option>
                  <option value="CALL_AUDIT">Call Audit</option>
                  <option value="MOCK_SALES">Mock Sales</option>
                  <option value="ASSESSMENT">Assessment</option>
                </select>
                <input type="number" min={1} max={5} value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Rating (1-5)" />
              </div>
              <textarea required rows={2} placeholder="Feedback comment..." value={fbForm.comment} onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              <div className="flex justify-end">
                <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Submit Feedback</button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {feedback.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No feedback entries yet.</p>
            ) : (
              feedback.map((f) => (
                <div key={f.id} className="p-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {f.trainee?.fullName} <span className="font-normal text-slate-500">· by {f.trainer?.fullName}</span>
                    </span>
                    <span className="text-slate-500">{f.category} · {f.rating}/5</span>
                  </div>
                  <p className="text-xs text-slate-700">{f.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isStaff && (
            <form onSubmit={handleAssignRetraining} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h2 className="text-xs font-semibold text-slate-800 flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Assign Retraining</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select required value={rtForm.traineeId} onChange={(e) => setRtForm({ ...rtForm, traineeId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                  <option value="">Select Trainee</option>
                  {trainees.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <select value={rtForm.moduleId} onChange={(e) => setRtForm({ ...rtForm, moduleId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                  <option value="">Optional Module</option>
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
                <input type="number" min={50} max={100} value={rtForm.targetScore} onChange={(e) => setRtForm({ ...rtForm, targetScore: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Target Score %" />
              </div>
              <input required placeholder="Reason for retraining..." value={rtForm.reason} onChange={(e) => setRtForm({ ...rtForm, reason: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              <div className="flex justify-end">
                <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Assign Retraining</button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {retraining.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No retraining assignments.</p>
            ) : (
              retraining.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">{r.trainee?.fullName}</span>
                      <Badge value={r.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{r.reason}</p>
                    {r.module && <p className="text-[11px] text-slate-500 mt-0.5">Module: {r.module.title}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status === 'ASSIGNED' && (
                      <button onClick={() => updateRetrainingStatus(r.id, 'IN_PROGRESS')} className="px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50">
                        Start
                      </button>
                    )}
                    {r.status !== 'COMPLETED' && (
                      <button onClick={() => updateRetrainingStatus(r.id, 'COMPLETED')} className="px-2.5 py-1 text-xs bg-emerald-600 text-white rounded hover:bg-emerald-700">
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
