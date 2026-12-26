import { useEffect, useState } from 'react';
import { ExternalLink, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

export function SystemSetupPage() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/tech/setup-checklists')
      .then((res) => setItems(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (itemId, status, issueNotes = null) => {
    try {
      await api.patch(`/tech/setup-checklists/${itemId}/progress`, { status, issueNotes });
      toast(`Setup status updated to ${status.replace(/_/g, ' ')}`);
      load();
    } catch (err) {
      toast(err.message || 'Update failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading system setup checklist..." />;

  const doneCount = items.filter((i) => ['COMPLETED', 'VERIFIED'].includes(i.userProgress?.status)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">System & Software Setup</h1>
          <p className="text-xs text-slate-500">
            Configure required tools for your specialization. Never enter passwords, API keys, or tokens here.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-teal-50 border border-teal-200 text-teal-800">
          {doneCount} / {items.length} Completed
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const st = item.userProgress?.status || 'NOT_STARTED';
          return (
            <div key={item.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{item.toolName}</h3>
                  <Badge value={st} />
                </div>
                <p className="text-xs text-slate-600">{item.description}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                  <span className={item.isRequired ? 'text-rose-700 font-medium' : 'text-slate-500'}>
                    {item.isRequired ? 'Required' : 'Optional'}
                  </span>
                  <span>·</span>
                  <span>{item.supportedOs}</span>
                  {item.officialUrl && (
                    <a href={item.officialUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal-700 hover:underline">
                      Official Site <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              {st !== 'VERIFIED' && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => updateStatus(item.id, 'COMPLETED')}
                    disabled={st === 'COMPLETED'}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {st === 'COMPLETED' ? 'Completed' : 'Mark Completed'}
                  </button>
                  <button
                    onClick={() => {
                      const note = window.prompt(`Describe the issue with ${item.toolName}:`);
                      if (note) updateStatus(item.id, 'ISSUE_REPORTED', note);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-amber-300 bg-amber-50 text-amber-800 rounded hover:bg-amber-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Report Issue
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
