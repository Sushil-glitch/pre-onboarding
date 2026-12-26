import { useEffect, useState } from 'react';
import { Plus, Send } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

export function SupportPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ subject: '', category: 'Software installation', priority: 'MEDIUM', description: '' });
  const [replyText, setReplyText] = useState({});

  const load = () => {
    setLoading(true);
    api
      .get('/tech/support-tickets')
      .then((res) => setTickets(res.data || []))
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
      await api.post('/tech/support-tickets', form);
      toast('Support ticket created');
      setShowCreate(false);
      setForm({ subject: '', category: 'Software installation', priority: 'MEDIUM', description: '' });
      load();
    } catch (err) {
      toast(err.message || 'Failed to create ticket', 'error');
    }
  };

  const handleReply = async (ticketId) => {
    const body = (replyText[ticketId] || '').trim();
    if (!body) return;
    try {
      await api.post(`/tech/support-tickets/${ticketId}/messages`, { body });
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      toast('Reply posted');
      load();
    } catch (err) {
      toast(err.message || 'Reply failed', 'error');
    }
  };

  const handleStatus = async (ticketId, status) => {
    try {
      await api.patch(`/tech/support-tickets/${ticketId}/status`, { status });
      toast('Ticket status updated');
      load();
    } catch (err) {
      toast(err.message || 'Update failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading support tickets..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Support & Doubt Management</h1>
          <p className="text-xs text-slate-500">Raise technical or onboarding tickets. Never share passwords, API keys, or tokens.</p>
        </div>
        <button onClick={() => setShowCreate((s) => !s)} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md">
          <Plus className="h-3.5 w-3.5" /> Raise Ticket
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option>Account access</option>
              <option>Software installation</option>
              <option>GitHub access</option>
              <option>Frontend issue</option>
              <option>Backend issue</option>
              <option>Database issue</option>
              <option>Deployment issue</option>
              <option>Assignment clarification</option>
              <option>Assessment issue</option>
              <option>Other</option>
            </select>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Describe the issue clearly (do not include passwords or secrets)..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Submit Ticket</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {tickets.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">No support tickets yet.</div>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono text-slate-500">{t.ticketCode} · {t.category} · {t.priority}</p>
                  <h3 className="text-sm font-semibold text-slate-900">{t.subject}</h3>
                  <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge value={t.status} />
                  {isStaff && (
                    <select value={t.status} onChange={(e) => handleStatus(t.id, e.target.value)} className="px-2 py-1 text-xs border border-slate-300 rounded">
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="WAITING_FOR_EMPLOYEE">Waiting</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  )}
                </div>
              </div>

              {(t.messages || []).length > 0 && (
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  {t.messages.map((m) => (
                    <div key={m.id} className="p-2 rounded bg-slate-50 border border-slate-100 text-xs">
                      <span className="font-semibold text-slate-900">{m.user?.fullName}:</span> <span className="text-slate-700">{m.body}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  placeholder="Write a reply..."
                  value={replyText[t.id] || ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <button onClick={() => handleReply(t.id)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800">
                  <Send className="h-3 w-3" /> Send
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
