import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';

export function DepartmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user.role === 'SUPER_ADMIN';
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/departments')
      .then((res) => setDepartments(res.data))
      .catch((err) => toast(err.message || 'Failed to load departments', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await api.patch(`/departments/${editing.id}`, form);
        toast('Department updated');
      } else {
        await api.post('/departments', form);
        toast('Department created');
      }
      setForm({ name: '', code: '', description: '' });
      setEditing(null);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    try {
      await api.delete(`/departments/${dept.id}`);
      toast('Department deleted');
      load();
    } catch (err) {
      toast(err.message || 'Failed to delete department', 'error');
    }
  };

  if (loading) return <Loader label="Loading departments..." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Departments</h1>
          <p className="text-xs text-slate-500">Manage Call Audit, SalesPoint, and operational tracks.</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Department
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Department Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <input
              required
              placeholder="Code (e.g. CALL_AUDIT)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <input
              placeholder="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">
              Cancel
            </button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
              Save Department
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 font-medium">Department</th>
              <th className="px-4 py-2.5 font-medium">Code</th>
              <th className="px-4 py-2.5 font-medium">Employees</th>
              <th className="px-4 py-2.5 font-medium">Modules</th>
              <th className="px-4 py-2.5 font-medium">Assessments</th>
              <th className="px-4 py-2.5 font-medium">Description</th>
              <th className="px-4 py-2.5 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {departments.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                <td className="px-4 py-3 font-mono text-slate-600">{d.code}</td>
                <td className="px-4 py-3">{d._count?.users ?? 0}</td>
                <td className="px-4 py-3">
                  <Link
                    to={`/modules?department=${encodeURIComponent(d.code)}`}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 underline underline-offset-2"
                    title={`View ${d.name} training modules`}
                  >
                    {d._count?.trainingModules ?? 0}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Link
                    to={`/assessments/practice?department=${encodeURIComponent(d.code)}`}
                    className="font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2"
                    title={`View ${d.name} assessments`}
                  >
                    {d._count?.assessments ?? 0}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-500">{d.description || '—'}</td>
                <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                  <button
                    onClick={() => {
                      setEditing(d);
                      setForm({ name: d.name, code: d.code, description: d.description || '' });
                      setShowForm(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  {isSuperAdmin && (
                    <button
                      onClick={() => handleDelete(d)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 hover:bg-rose-50 text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
