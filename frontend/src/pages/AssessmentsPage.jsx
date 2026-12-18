import { useEffect, useState, useRef } from 'react';
import { Clock, Play, CheckCircle2, XCircle, Plus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function AssessmentsPage({ type = 'PRACTICE' }) {
  const { user } = useAuth();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [assessments, setAssessments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active timed runner state
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [gradedResult, setGradedResult] = useState(null);
  const timerRef = useRef(null);

  // Create form for staff
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    departmentId: '',
    durationMinutes: 15,
    passingScore: 70,
    maxAttempts: type === 'FINAL' ? 3 : 10,
    qPrompt: '',
    qOpt0: '',
    qOpt1: '',
    qOpt2: '',
    qOpt3: '',
    qCorrect: 0,
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, dRes] = await Promise.all([
        api.get(`/assessments?type=${type}`),
        api.get('/departments'),
      ]);
      setAssessments(aRes.data);
      setDepartments(dRes.data);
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
    return () => clearInterval(timerRef.current);
  }, [type]);

  useEffect(() => {
    if (!activeAttempt) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        clearInterval(timerRef.current);
        handleSubmitAttempt();
      }
    };
    updateTimer();
    timerRef.current = setInterval(updateTimer, 1000);
    return () => clearInterval(timerRef.current);
  }, [activeAttempt]);

  const handleStart = async (assessmentId) => {
    setError('');
    setGradedResult(null);
    try {
      const res = await api.post(`/assessments/${assessmentId}/start`, {});
      setActiveAttempt(res.data.attempt);
      setActiveAssessment(res.data.assessment);
      setAnswers(res.data.attempt.answers || {});
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmitAttempt = async () => {
    if (!activeAttempt) return;
    clearInterval(timerRef.current);
    try {
      const res = await api.post(`/assessments/attempts/${activeAttempt.id}/submit`, { answers });
      setGradedResult(res.data);
      setActiveAttempt(null);
      setActiveAssessment(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    await api.post('/assessments', {
      title: createForm.title,
      description: createForm.description,
      type,
      departmentId: createForm.departmentId || null,
      durationMinutes: Number(createForm.durationMinutes),
      passingScore: Number(createForm.passingScore),
      maxAttempts: Number(createForm.maxAttempts),
      questions: [
        {
          prompt: createForm.qPrompt,
          options: [createForm.qOpt0, createForm.qOpt1, createForm.qOpt2, createForm.qOpt3],
          correctOptionIndex: Number(createForm.qCorrect),
          points: 100,
        },
      ],
    });
    setShowCreate(false);
    load();
  };

  if (loading) return <Loader label={`Loading ${type.toLowerCase()} assessments...`} />;

  // Active Timed Assessment Runner
  if (activeAttempt && activeAssessment) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');

    return (
      <div className="space-y-4 max-w-3xl mx-auto">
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

        <div className="space-y-3">
          {activeAssessment.questions.map((q, idx) => (
            <div key={q.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <p className="text-sm font-medium text-slate-900">
                {idx + 1}. {q.prompt} <span className="text-xs text-slate-400">({q.points} pts)</span>
              </p>
              <div className="space-y-1.5">
                {q.options.map((opt, optIdx) => (
                  <label
                    key={optIdx}
                    className={`flex items-center gap-2.5 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                      answers[q.id] === optIdx
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      checked={answers[q.id] === optIdx}
                      onChange={() => setAnswers({ ...answers, [q.id]: optIdx })}
                      className="accent-indigo-600"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSubmitAttempt}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-md"
          >
            Submit Assessment
          </button>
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
              : 'Unlimited/multi-attempt practice drills. Answer keys remain hidden until submission.'}
          </p>
        </div>
        {isStaff && (
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            Create {type === 'FINAL' ? 'Final' : 'Practice'} Assessment
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
      )}

      {/* Post-submission Graded Result */}
      {gradedResult && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              {gradedResult.passed ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-600" />
              )}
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
            {gradedResult.assessment.questions.map((q, i) => {
              const userAns = gradedResult.answers?.[q.id];
              const isCorrect = userAns === q.correctOptionIndex;
              return (
                <div key={q.id} className={`p-3 rounded border text-xs ${isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'}`}>
                  <p className="font-medium text-slate-900">{i + 1}. {q.prompt}</p>
                  <p className="mt-1 text-slate-700">
                    Your answer: <strong>{userAns !== undefined ? q.options[userAns] : 'Unanswered'}</strong> · Correct:{' '}
                    <strong>{q.options[q.correctOptionIndex]}</strong>
                  </p>
                  {q.explanation && <p className="mt-1 text-slate-500">{q.explanation}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showCreate && isStaff && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Assessment Title" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select value={createForm.departmentId} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <div className="flex gap-2">
              <input type="number" min={1} required title="Minutes" value={createForm.durationMinutes} onChange={(e) => setCreateForm({ ...createForm, durationMinutes: e.target.value })} className="w-1/2 px-2 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Mins" />
              <input type="number" min={1} max={100} required title="Passing %" value={createForm.passingScore} onChange={(e) => setCreateForm({ ...createForm, passingScore: e.target.value })} className="w-1/2 px-2 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Pass %" />
            </div>
          </div>
          <input required placeholder="Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Initial Question</p>
            <input required placeholder="Question prompt" value={createForm.qPrompt} onChange={(e) => setCreateForm({ ...createForm, qPrompt: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Option A" value={createForm.qOpt0} onChange={(e) => setCreateForm({ ...createForm, qOpt0: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              <input required placeholder="Option B" value={createForm.qOpt1} onChange={(e) => setCreateForm({ ...createForm, qOpt1: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              <input required placeholder="Option C" value={createForm.qOpt2} onChange={(e) => setCreateForm({ ...createForm, qOpt2: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              <input required placeholder="Option D" value={createForm.qOpt3} onChange={(e) => setCreateForm({ ...createForm, qOpt3: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            </div>
            <select value={createForm.qCorrect} onChange={(e) => setCreateForm({ ...createForm, qCorrect: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value={0}>Correct: Option A</option>
              <option value={1}>Correct: Option B</option>
              <option value={2}>Correct: Option C</option>
              <option value={3}>Correct: Option D</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Save Assessment</button>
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
                <button
                  onClick={() => handleStart(a.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md"
                >
                  <Play className="h-3 w-3" />
                  Start {type === 'FINAL' ? 'Exam' : 'Practice'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
