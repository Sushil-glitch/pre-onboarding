import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Plus, BookOpen, UserPlus, Upload, ShieldCheck, Trash2, Download } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function ModulesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [modules, setModules] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [trainees, setTrainees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState(null);
  const [deptFilter, setDeptFilter] = useState(searchParams.get('department') || 'ALL');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', content: '', durationMinutes: 30, departmentId: '' });
  const [assignModal, setAssignModal] = useState(null);
  const [assignForm, setAssignForm] = useState({ traineeId: '', dueDate: '', isMandatory: true });
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkForm, setBulkForm] = useState({ title: '', websiteUrl: '', departmentId: '', traineeId: '', file: null });
  const [importing, setImporting] = useState(false);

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
    const onSync = () => load();
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, []);

  const handleDownloadPdf = async (mod) => {
    setDownloadingPdf(true);
    try {
      const apiBase =
        import.meta.env.VITE_API_URL ||
        (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1');
      const token = localStorage.getItem('auth_token');
      const res = await fetch(`${apiBase}/modules/${mod.id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Unable to download PDF chapter');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = mod.title.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'module';
      a.download = `${safeName}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('Module PDF downloaded');
    } catch (err) {
      toast(err.message || 'PDF download failed', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleComplete = async (mod) => {
    try {
      await api.post(`/modules/${mod.id}/progress`, { progressPercent: 100, completed: true });
      const res = await api.get('/modules');
      setModules(res.data);
      setSelected(res.data.find((m) => m.id === mod.id));
      toast('Module marked as completed');
    } catch (err) {
      toast(err.message || 'Failed to update progress', 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/modules', {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        departmentId: form.departmentId || null,
      });
      toast('Training module created');
      setShowCreate(false);
      setForm({ title: '', description: '', content: '', durationMinutes: 30, departmentId: '' });
      load();
    } catch (err) {
      toast(err.message || 'Failed to create module', 'error');
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/modules/${assignModal.id}/assign`, {
        traineeId: assignForm.traineeId,
        dueDate: assignForm.dueDate || null,
        isMandatory: assignForm.isMandatory,
      });
      toast('Training module assigned to trainee');
      setAssignModal(null);
      setAssignForm({ traineeId: '', dueDate: '', isMandatory: true });
    } catch (err) {
      toast(err.message || 'Failed to assign module', 'error');
    }
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    setImporting(true);
    try {
      const fd = new FormData();
      if (bulkForm.file) fd.append('file', bulkForm.file);
      if (bulkForm.websiteUrl) fd.append('websiteUrl', bulkForm.websiteUrl);
      if (bulkForm.title) fd.append('title', bulkForm.title);
      if (bulkForm.departmentId) fd.append('departmentId', bulkForm.departmentId);
      if (bulkForm.traineeId) fd.append('traineeId', bulkForm.traineeId);

      const res = await api.post('/modules/bulk-import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast('Draft module imported! Review & approve to publish.');
      setShowBulkModal(false);
      setBulkForm({ title: '', websiteUrl: '', departmentId: '', traineeId: '', file: null });
      setSelected(res.data);
      load();
    } catch (err) {
      toast(err.message || 'Bulk import failed', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleApproveDraft = async (mod) => {
    try {
      const res = await api.patch(`/modules/${mod.id}`, { status: 'PUBLISHED' });
      toast('Module verified, approved, and published!');
      setSelected({ ...mod, status: res.data.status });
      load();
    } catch (err) {
      toast(err.message || 'Approval failed', 'error');
    }
  };

  const handleDeleteModule = async (mod) => {
    if (!window.confirm(`Delete module "${mod.title}"?`)) return;
    try {
      await api.delete(`/modules/${mod.id}`);
      toast('Training module deleted');
      setSelected(null);
      load();
    } catch (err) {
      toast(err.message || 'Delete failed', 'error');
    }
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
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md"
            >
              <Upload className="h-3.5 w-3.5" />
              Bulk Import (PDF / Web)
            </button>
            <button
              onClick={() => setShowCreate((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md"
            >
              <Plus className="h-3.5 w-3.5" />
              New Module
            </button>
          </div>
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

      {canEdit && (
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setDeptFilter('ALL')}
          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            deptFilter === 'ALL' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Tracks ({modules.length})
        </button>
        {departments.map((d) => {
          const count = modules.filter((m) => m.departmentId === d.id).length;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDeptFilter(d.id);
                const first = modules.find((m) => m.departmentId === d.id);
                if (first) setSelected(first);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                deptFilter === d.id ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {d.name} ({count})
            </button>
          );
        })}
      </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
          {modules
            .filter((m) => deptFilter === 'ALL' || m.departmentId === deptFilter)
            .map((m) => (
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
                {m.status === 'DRAFT' && (
                  <span className="ml-auto px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium text-[10px]">
                    DRAFT
                  </span>
                )}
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
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selected)}
                  disabled={downloadingPdf}
                  className="px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
                </button>
                {canEdit && selected.status === 'DRAFT' && (
                  <button
                    onClick={() => handleApproveDraft(selected)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify & Approve
                  </button>
                )}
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
                {['SUPER_ADMIN', 'HR'].includes(user.role) && (
                  <button
                    onClick={() => handleDeleteModule(selected)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border border-rose-200 hover:bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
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
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleBulkImport} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-lg space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Bulk Import (PDF & Website)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Auto-draft a training module and optional assignment from 1 PDF/text file and/or website URL.
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Draft Title (Optional)</label>
                <input placeholder="Auto-detected from PDF/website if blank" value={bulkForm.title} onChange={(e) => setBulkForm({ ...bulkForm, title: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">PDF / SOP Document</label>
                <input type="file" accept=".pdf,.txt,.csv" onChange={(e) => setBulkForm({ ...bulkForm, file: e.target.files?.[0] || null })} className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:text-xs file:bg-slate-50" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Website URL</label>
                <input type="url" placeholder="https://example.com/handbook" value={bulkForm.websiteUrl} onChange={(e) => setBulkForm({ ...bulkForm, websiteUrl: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select value={bulkForm.departmentId} onChange={(e) => setBulkForm({ ...bulkForm, departmentId: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md">
                    <option value="">All Departments</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Auto-Assign Trainee</label>
                  <select value={bulkForm.traineeId} onChange={(e) => setBulkForm({ ...bulkForm, traineeId: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md">
                    <option value="">None (Draft Only)</option>
                    {trainees.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowBulkModal(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" disabled={importing} className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white rounded-md disabled:opacity-50">
                {importing ? 'Importing...' : 'Generate Draft Task'}
              </button>
            </div>
          </form>
        </div>
      )}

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
