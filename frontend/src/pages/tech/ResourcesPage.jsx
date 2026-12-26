import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';

export function ResourcesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);
  const isAdmin = ['SUPER_ADMIN', 'HR'].includes(user.role);

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'Development Guidelines', description: '', url: '', isShared: true });

  const load = () => {
    setLoading(true);
    api
      .get('/tech/resources')
      .then((res) => setResources(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tech/resources', form);
      toast('Resource added');
      setShowAdd(false);
      setForm({ title: '', category: 'Development Guidelines', description: '', url: '', isShared: true });
      load();
    } catch (err) {
      toast(err.message || 'Failed to add resource', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this resource?')) return;
    try {
      await api.delete(`/tech/resources/${id}`);
      toast('Resource deleted');
      load();
    } catch (err) {
      toast(err.message || 'Delete failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading resource center..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Resource Center</h1>
          <p className="text-xs text-slate-500">Shared guidelines, documentation, and technical references.</p>
        </div>
        {isStaff && (
          <button onClick={() => setShowAdd((s) => !s)} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md">
            <Plus className="h-3.5 w-3.5" /> Add Resource
          </button>
        )}
      </div>

      {showAdd && isStaff && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Resource Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          </div>
          <input type="url" placeholder="External URL (optional)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Resource</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {resources.length === 0 ? (
          <p className="p-8 text-xs text-slate-500 text-center">No resources uploaded yet.</p>
        ) : (
          resources.map((r) => (
            <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-teal-700">{r.category}</p>
                <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                {r.description && <p className="text-xs text-slate-600 mt-0.5">{r.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                {r.url && (
                  <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 text-slate-700">
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {isAdmin && (
                  <button onClick={() => handleDelete(r.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
