import { useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';

export function ProjectLibraryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    api
      .get(`/tech/projects${q}`)
      .then((res) => setProjects(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const togglePublish = async (p) => {
    try {
      await api.patch(`/tech/projects/${p.id}`, { isPublished: !p.isPublished });
      toast(p.isPublished ? 'Project unpublished' : 'Project published');
      load();
    } catch (err) {
      toast(err.message || 'Update failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading project library..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Company Project Library</h1>
          <p className="text-xs text-slate-500">Approved internal project overviews and architecture guides.</p>
        </div>
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search projects (Enter)..."
            className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          />
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
          No published projects available yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-teal-700">{p.category}</span>
                  {isStaff && (
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${p.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {p.isPublished ? 'PUBLISHED' : 'DRAFT'}
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-600">{p.description}</p>
                {Array.isArray(p.techStack) && p.techStack.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {p.techStack.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-medium text-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                {p.demoUrl ? (
                  <a href={p.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal-700 hover:underline">
                    Demo <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-slate-400">No demo URL</span>
                )}
                {isStaff && (
                  <button onClick={() => togglePublish(p)} className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700">
                    {p.isPublished ? 'Unpublish' : 'Approve & Publish'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
