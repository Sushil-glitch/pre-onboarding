import { useEffect, useState, useRef } from 'react';
import { Clock, Play, CheckCircle2, XCircle, Plus, Flag, UserPlus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function AssessmentsPage({ type = 'PRACTICE' }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [assessments, setAssessments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [trainees, setTrainees] = useState([]);
  const [assignModal, setAssignModal] = useState(null);
  const [assignTraineeId, setAssignTraineeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeAttempt, setActiveAttempt] = useState(null);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [gradedResult, setGradedResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef(null);
  const answersRef = useRef(answers);
  const flaggedRef = useRef(flagged);
  answersRef.current = answers;
  flaggedRef.current = flagged;

  const emptyQuestion = () => ({
    questionType: 'MCQ',
    category: 'General',
    prompt: '',
    options: ['', '', '', ''],
    correctOptionIndex: 0,
    correctIndices: [0],
    points: 25,
    explanation: '',
  });

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    departmentId: '',
    durationMinutes: 15,
    passingScore: 70,
    maxAttempts: type === 'FINAL' ? 3 : 10,
    randomizeOrder: false,
    questions: [emptyQuestion()],
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const reqs = [api.get(`/assessments?type=${type}`), api.get('/departments')];
      if (isStaff) reqs.push(api.get('/users?role=TRAINEE'));
      const [aRes, dRes, uRes] = await Promise.all(reqs);
      setAssessments(aRes.data);
      setDepartments(dRes.data);
      if (uRes) setTrainees(uRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setActiveAttempt(null);
    setGradedResult(null);
    load();
    const onSync = () => {
      if (!activeAttempt) load();
    };
    window.addEventListener('app:sync', onSync);
    return () => {
      clearInterval(timerRef.current);
      window.removeEventListener('app:sync', onSync);
    };
  }, [type]);

  useEffect(() => {
    if (!activeAttempt) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        clearInterval(timerRef.current);
        handleSubmitAttempt(true);
      }
    };
    updateTimer();
    timerRef.current = setInterval(updateTimer, 1000);
    return () => clearInterval(timerRef.current);
  }, [activeAttempt]);

  const autosaveProgress = async (nextAnswers, nextFlagged) => {
    if (!activeAttempt) return;
    try {
      await api.patch(`/assessments/attempts/${activeAttempt.id}/autosave`, {
        answers: nextAnswers,
        flaggedQuestions: nextFlagged,
      });
    } catch {
      // silent autosave
    }
  };

  const handleStart = async (assessmentId) => {
    setError('');
    setGradedResult(null);
    try {
      const res = await api.post(`/assessments/${assessmentId}/start`, {});
      setActiveAttempt(res.data.attempt);
      setActiveAssessment(res.data.assessment);
      setAnswers(res.data.attempt.answers || {});
      setFlagged(res.data.attempt.flaggedQuestions || []);
      setCurrentIdx(0);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmitAttempt = async (useRefs = false) => {
    if (!activeAttempt || submitting) return;
    setSubmitting(true);
    clearInterval(timerRef.current);
    try {
      const res = await api.post(`/assessments/attempts/${activeAttempt.id}/submit`, {
        answers: useRefs ? answersRef.current : answers,
        flaggedQuestions: useRefs ? flaggedRef.current : flagged,
      });
      setGradedResult(res.data);
      setActiveAttempt(null);
      setActiveAssessment(null);
      toast('Assessment submitted & graded');
      load();
    } catch (err) {
      setError(err.message);
      toast(err.message || 'Failed to submit assessment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const formattedQuestions = createForm.questions.map((q, idx) => {
        if (q.questionType === 'DESCRIPTIVE') {
          return {
            questionType: 'DESCRIPTIVE',
            category: q.category || 'General',
            prompt: q.prompt,
            options: [],
            points: Number(q.points) || 25,
            explanation: q.explanation || null,
            orderIndex: idx + 1,
          };
        }
        if (q.questionType === 'TRUE_FALSE') {
          return {
            questionType: 'TRUE_FALSE',
            category: q.category || 'General',
            prompt: q.prompt,
            options: ['True', 'False'],
            correctOptionIndex: Number(q.correctOptionIndex) || 0,
            points: Number(q.points) || 25,
            explanation: q.explanation || null,
            orderIndex: idx + 1,
          };
        }
        if (q.questionType === 'MULTI_SELECT') {
          return {
            questionType: 'MULTI_SELECT',
            category: q.category || 'General',
            prompt: q.prompt,
            options: q.options.filter(Boolean),
            correctIndices: q.correctIndices?.length ? q.correctIndices : [0],
            points: Number(q.points) || 25,
            explanation: q.explanation || null,
            orderIndex: idx + 1,
          };
        }
        return {
          questionType: 'MCQ',
          category: q.category || 'General',
          prompt: q.prompt,
          options: q.options.filter(Boolean),
          correctOptionIndex: Number(q.correctOptionIndex) || 0,
          points: Number(q.points) || 25,
          explanation: q.explanation || null,
          orderIndex: idx + 1,
        };
      });

      await api.post('/assessments', {
        title: createForm.title,
        description: createForm.description,
        type,
        departmentId: createForm.departmentId || null,
        durationMinutes: Number(createForm.durationMinutes),
        passingScore: Number(createForm.passingScore),
        maxAttempts: Number(createForm.maxAttempts),
        randomizeOrder: Boolean(createForm.randomizeOrder),
        questions: formattedQuestions,
      });
      toast('Assessment created');
      setShowCreate(false);
      setCreateForm({
        title: '',
        description: '',
        departmentId: '',
        durationMinutes: 15,
        passingScore: 70,
        maxAttempts: type === 'FINAL' ? 3 : 10,
        randomizeOrder: false,
        questions: [emptyQuestion()],
      });
      load();
    } catch (err) {
      toast(err.message || 'Failed to create assessment', 'error');
    }
  };

  const handleDeleteAssessment = async (a) => {
    if (!window.confirm(`Delete assessment "${a.title}"?`)) return;
    try {
      await api.delete(`/assessments/${a.id}`);
      toast('Assessment deleted');
      load();
    } catch (err) {
      toast(err.message || 'Delete failed', 'error');
    }
  };

  if (loading) return <Loader label={`Loading ${type.toLowerCase()} assessments...`} />;

  if (activeAttempt && activeAssessment) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');
    const questions = activeAssessment.questions || [];
    const q = questions[currentIdx];

    const toggleFlag = (qId) => {
      const next = flagged.includes(qId) ? flagged.filter((id) => id !== qId) : [...flagged, qId];
      setFlagged(next);
      autosaveProgress(answers, next);
    };

    const setAnswer = (qId, val) => {
      const next = { ...answers, [qId]: val };
      setAnswers(next);
      autosaveProgress(next, flagged);
    };

    const toggleMulti = (qId, optIdx) => {
      const cur = Array.isArray(answers[qId]) ? answers[qId] : [];
      const nextVal = cur.includes(optIdx) ? cur.filter((x) => x !== optIdx) : [...cur, optIdx];
      setAnswer(qId, nextVal);
    };

    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between sticky top-16 z-20">
          <div>
            <Badge value={activeAssessment.type} />
            <h1 className="text-base font-semibold text-slate-900 mt-1">{activeAssessment.title}</h1>
          </div>
          <div className={`px-3 py-1.5 rounded-md border text-sm font-mono font-semibold flex items-center gap-1.5 ${
            secondsLeft < 60 ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}>
            <Clock className="h-4 w-4" />
            {mins}:{secs}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Question Navigator */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 h-fit">
            <p className="text-xs font-semibold text-slate-700">Questions</p>
            <div className="grid grid-cols-5 md:grid-cols-3 gap-1.5">
              {questions.map((item, i) => {
                const answered = answers[item.id] !== undefined && (!Array.isArray(answers[item.id]) || answers[item.id].length > 0);
                const isFlagged = flagged.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(i)}
                    className={`py-1.5 text-xs font-medium rounded border relative ${
                      currentIdx === i
                        ? 'bg-slate-900 text-white border-slate-900'
                        : answered
                        ? 'bg-teal-50 border-teal-300 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {i + 1}
                    {isFlagged && <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 pt-1">Autosaved automatically</p>
          </div>

          {/* Active Question */}
          {q && (
            <div className="md:col-span-3 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] text-slate-500 uppercase">{q.questionType} · {q.points} pts</span>
                  <p className="text-sm font-medium text-slate-900 mt-1">{currentIdx + 1}. {q.prompt}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFlag(q.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded border ${
                    flagged.includes(q.id) ? 'bg-amber-50 border-amber-300 text-amber-800' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <Flag className="h-3 w-3" />
                  {flagged.includes(q.id) ? 'Flagged' : 'Flag'}
                </button>
              </div>

              {q.questionType === 'DESCRIPTIVE' ? (
                <textarea
                  rows={4}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="Enter your detailed response..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              ) : (
                <div className="space-y-1.5">
                  {(q.options || []).map((opt, optIdx) => {
                    const isMulti = q.questionType === 'MULTI_SELECT';
                    const checked = isMulti
                      ? Array.isArray(answers[q.id]) && answers[q.id].includes(optIdx)
                      : answers[q.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex items-center gap-2.5 p-2.5 rounded-md border text-xs cursor-pointer ${
                          checked ? 'bg-teal-50 border-teal-300 text-teal-900' : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type={isMulti ? 'checkbox' : 'radio'}
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() => (isMulti ? toggleMulti(q.id, optIdx) : setAnswer(q.id, optIdx))}
                          className="accent-teal-600"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => i - 1)}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentIdx >= questions.length - 1}
                    onClick={() => setCurrentIdx((i) => i + 1)}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmitAttempt(false)}
                  className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium rounded-md"
                >
                  {submitting ? 'Submitting...' : 'Submit Assessment'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            {type === 'FINAL' ? 'Final Certification Assessments' : 'Practice Assessments'}
          </h1>
          <p className="text-xs text-slate-500">
            {type === 'FINAL'
              ? 'Timed certification exams required for final onboarding approval.'
              : 'Practice drills with autosave and instant feedback after submission.'}
          </p>
        </div>
        {isStaff && (
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            Create {type === 'FINAL' ? 'Final' : 'Practice'} Assessment
          </button>
        )}
      </div>

      {error && <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}

      {gradedResult && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              {gradedResult.passed ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <XCircle className="h-5 w-5 text-rose-600" />}
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {gradedResult.assessment.title} — {gradedResult.passed ? 'Passed' : 'Below Passing Threshold'}
                </h2>
                <p className="text-xs text-slate-500">
                  Score: <strong>{gradedResult.score}%</strong> ({gradedResult.earnedPoints}/{gradedResult.totalPoints} pts)
                </p>
              </div>
            </div>
            <button onClick={() => setGradedResult(null)} className="text-xs text-slate-500 hover:text-slate-900">Dismiss</button>
          </div>
          <div className="space-y-2">
            {(gradedResult.assessment.questions || []).map((q, i) => {
              const userAns = gradedResult.answers?.[q.id];
              return (
                <div key={q.id} className="p-3 rounded border border-slate-200 bg-slate-50/50 text-xs">
                  <p className="font-medium text-slate-900">{i + 1}. {q.prompt}</p>
                  <p className="mt-1 text-slate-700">
                    Your answer: <strong>{Array.isArray(userAns) ? userAns.map((idx) => q.options[idx]).join(', ') : userAns !== undefined ? q.options[userAns] || userAns : 'Unanswered'}</strong>
                  </p>
                  {q.explanation && <p className="mt-1 text-slate-500">{q.explanation}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showCreate && isStaff && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Assessment Title" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select value={createForm.departmentId} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <div className="flex gap-2">
              <input type="number" min={1} required value={createForm.durationMinutes} onChange={(e) => setCreateForm({ ...createForm, durationMinutes: e.target.value })} className="w-1/3 px-2 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Mins" title="Duration (mins)" />
              <input type="number" min={1} max={100} required value={createForm.passingScore} onChange={(e) => setCreateForm({ ...createForm, passingScore: e.target.value })} className="w-1/3 px-2 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Pass %" title="Passing Score %" />
              <input type="number" min={1} max={50} required value={createForm.maxAttempts} onChange={(e) => setCreateForm({ ...createForm, maxAttempts: e.target.value })} className="w-1/3 px-2 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Attempts" title="Max Attempts" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input required placeholder="Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="flex-1 min-w-[240px] px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input type="checkbox" checked={createForm.randomizeOrder} onChange={(e) => setCreateForm({ ...createForm, randomizeOrder: e.target.checked })} className="accent-teal-600" />
              Randomize Questions
            </label>
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800">Questions ({createForm.questions.length})</h3>
              <button
                type="button"
                onClick={() => setCreateForm({ ...createForm, questions: [...createForm.questions, emptyQuestion()] })}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
              >
                <Plus className="h-3 w-3" />
                Add Question
              </button>
            </div>

            {createForm.questions.map((q, qIdx) => {
              const updateQ = (patch) => {
                const next = [...createForm.questions];
                next[qIdx] = { ...next[qIdx], ...patch };
                setCreateForm({ ...createForm, questions: next });
              };
              return (
                <div key={qIdx} className="p-3 rounded-md border border-slate-200 bg-slate-50/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">Question {qIdx + 1}</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.questionType}
                        onChange={(e) => updateQ({ questionType: e.target.value })}
                        className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                      >
                        <option value="MCQ">MCQ (Single)</option>
                        <option value="MULTI_SELECT">Multi-Select</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="DESCRIPTIVE">Descriptive (Manual Eval)</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={q.points}
                        onChange={(e) => updateQ({ points: e.target.value })}
                        className="w-16 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                        title="Points"
                      />
                      {createForm.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setCreateForm({ ...createForm, questions: createForm.questions.filter((_, i) => i !== qIdx) })}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          title="Remove question"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    required
                    placeholder="Question prompt..."
                    value={q.prompt}
                    onChange={(e) => updateQ({ prompt: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                  {['MCQ', 'MULTI_SELECT'].includes(q.questionType) && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => (
                          <input
                            key={optIdx}
                            required
                            placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...q.options];
                              nextOpts[optIdx] = e.target.value;
                              updateQ({ options: nextOpts });
                            }}
                            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                          />
                        ))}
                      </div>
                      {q.questionType === 'MCQ' ? (
                        <select
                          value={q.correctOptionIndex}
                          onChange={(e) => updateQ({ correctOptionIndex: Number(e.target.value) })}
                          className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          {q.options.map((_, i) => (
                            <option key={i} value={i}>Correct: Option {String.fromCharCode(65 + i)}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
                          <span>Correct Options:</span>
                          {q.options.map((_, i) => (
                            <label key={i} className="inline-flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={(q.correctIndices || []).includes(i)}
                                onChange={(e) => {
                                  const cur = q.correctIndices || [];
                                  const next = e.target.checked ? [...cur, i] : cur.filter((x) => x !== i);
                                  updateQ({ correctIndices: next });
                                }}
                                className="accent-teal-600"
                              />
                              {String.fromCharCode(65 + i)}
                            </label>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  {q.questionType === 'TRUE_FALSE' && (
                    <select
                      value={q.correctOptionIndex}
                      onChange={(e) => updateQ({ correctOptionIndex: Number(e.target.value) })}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value={0}>Correct: True</option>
                      <option value={1}>Correct: False</option>
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Assessment</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {assessments.map((a) => {
          const lastAttempt = a.attempts?.[0];
          return (
            <div key={a.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge value={a.type} />
                  <span className="text-[11px] text-slate-500">{a.department?.name || 'All Departments'}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mt-2">{a.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{a.description}</p>
                <div className="flex flex-wrap gap-3 mt-3 text-[11px] text-slate-600">
                  <span>{a._count?.questions ?? 0} Questions</span>
                  <span>·</span>
                  <span>{a.durationMinutes} mins</span>
                  <span>·</span>
                  <span>Pass: {a.passingScore}%</span>
                  <span>·</span>
                  <span>Attempts: {a.attempts?.length ?? 0}/{a.maxAttempts}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="text-xs">
                  {lastAttempt ? (
                    <span className="text-slate-600">
                      Last: <strong>{lastAttempt.score ?? 'In Progress'}%</strong>{' '}
                      {lastAttempt.passed !== null && <Badge value={lastAttempt.passed ? 'PASSED' : 'FAILED'} />}
                    </span>
                  ) : (
                    <span className="text-slate-400">Not attempted</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {['SUPER_ADMIN', 'HR'].includes(user.role) && (
                    <button
                      onClick={() => handleDeleteAssessment(a)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-medium rounded-md"
                      title="Delete Assessment"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                  {isStaff && (
                    <button
                      onClick={() => {
                        setAssignModal(a);
                        setAssignTraineeId(trainees[0]?.id || '');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md"
                    >
                      <UserPlus className="h-3 w-3" />
                      Assign
                    </button>
                  )}
                  <button
                    onClick={() => handleStart(a.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
                  >
                    <Play className="h-3 w-3" />
                    Start {type === 'FINAL' ? 'Exam' : 'Practice'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {assignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/assessments/${assignModal.id}/assign`, { traineeId: assignTraineeId });
              toast('Assessment assigned to trainee');
              setAssignModal(null);
            }}
            className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">Assign Assessment — {assignModal.title}</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Trainee</label>
              <select required value={assignTraineeId} onChange={(e) => setAssignTraineeId(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                <option value="">Select Trainee</option>
                {trainees.map((t) => <option key={t.id} value={t.id}>{t.fullName} ({t.employeeCode})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Assign</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
