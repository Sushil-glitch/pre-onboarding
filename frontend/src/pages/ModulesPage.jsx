import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Plus, BookOpen, UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';

export function ModulesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [modules, setModules] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [trainees, setTrainees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', content: '', durationMinutes: 30, departmentId: '' });
  const [assignModal, setAssignModal] = useState(null);
  const [assignForm, setAssignForm] = useState({ traineeId: '', dueDate: '', isMandatory: true });

  const load = async () => {
    setLoading(true);
    try {
      const reqs = [api.get('/modules'), api.get('/departments')];
      if (canEdit) reqs.push(api.get('/users?role=TRAINEE'));
      const [mRes, dRes, uRes] = await Promise.all(reqs);
      setModules(mRes.data);
      setDepartments(dRes.data);
      if (uRes) setTrainees(uRes.data);
      if (mRes.data.length > 0 && !selected) setSelected(mRes.data[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleComplete = async (mod) => {
    await api.post(`/modules/${mod.id}/progress`, { progressPercent: 100, completed: true });
    const res = await api.get('/modules');
    setModules(res.data);
    setSelected(res.data.find((m) => m.id === mod.id));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    await api.post('/modules', {
      ...form,
      durationMinutes: Number(form.durationMinutes),
      departmentId: form.departmentId || null,
    });
    toast('Training module created');
    setShowCreate(false);
    setForm({ title: '', description: '', content: '', durationMinutes: 30, departmentId: '' });
    load();
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    await api.post(`/modules/${assignModal.id}/assign`, {
      traineeId: assignForm.traineeId,
      dueDate: assignForm.dueDate || null,
      isMandatory: assignForm.isMandatory,
    });
    toast('Training module assigned to trainee');
    setAssignModal(null);
    setAssignForm({ traineeId: '', dueDate: '', isMandatory: true });
  };

  if (loading) return <Loader label="Loading training modules..." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Training Modules</h1>
          <p className="text-xs text-slate-500">Department-specific and compliance pre-onboarding coursework.</p>
        </div>
        {canEdit && (
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            New Module
          </button>
        )}
      </div>

      {showCreate && canEdit && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Module Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="">All Departments (Shared)</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input type="number" min={5} required placeholder="Duration (mins)" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          </div>
          <input required placeholder="Short Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea required rows={4} placeholder="Module Content..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Create Module</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-2">
          {modules.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelected(m)}
              className={`w-full text-left p-3 rounded-lg border transition-colors ${
                selected?.id === m.id ? 'bg-indigo-50/70 border-indigo-300' : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">{m.title}</p>
                {m.userProgress?.completed && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {m.durationMinutes}m</span>
                <span>·</span>
                <span>{m.department?.name || 'Shared'}</span>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[11px] font-medium text-indigo-600 uppercase tracking-wide">
                    {selected.department?.name || 'Core Compliance'}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">{selected.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">{selected.description}</p>
                </div>
                {canEdit && (
                  <button
                    onClick={() => {
                      setAssignModal(selected);
                      setAssignForm({ traineeId: trainees[0]?.id || '', dueDate: '', isMandatory: true });
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign to Trainee
                  </button>
                )}
                {user.role === 'TRAINEE' && (
                  <button
                    onClick={() => handleComplete(selected)}
                    disabled={selected.userProgress?.completed}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                      selected.userProgress?.completed
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {selected.userProgress?.completed ? 'Completed' : 'Mark as Complete'}
                  </button>
                )}
              </div>
              <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {selected.content}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
              <BookOpen className="h-6 w-6 text-slate-400" />
              Select a module to view its content.
            </div>
          )}
        </div>
      </div>
      {assignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleAssign} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Assign Module — {assignModal.title}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Select Trainee</label>
                <select required value={assignForm.traineeId} onChange={(e) => setAssignForm({ ...assignForm, traineeId: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                  <option value="">Select Trainee</option>
                  {trainees.map((t) => <option key={t.id} value={t.id}>{t.fullName} ({t.employeeCode})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Due Date (Optional)</label>
                <input type="date" value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Assign Module</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
