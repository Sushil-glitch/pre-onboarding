import { useEffect, useState, useRef } from 'react';
import { Play, Pause, CheckSquare, MessageSquare, Plus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function CallAuditsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [scenarios, setScenarios] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeScenario, setActiveScenario] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    callType: 'Inbound Support',
    departmentId: '',
    durationSeconds: 180,
    transcriptText: 'Agent (00:02): Thank you for calling Support, this call may be recorded. How can I help?',
    criterion: 'Agent stated greeting and recording disclosure',
    expectedPass: true,
    audioFile: null,
    audioUrl: '',
  });
  const audioRef = useRef(null);
  const [responses, setResponses] = useState({});
  const [notes, setNotes] = useState('');
  const [playing, setPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [progressSec, setProgressSec] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, subRes, dRes] = await Promise.all([
        api.get('/call-audits/scenarios'),
        api.get('/call-audits/submissions'),
        api.get('/departments'),
      ]);
      setScenarios(sRes.data);
      setSubmissions(subRes.data);
      setDepartments(dRes.data);
      if (sRes.data.length > 0 && !activeScenario) setActiveScenario(sRes.data[0]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateScenario = async (e) => {
    e.preventDefault();
    try {
      let resolvedAudioUrl = createForm.audioUrl?.trim() || null;
      if (createForm.audioFile) {
        const fd = new FormData();
        fd.append('file', createForm.audioFile);
        const upRes = await api.post('/uploads', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const baseOrigin = (
          import.meta.env.VITE_API_URL ||
          (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1')
        ).replace(/\/api\/v1\/?$/, '');
        resolvedAudioUrl = `${baseOrigin}${upRes.data.url}`;
      }

      const res = await api.post('/call-audits/scenarios', {
        title: createForm.title,
        description: createForm.description,
        callType: createForm.callType,
        audioUrl: resolvedAudioUrl,
        departmentId: createForm.departmentId || departments[0]?.id,
        durationSeconds: Number(createForm.durationSeconds),
        transcript: createForm.transcriptText.split('\n').filter(Boolean).map((line, i) => ({
          speaker: i % 2 === 0 ? 'Agent' : 'Customer',
          timestamp: `00:${String(i * 12 + 2).padStart(2, '0')}`,
          text: line,
        })),
        checklistItems: [
          {
            id: 'c1',
            criterion: createForm.criterion,
            category: 'Process Compliance',
            weight: 100,
            expectedPass: Boolean(createForm.expectedPass),
          },
        ],
      });
      toast('Call audit scenario created');
      setShowCreate(false);
      setActiveScenario(res.data);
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

  useEffect(() => {
    if (activeScenario?.audioUrl && audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      if (playing) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
      return;
    }
    if (!playing || !activeScenario) return;
    const id = setInterval(() => {
      setProgressSec((prev) => {
        if (prev + playbackRate >= activeScenario.durationSeconds) {
          setPlaying(false);
          return activeScenario.durationSeconds;
        }
        return prev + playbackRate;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, playbackRate, activeScenario]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/call-audits/scenarios/${activeScenario.id}/submit`, {
        checklistResponses: responses,
        notes,
      });
      setLastResult(res.data);
      setNotes('');
      toast(`Call audit submitted (${res.data.autoScore}%)`);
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
      await api.patch(`/call-audits/submissions/${reviewModal.id}/review`, {
        trainerScore: Number(reviewForm.trainerScore),
        trainerFeedback: reviewForm.trainerFeedback,
      });
      toast('Call audit review saved');
      setReviewModal(null);
      load();
    } catch (err) {
      toast(err.message || 'Review failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading call audit scenarios..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Legacy Call Audit Reviews</h2>
          <p className="text-xs text-slate-500">Review recorded call transcripts, evaluate QA compliance checklists, and inspect score breakdowns.</p>
        </div>
        {isStaff && (
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            New Call Audit
          </button>
        )}
      </div>

      {showCreate && isStaff && (
        <form onSubmit={handleCreateScenario} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Scenario Title" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input required placeholder="Call Type (e.g. Inbound Support)" value={createForm.callType} onChange={(e) => setCreateForm({ ...createForm, callType: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select required value={createForm.departmentId || departments[0]?.id || ''} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <input required placeholder="Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea required rows={3} placeholder="Call transcript lines (one line per turn)" value={createForm.transcriptText} onChange={(e) => setCreateForm({ ...createForm, transcriptText: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="QA Criterion" value={createForm.criterion} onChange={(e) => setCreateForm({ ...createForm, criterion: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select value={String(createForm.expectedPass)} onChange={(e) => setCreateForm({ ...createForm, expectedPass: e.target.value === 'true' })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="true">Expert Answer: Pass</option>
              <option value="false">Expert Answer: Fail</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setCreateForm({ ...createForm, audioFile: e.target.files?.[0] || null })}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
            <input
              placeholder="Or Audio URL (optional)"
              value={createForm.audioUrl}
              onChange={(e) => setCreateForm({ ...createForm, audioUrl: e.target.value })}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Scenario</button>
          </div>
        </form>
      )}

      {!activeScenario && (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
          No call audit scenarios created yet. {isStaff ? 'Click "New Call Audit" above to create one.' : 'Check back once your manager adds scenarios.'}
        </div>
      )}

      {activeScenario && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">{activeScenario.callType}</span>
                <select
                  value={activeScenario.id}
                  onChange={(e) => {
                    setActiveScenario(scenarios.find((s) => s.id === e.target.value));
                    setResponses({});
                    setNotes('');
                    setLastResult(null);
                    setProgressSec(0);
                    setPlaying(false);
                  }}
                  className="max-w-xs w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white truncate"
                >
                  {scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{activeScenario.title}</h2>
                <p className="text-xs text-slate-500 mt-1">{activeScenario.description}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
              {activeScenario.audioUrl && (
                <audio
                  ref={audioRef}
                  src={activeScenario.audioUrl}
                  onTimeUpdate={(e) => setProgressSec(Math.floor(e.currentTarget.currentTime))}
                  onEnded={() => setPlaying(false)}
                  className="hidden"
                />
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 hover:bg-slate-800"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={activeScenario.durationSeconds}
                  value={progressSec}
                  onChange={(e) => {
                    const nextSec = Number(e.target.value);
                    setProgressSec(nextSec);
                    if (audioRef.current) audioRef.current.currentTime = nextSec;
                  }}
                  className="flex-1 accent-teal-600"
                />
                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  className="text-[11px] border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  title="Playback speed"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>{playing ? 'Playing anonymized call audio...' : 'Paused'}</span>
                <span>
                  {Math.floor(progressSec / 60)}:{String(Math.floor(progressSec % 60)).padStart(2, '0')} /{' '}
                  {Math.floor(activeScenario.durationSeconds / 60)}:{String(activeScenario.durationSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(activeScenario.transcript || []).map((line, i) => (
                <div key={i} className="text-xs p-2 rounded bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5">
                    <span className="font-semibold text-slate-800">{line.speaker}</span>
                    <span>{line.timestamp}</span>
                  </div>
                  <p className="text-slate-700">{line.text}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <CheckSquare className="h-4 w-4 text-teal-600" />
              QA Audit Checklist
            </h3>

            {lastResult && (
              <div className="p-3 rounded-md bg-teal-50 border border-teal-200 text-xs text-slate-800 space-y-1.5">
                <p>Audit submitted! Auto-score: <strong>{lastResult.autoScore}%</strong></p>
                {Array.isArray(lastResult.scoreBreakdown) && (
                  <div className="flex flex-wrap gap-2">
                    {lastResult.scoreBreakdown.map((b) => (
                      <span key={b.category} className="px-2 py-0.5 rounded bg-white border border-teal-200 text-[11px]">
                        {b.category}: <strong>{b.score}%</strong>
                      </span>
                    ))}
                  </div>
                )}
                {Array.isArray(lastResult.improvementSuggestions) && lastResult.improvementSuggestions.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px] text-slate-700">
                    {lastResult.improvementSuggestions.map((s, idx) => <li key={idx}>{s}</li>)}
                  </ul>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {(activeScenario.checklistItems || []).map((item) => (
                <div key={item.id} className="p-2.5 rounded border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-800">{item.criterion}</p>
                    <p className="text-[11px] text-slate-500">{item.category || 'Compliance'} · {item.weight} pts</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setResponses({ ...responses, [item.id]: true })}
                      className={`px-2.5 py-1 text-xs rounded border ${
                        responses[item.id] === true ? 'bg-teal-600 text-white border-teal-600' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => setResponses({ ...responses, [item.id]: false })}
                      className={`px-2.5 py-1 text-xs rounded border ${
                        responses[item.id] === false ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Fail
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Observations & Compliance Remarks</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Highlight compliance gaps or coaching points..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>

            <button type="submit" className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md">
              Submit Call Audit
            </button>
          </form>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Audit Submissions</h3>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-2 font-medium">Scenario</th>
              {isStaff && <th className="px-4 py-2 font-medium">Trainee</th>}
              <th className="px-4 py-2 font-medium">Auto Score</th>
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
                  <td className="px-4 py-2.5"><Badge value={sub.autoScore >= 70 ? 'PASSED' : 'FAILED'} label={`${sub.autoScore}%`} /></td>
                  <td className="px-4 py-2.5">{sub.trainerScore !== null ? `${sub.trainerScore}%` : 'Pending'}</td>
                  <td className="px-4 py-2.5 text-slate-600 max-w-xs truncate">{sub.trainerFeedback || sub.notes || '—'}</td>
                  {isStaff && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          setReviewModal(sub);
                          setReviewForm({ trainerScore: sub.trainerScore ?? sub.autoScore, trainerFeedback: sub.trainerFeedback || '' });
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
            <h3 className="text-sm font-semibold text-slate-900">Review Call Audit</h3>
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
