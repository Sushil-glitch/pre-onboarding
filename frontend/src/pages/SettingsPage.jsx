import { useEffect, useState } from 'react';
import { Save, Shield, Activity } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

export function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  const [tab, setTab] = useState('settings');
  const [settings, setSettings] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [savingKey, setSavingKey] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        api.get('/settings'),
        api.get('/settings/activity-logs'),
      ]);
      setSettings(sRes.data || []);
      setLogs(lRes.data || []);
    } catch (err) {
      toast(err.message || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveSetting = async (key, rawVal, description) => {
    setSavingKey(key);
    try {
      let parsed = rawVal;
      if (typeof rawVal === 'string') {
        const trimmed = rawVal.trim();
        if (trimmed === 'true') parsed = true;
        else if (trimmed === 'false') parsed = false;
        else if (trimmed !== '' && !Number.isNaN(Number(trimmed))) parsed = Number(trimmed);
      }
      await api.put('/settings', { key, value: parsed, description: description || null });
      toast(`Setting "${key}" saved`);
      load();
    } catch (err) {
      toast(err.message || 'Failed to save setting', 'error');
    } finally {
      setSavingKey('');
    }
  };

  const handleAddSetting = async (e) => {
    e.preventDefault();
    await handleSaveSetting(newKey, newValue, newDesc);
    setNewKey('');
    setNewValue('');
    setNewDesc('');
  };

  if (loading) return <Loader label="Loading settings & activity logs..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Platform Settings & Audit Logs</h1>
          <p className="text-xs text-slate-500">Configure platform defaults and inspect system activity.</p>
        </div>
        <div className="flex rounded-md border border-slate-200 bg-white p-0.5">
          <button
            onClick={() => setTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${
              tab === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Settings ({settings.length})
          </button>
          <button
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${
              tab === 'logs' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Activity Logs ({logs.length})
          </button>
        </div>
      </div>

      {tab === 'settings' ? (
        <div className="space-y-4">
          {isSuperAdmin && (
            <form onSubmit={handleAddSetting} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h2 className="text-xs font-semibold text-slate-800">Add / Update Setting</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Setting Key (e.g. default_passing_score)"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
                />
                <input
                  required
                  placeholder="Value (e.g. 75)"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <input
                  placeholder="Description (optional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingKey === newKey && newKey !== ''}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Setting
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {settings.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No platform settings configured yet.</p>
            ) : (
              settings.map((s) => (
                <SettingRow
                  key={s.id}
                  setting={s}
                  canEdit={isSuperAdmin}
                  saving={savingKey === s.key}
                  onSave={(val) => handleSaveSetting(s.key, val, s.description)}
                />
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">User</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Entity</th>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No activity recorded yet.</td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{l.action}</td>
                    <td className="px-4 py-2.5 text-slate-700">{l.user?.fullName || 'System'}</td>
                    <td className="px-4 py-2.5">{l.user?.role ? <Badge value={l.user.role} /> : '—'}</td>
                    <td className="px-4 py-2.5 text-slate-500">{l.entityType || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SettingRow({ setting, canEdit, saving, onSave }) {
  const [val, setVal] = useState(
    typeof setting.value === 'object' ? JSON.stringify(setting.value) : String(setting.value ?? '')
  );

  return (
    <div className="p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-mono font-semibold text-slate-900">{setting.key}</p>
        {setting.description && <p className="text-xs text-slate-500 mt-0.5">{setting.description}</p>}
      </div>
      <div className="flex items-center gap-2">
        <input
          disabled={!canEdit}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="px-2.5 py-1 text-xs border border-slate-300 rounded-md w-36 disabled:bg-slate-50"
        />
        {canEdit && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(val)}
            className="px-2.5 py-1 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Update'}
          </button>
        )}
      </div>
    </div>
  );
}
