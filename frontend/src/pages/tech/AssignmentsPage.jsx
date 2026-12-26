import { useEffect, useState } from 'react';
import { Plus, Send, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

export function AssignmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', requirements: '', maxMarks: 100 });
  const [submitModal, setSubmitModal] = useState(null);
  const [subForm, setSubForm] = useState({ githubUrl: '', prUrl: '', liveUrl: '', figmaUrl: '', comments: '' });
  const [reviewModal, setReviewModal] = useState(null);
  const [revForm, setRevForm] = useState({ status: 'APPROVED', marks: 90, feedback: '' });

  const load = () => {
    setLoading(true);
    api
      .get('/tech/assignments')
      .then((res) => setAssignments(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const onSync = () => load();
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tech/assignments', { ...form, maxMarks: Number(form.maxMarks), departmentCode: 'TECHNOLOGY' });
      toast('Assignment created');
      setShowCreate(false);
      setForm({ title: '', description: '', requirements: '', maxMarks: 100 });
      load();
    } catch (err) {
      toast(err.message || 'Create failed', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/tech/assignments/${submitModal.id}/submit`, subForm);
      toast('Assignment submitted');
      setSubmitModal(null);
      setSubForm({ githubUrl: '', prUrl: '', liveUrl: '', figmaUrl: '', comments: '' });
      load();
    } catch (err) {
      toast(err.message || 'Submission failed', 'error');
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/tech/assignments/submissions/${reviewModal.id}/review`, {
        status: revForm.status,
        marks: revForm.marks !== '' ? Number(revForm.marks) : null,
        feedback: revForm.feedback,
      });
      toast('Submission reviewed');
      setReviewModal(null);
      load();
    } catch (err) {
      toast(err.message || 'Review failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading practical assignments..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Practical Assignments</h1>
          <p className="text-xs text-slate-500">Hands-on development, QA, design, data, and deployment tasks.</p>
        </div>
        {isStaff && (
          <button onClick={() => setShowCreate((s) => !s)} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md">
            <Plus className="h-3.5 w-3.5" /> New Assignment
          </button>
        )}
      </div>

      {showCreate && isStaff && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Assignment Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input type="number" min={1} required value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" placeholder="Max Marks" />
          </div>
          <input required placeholder="Short Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea required rows={3} placeholder="Requirements & deliverables..." value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Assignment</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {assignments.map((a) => {
          const mySub = user.role === 'TRAINEE' ? a.submissions?.[0] : null;
          return (
            <div key={a.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{a.description}</p>
                  <p className="text-xs text-slate-500 mt-1">{a.requirements}</p>
                </div>
                <div className="flex items-center gap-2">
                  {a.specialization && <Badge value={a.specialization} />}
                  <span className="text-xs text-slate-500">{a.maxMarks} pts</span>
                  {!isStaff && (
                    <button
                      onClick={() => {
                        setSubmitModal(a);
                        setSubForm({
                          githubUrl: mySub?.githubUrl || '',
                          prUrl: mySub?.prUrl || '',
                          liveUrl: mySub?.liveUrl || '',
                          figmaUrl: mySub?.figmaUrl || '',
                          comments: mySub?.comments || '',
                        });
                      }}
                      disabled={mySub?.status === 'APPROVED'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800 disabled:opacity-50"
                    >
                      {mySub?.status === 'APPROVED' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                      {mySub ? (mySub.status === 'APPROVED' ? 'Approved' : 'Resubmit') : 'Submit Work'}
                    </button>
                  )}
                </div>
              </div>

              {mySub && (
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge value={mySub.status} />
                    <span>v{mySub.version}</span>
                    {mySub.marks !== null && <span className="font-semibold">Marks: {mySub.marks}/{a.maxMarks}</span>}
                  </div>
                  {mySub.feedback && <span className="text-slate-600">Feedback: {mySub.feedback}</span>}
                </div>
              )}

              {isStaff && (a.submissions || []).length > 0 && (
                <div className="border-t border-slate-100 pt-2 space-y-1.5">
                  {a.submissions.map((s) => (
                    <div key={s.id} className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">{s.user?.fullName}</span> ({s.user?.employeeCode}) · <Badge value={s.status} />
                        {s.githubUrl && <a href={s.githubUrl} target="_blank" rel="noreferrer" className="ml-2 text-teal-700 hover:underline">GitHub</a>}
                        {s.prUrl && <a href={s.prUrl} target="_blank" rel="noreferrer" className="ml-2 text-teal-700 hover:underline">PR</a>}
                        {s.liveUrl && <a href={s.liveUrl} target="_blank" rel="noreferrer" className="ml-2 text-teal-700 hover:underline">Live</a>}
                      </div>
                      <button
                        onClick={() => {
                          setReviewModal(s);
                          setRevForm({ status: 'APPROVED', marks: s.marks ?? 85, feedback: s.feedback || '' });
                        }}
                        className="px-2.5 py-1 bg-teal-600 text-white rounded hover:bg-teal-700"
                      >
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {submitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Submit — {submitModal.title}</h3>
            <input type="url" placeholder="GitHub Repo URL" value={subForm.githubUrl} onChange={(e) => setSubForm({ ...subForm, githubUrl: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input type="url" placeholder="Pull Request URL" value={subForm.prUrl} onChange={(e) => setSubForm({ ...subForm, prUrl: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input type="url" placeholder="Live Deployment URL" value={subForm.liveUrl} onChange={(e) => setSubForm({ ...subForm, liveUrl: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input type="url" placeholder="Figma URL (optional)" value={subForm.figmaUrl} onChange={(e) => setSubForm({ ...subForm, figmaUrl: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <textarea rows={3} placeholder="Notes / comments..." value={subForm.comments} onChange={(e) => setSubForm({ ...subForm, comments: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSubmitModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800">Submit</button>
            </div>
          </form>
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleReview} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Review Submission — {reviewModal.user?.fullName}</h3>
            <select value={revForm.status} onChange={(e) => setRevForm({ ...revForm, status: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="APPROVED">Approved</option>
              <option value="CHANGES_REQUESTED">Changes Requested</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <input type="number" min={0} max={500} placeholder="Marks" value={revForm.marks} onChange={(e) => setRevForm({ ...revForm, marks: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <textarea required rows={3} placeholder="Reviewer feedback..." value={revForm.feedback} onChange={(e) => setRevForm({ ...revForm, feedback: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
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
