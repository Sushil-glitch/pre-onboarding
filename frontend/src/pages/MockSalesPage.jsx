import { useEffect, useState } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function MockSalesPage() {
  const { user } = useAuth();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [scenarios, setScenarios] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [pitchResponse, setPitchResponse] = useState('');
  const [objectionResponses, setObjectionResponses] = useState({});
  const [submittedIdeal, setSubmittedIdeal] = useState('');
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, subRes] = await Promise.all([
        api.get('/mock-sales/scenarios'),
        api.get('/mock-sales/submissions'),
      ]);
      setScenarios(sRes.data);
      setSubmissions(subRes.data);
      if (sRes.data.length > 0 && !active) setActive(sRes.data[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await api.post(`/mock-sales/scenarios/${active.id}/submit`, {
      pitchResponse,
      objectionResponses,
    });
    setSubmittedIdeal(res.data.scenario?.idealPitch || '');
    setPitchResponse('');
    setObjectionResponses({});
    load();
  };

  const handleReview = async (e) => {
    e.preventDefault();
    await api.patch(`/mock-sales/submissions/${reviewModal.id}/review`, {
      trainerScore: Number(reviewForm.trainerScore),
      trainerFeedback: reviewForm.trainerFeedback,
    });
    setReviewModal(null);
    load();
  };

  if (loading) return <Loader label="Loading mock sales scenarios..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Mock Sales Scenarios</h1>
        <p className="text-xs text-slate-500">Practice consultative SalesPoint pitches and objection handling.</p>
      </div>

      {active && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{active.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{active.description}</p>
              </div>
              <select
                value={active.id}
                onChange={(e) => {
                  setActive(scenarios.find((s) => s.id === e.target.value));
                  setSubmittedIdeal('');
                }}
                className="px-2 py-1 text-xs border border-slate-300 rounded-md"
              >
                {scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>

            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-700 uppercase">Customer Persona</p>
              <p className="text-xs text-slate-700 mt-1">{active.customerPersona}</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-800 mb-1.5">Evaluation Criteria</p>
              <div className="space-y-1">
                {(active.evaluationCriteria || []).map((c) => (
                  <div key={c.id} className="flex justify-between text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded">
                    <span>{c.criterion}</span>
                    <span className="font-medium">{c.maxPoints} pts</span>
                  </div>
                ))}
              </div>
            </div>

            {submittedIdeal && (
              <div className="p-3 rounded-md bg-indigo-50 border border-indigo-200">
                <p className="text-[11px] font-semibold text-indigo-800 uppercase">Reference Ideal Pitch (Unlocked)</p>
                <p className="text-xs text-indigo-900 mt-1">{submittedIdeal}</p>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Your Pitch & Objection Responses</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Opening Discovery & Value Pitch</label>
              <textarea
                required
                rows={3}
                value={pitchResponse}
                onChange={(e) => setPitchResponse(e.target.value)}
                placeholder="Write your consultative pitch..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>

            {(active.objections || []).map((obj, idx) => (
              <div key={idx}>
                <label className="block text-xs font-medium text-slate-700 mb-1">Objection {idx + 1}: "{obj}"</label>
                <textarea
                  required
                  rows={2}
                  value={objectionResponses[idx] || ''}
                  onChange={(e) => setObjectionResponses({ ...objectionResponses, [idx]: e.target.value })}
                  placeholder="How do you handle this objection?"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
            ))}

            <button
              type="submit"
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md inline-flex items-center justify-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Mock Sales Pitch
            </button>
          </form>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Mock Sales Submissions</h3>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-2 font-medium">Scenario</th>
              {isStaff && <th className="px-4 py-2 font-medium">Trainee</th>}
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Trainer Score</th>
              <th className="px-4 py-2 font-medium">Feedback</th>
              {isStaff && <th className="px-4 py-2 font-medium text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {submissions.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No submissions yet.</td></tr>
            ) : (
              submissions.map((sub) => (
                <tr key={sub.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{sub.scenario?.title}</td>
                  {isStaff && <td className="px-4 py-2.5 text-slate-700">{sub.trainee?.fullName}</td>}
                  <td className="px-4 py-2.5"><Badge value={sub.status === 'REVIEWED' ? 'COMPLETED' : 'PENDING'} label={sub.status} /></td>
                  <td className="px-4 py-2.5">{sub.trainerScore !== null ? `${sub.trainerScore}%` : 'Pending'}</td>
                  <td className="px-4 py-2.5 text-slate-600 max-w-xs truncate">{sub.trainerFeedback || '—'}</td>
                  {isStaff && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          setReviewModal(sub);
                          setReviewForm({ trainerScore: sub.trainerScore ?? 85, trainerFeedback: sub.trainerFeedback || '' });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                      >
                        <MessageSquare className="h-3 w-3" />
                        Review
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleReview} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Review Mock Sales Pitch</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Trainer Score (%)</label>
                <input type="number" min={0} max={100} required value={reviewForm.trainerScore} onChange={(e) => setReviewForm({ ...reviewForm, trainerScore: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Feedback</label>
                <textarea rows={3} required value={reviewForm.trainerFeedback} onChange={(e) => setReviewForm({ ...reviewForm, trainerFeedback: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Save Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
