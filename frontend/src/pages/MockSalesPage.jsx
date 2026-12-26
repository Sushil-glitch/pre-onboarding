import { useEffect, useState } from 'react';
import { Send, MessageSquare, Plus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function MockSalesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [scenarios, setScenarios] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    customerPersona: '',
    objection: 'Your pricing is higher than our current tool.',
    idealPitch: '',
    departmentId: '',
  });
  const [pitchResponse, setPitchResponse] = useState('');
  const [objectionResponses, setObjectionResponses] = useState({});
  const [branchChoices, setBranchChoices] = useState({});
  const [submittedResult, setSubmittedResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, subRes, dRes] = await Promise.all([
        api.get('/mock-sales/scenarios'),
        api.get('/mock-sales/submissions'),
        api.get('/departments'),
      ]);
      setScenarios(sRes.data);
      setSubmissions(subRes.data);
      setDepartments(dRes.data);
      if (sRes.data.length > 0 && !active) setActive(sRes.data[0]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateScenario = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/mock-sales/scenarios', {
        title: createForm.title,
        description: createForm.description,
        customerPersona: createForm.customerPersona,
        objections: [createForm.objection],
        evaluationCriteria: [{ id: 'e1', criterion: 'Discovery & Objection Handling', maxPoints: 100 }],
        idealPitch: createForm.idealPitch,
        departmentId: createForm.departmentId || departments[0]?.id,
      });
      toast('Mock sales scenario created');
      setShowCreate(false);
      setActive(res.data);
      load();
    } catch (err) {
      toast(err.message || 'Failed to create scenario', 'error');
    }
  };

  useEffect(() => {
    load();
    const onSync = () => load();
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const branchPath = Object.entries(branchChoices).map(([nodeId, optionIndex]) => ({ nodeId, optionIndex }));
      const res = await api.post(`/mock-sales/scenarios/${active.id}/submit`, {
        pitchResponse,
        objectionResponses,
        branchPath,
      });
      setSubmittedResult(res.data);
      setPitchResponse('');
      setObjectionResponses({});
      setBranchChoices({});
      toast('Mock sales pitch submitted');
      load();
    } catch (err) {
      toast(err.message || 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/mock-sales/submissions/${reviewModal.id}/review`, {
        trainerScore: Number(reviewForm.trainerScore),
        trainerFeedback: reviewForm.trainerFeedback,
      });
      toast('Mock sales review saved');
      setReviewModal(null);
      load();
    } catch (err) {
      toast(err.message || 'Review failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading mock sales scenarios..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">SalesPoint Mock Scenarios</h1>
          <p className="text-xs text-slate-500">Practice branching customer conversations, consultative pitches, and objection handling.</p>
        </div>
        {isStaff && (
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            New Sales Scenario
          </button>
        )}
      </div>

      {showCreate && isStaff && (
        <form onSubmit={handleCreateScenario} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Scenario Title" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select required value={createForm.departmentId || departments[0]?.id || ''} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <input required placeholder="Short Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Customer Persona (e.g. Retail store owner...)" value={createForm.customerPersona} onChange={(e) => setCreateForm({ ...createForm, customerPersona: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Primary Customer Objection" value={createForm.objection} onChange={(e) => setCreateForm({ ...createForm, objection: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea required rows={2} placeholder="Reference Ideal Pitch (hidden from trainees until submission)" value={createForm.idealPitch} onChange={(e) => setCreateForm({ ...createForm, idealPitch: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Scenario</button>
          </div>
        </form>
      )}

      {!active && (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
          No mock sales scenarios created yet. {isStaff ? 'Click "New Sales Scenario" above to create one.' : 'Check back once your manager adds scenarios.'}
        </div>
      )}

      {active && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">Scenario</span>
                <select
                  value={active.id}
                  onChange={(e) => {
                    setActive(scenarios.find((s) => s.id === e.target.value));
                    setSubmittedResult(null);
                    setBranchChoices({});
                    setPitchResponse('');
                    setObjectionResponses({});
                  }}
                  className="max-w-xs w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white truncate"
                >
                  {scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{active.title}</h2>
                <p className="text-xs text-slate-500 mt-1">{active.description}</p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-700 uppercase">Customer Persona</p>
              <p className="text-xs text-slate-700 mt-1">{active.customerPersona}</p>
            </div>

            {Array.isArray(active.branchingNodes) && active.branchingNodes.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">Branching Customer Conversation</p>
                {active.branchingNodes.map((node) => (
                  <div key={node.id} className="p-3 rounded border border-slate-200 space-y-2">
                    <p className="text-xs font-medium text-slate-900">{node.prompt}</p>
                    <div className="space-y-1">
                      {(node.options || []).map((opt, idx) => (
                        <label
                          key={idx}
                          className={`flex items-center gap-2 p-2 rounded border text-xs cursor-pointer ${
                            branchChoices[node.id] === idx ? 'bg-teal-50 border-teal-300 text-teal-900' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`branch-${node.id}`}
                            checked={branchChoices[node.id] === idx}
                            onChange={() => setBranchChoices({ ...branchChoices, [node.id]: idx })}
                            className="accent-teal-600"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {submittedResult && (
              <div className="p-3 rounded-md bg-teal-50 border border-teal-200 space-y-1">
                {submittedResult.autoScore !== null && (
                  <p className="text-xs font-semibold text-teal-900">Branching Decision Score: {submittedResult.autoScore}%</p>
                )}
                <p className="text-[11px] font-semibold text-slate-700 uppercase">Reference Ideal Pitch (Unlocked)</p>
                <p className="text-xs text-slate-800">{submittedResult.scenario?.idealPitch}</p>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Descriptive Pitch & Objection Responses</h3>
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
              disabled={submitting}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium rounded-md inline-flex items-center justify-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting...' : 'Submit Mock Sales Pitch'}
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
              <th className="px-4 py-2 font-medium">Branch Score</th>
              <th className="px-4 py-2 font-medium">Trainer Score</th>
              <th className="px-4 py-2 font-medium">Status</th>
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
                  <td className="px-4 py-2.5">{sub.autoScore !== null ? `${sub.autoScore}%` : '—'}</td>
                  <td className="px-4 py-2.5">{sub.trainerScore !== null ? `${sub.trainerScore}%` : 'Pending'}</td>
                  <td className="px-4 py-2.5"><Badge value={sub.status === 'REVIEWED' ? 'COMPLETED' : 'ASSIGNED'} label={sub.status} /></td>
                  {isStaff && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          setReviewModal(sub);
                          setReviewForm({ trainerScore: sub.trainerScore ?? sub.autoScore ?? 85, trainerFeedback: sub.trainerFeedback || '' });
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
              <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
