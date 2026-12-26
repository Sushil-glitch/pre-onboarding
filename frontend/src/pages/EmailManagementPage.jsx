import { useEffect, useState } from 'react';
import { Mail, History, Sliders, RotateCcw, Send, Monitor, Smartphone } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function EmailManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  const [tab, setTab] = useState('templates');
  const [smtpStatus, setSmtpStatus] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [selectedKey, setSelectedKey] = useState('WELCOME');
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewMode, setPreviewMode] = useState('desktop');
  const [testTo, setTestTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const [logs, setLogs] = useState([]);
  const [evalSettings, setEvalSettings] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [stRes, tRes, lRes, eRes] = await Promise.all([
        api.get('/emails/status'),
        api.get('/emails/templates'),
        api.get('/emails/logs?limit=50'),
        api.get('/emails/evaluation-settings'),
      ]);
      setSmtpStatus(stRes.data);
      setTemplates(tRes.data || []);
      setLogs(lRes.data || []);
      setEvalSettings(eRes.data || []);
    } catch (err) {
      toast(err.message || 'Failed to load email management', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    api
      .get(`/emails/templates/${selectedKey}/preview`)
      .then((res) => setPreviewHtml(res.data?.html || ''))
      .catch(() => setPreviewHtml(''));
  }, [selectedKey, templates]);

  const handleSendTest = async () => {
    if (!testTo.trim()) return;
    setSendingTest(true);
    try {
      const res = await api.post(`/emails/templates/${selectedKey}/test`, { to: testTo.trim() });
      toast(`Test email status: ${res.data?.status}`);
      load();
    } catch (err) {
      toast(err.message || 'Failed to send test email', 'error');
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryLog = async (id) => {
    try {
      const res = await api.post(`/emails/logs/${id}/retry`, {});
      toast(`Retry result: ${res.data?.status}`);
      load();
    } catch (err) {
      toast(err.message || 'Retry failed', 'error');
    }
  };

  const handleSaveEval = async (s) => {
    try {
      await api.put(`/emails/evaluation-settings/${s.departmentCode}`, {
        passingScore: Number(s.passingScore),
        overallPassingScore: Number(s.overallPassingScore),
        maxAttempts: Number(s.maxAttempts),
        weights: s.weights,
      });
      toast(`${s.departmentCode} evaluation settings saved`);
      load();
    } catch (err) {
      toast(err.message || 'Save failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading email management..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Email & Evaluation Management</h1>
          <p className="text-xs text-slate-500">
            SMTP: {smtpStatus?.smtpConfigured ? `Connected (${smtpStatus.from})` : 'Not configured'} · Timezone: {smtpStatus?.timezone}
          </p>
        </div>
        <div className="flex rounded-md border border-slate-200 bg-white p-0.5">
          <button onClick={() => setTab('templates')} className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${tab === 'templates' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>
            <Mail className="h-3.5 w-3.5" /> Templates ({templates.length})
          </button>
          <button onClick={() => setTab('history')} className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${tab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>
            <History className="h-3.5 w-3.5" /> History ({logs.length})
          </button>
          <button onClick={() => setTab('evaluation')} className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${tab === 'evaluation' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>
            <Sliders className="h-3.5 w-3.5" /> Evaluation Settings
          </button>
        </div>
      </div>

      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-1.5">
            {templates.map((t) => (
              <button
                key={t.key}
                onClick={() => setSelectedKey(t.key)}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                  selectedKey === t.key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className="font-semibold">{t.name}</p>
                <p className={`text-[11px] font-mono mt-0.5 ${selectedKey === t.key ? 'text-slate-300' : 'text-slate-400'}`}>{t.key}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-1.5">
                <button onClick={() => setPreviewMode('desktop')} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${previewMode === 'desktop' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </button>
                <button onClick={() => setPreviewMode('mobile')} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${previewMode === 'mobile' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  placeholder="Test recipient email..."
                  value={testTo}
                  onChange={(e) => setTestTo(e.target.value)}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-md w-52"
                />
                <button
                  type="button"
                  disabled={sendingTest || !testTo.trim()}
                  onClick={handleSendTest}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-teal-600 text-white text-xs font-medium rounded-md hover:bg-teal-700 disabled:opacity-50"
                >
                  <Send className="h-3 w-3" /> Send Test
                </button>
              </div>
            </div>

            <div className="flex justify-center bg-slate-100 rounded-lg p-3 overflow-x-auto">
              <iframe
                title="Email Template Preview"
                srcDoc={previewHtml}
                className="bg-white border border-slate-200 rounded transition-all"
                style={{ width: previewMode === 'mobile' ? '375px' : '100%', height: '560px' }}
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Template</th>
                <th className="px-4 py-2.5 font-medium">Recipient</th>
                <th className="px-4 py-2.5 font-medium">Subject</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Retries</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">No emails queued or sent yet.</td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-700">{l.templateKey}</td>
                    <td className="px-4 py-2.5 text-slate-900">{l.recipient}</td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-[220px] truncate">{l.subject}</td>
                    <td className="px-4 py-2.5"><Badge value={l.status} /></td>
                    <td className="px-4 py-2.5">{l.retryCount}/{l.maxRetries}</td>
                    <td className="px-4 py-2.5 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-right">
                      {['FAILED', 'RETRYING'].includes(l.status) ? (
                        <button onClick={() => handleRetryLog(l.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700">
                          <RotateCcw className="h-3 w-3" /> Retry
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'evaluation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {evalSettings.map((s) => (
            <div key={s.departmentCode} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{s.departmentCode.replace(/_/g, ' ')}</h3>
                <Badge value="INFO" label={`Max ${s.maxAttempts} attempts`} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] text-slate-500">Pass %</label>
                  <input disabled={!isSuperAdmin} type="number" value={s.passingScore} onChange={(e) => setEvalSettings((prev) => prev.map((x) => (x.departmentCode === s.departmentCode ? { ...x, passingScore: e.target.value } : x)))} className="w-full px-2 py-1 border border-slate-300 rounded" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Overall %</label>
                  <input disabled={!isSuperAdmin} type="number" value={s.overallPassingScore} onChange={(e) => setEvalSettings((prev) => prev.map((x) => (x.departmentCode === s.departmentCode ? { ...x, overallPassingScore: e.target.value } : x)))} className="w-full px-2 py-1 border border-slate-300 rounded" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Attempts</label>
                  <input disabled={!isSuperAdmin} type="number" value={s.maxAttempts} onChange={(e) => setEvalSettings((prev) => prev.map((x) => (x.departmentCode === s.departmentCode ? { ...x, maxAttempts: e.target.value } : x)))} className="w-full px-2 py-1 border border-slate-300 rounded" />
                </div>
              </div>
              <div className="space-y-1 text-xs border-t border-slate-100 pt-2">
                {Object.entries(s.weights || {}).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between text-slate-600">
                    <span>{k}</span>
                    <span className="font-semibold text-slate-900">{v}%</span>
                  </div>
                ))}
              </div>
              {isSuperAdmin && (
                <button onClick={() => handleSaveEval(s)} className="w-full py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md hover:bg-slate-800">
                  Save Thresholds
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
