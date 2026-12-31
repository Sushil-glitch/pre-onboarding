import { useEffect, useState } from 'react';
import {
  Briefcase,
  Search,
  Download,
  Plus,
  Edit3,
  Trash2,
  X,
  FileText,
  BookOpen,
  Workflow,
  Mail,
  CheckCircle2,
  Copy,
  Check,
  AlertCircle,
  ArrowRight,
  Users,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

const TABS = [
  { key: 'workbook', label: 'Activity Workbook', icon: Briefcase },
  { key: 'reports', label: 'Daily EOD Reports', icon: FileText },
  { key: 'handbook', label: 'SOP Handbook (13)', icon: BookOpen },
  { key: 'workflows', label: '7 Workflows', icon: Workflow },
  { key: 'templates', label: 'Templates & Scripts', icon: Mail },
  { key: 'checklist', label: 'Checklist & Roles', icon: CheckCircle2 },
];

const STATUS_BADGE = {
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'On Hold': 'bg-rose-50 text-rose-700 border-rose-200',
  'Not Started': 'bg-slate-100 text-slate-700 border-slate-200',
};

const EMPTY_TASK = {
  date: new Date().toISOString().slice(0, 10),
  taskActivity: '',
  department: 'Operations',
  description: '',
  assignedBy: '',
  responsiblePerson: '',
  status: 'Not Started',
  followUpRequired: false,
  followUpNote: '',
  pendingItems: '',
  remarks: '',
  submissionDate: '',
};

const EMPTY_REPORT = {
  employeeName: '',
  date: new Date().toISOString().slice(0, 10),
  tasksAssigned: '',
  tasksCompleted: '',
  followUpActivities: '',
  pendingTasks: '',
  challengesBlockers: '',
  nextDayActionPlan: '',
  reportingManager: '',
  checklistJson: {},
};

function fillPlaceholders(text, vars) {
  return String(text || '')
    .replace(/\[Client Name\]/g, vars.clientName || '[Client Name]')
    .replace(/\[Your Name\]/g, vars.yourName || '[Your Name]')
    .replace(/\[Product\/Service\]/g, vars.productService || '[Product/Service]')
    .replace(/\[Date\]/g, vars.date || '[Date]')
    .replace(/\[Time\]/g, vars.time || '[Time]')
    .replace(/\[Topic\]/g, vars.topic || '[Topic]')
    .replace(/\[Manager Name\]/g, vars.managerName || '[Manager Name]')
    .replace(/\[Ref No\.\]/g, vars.refNo || '[Ref No.]');
}

export function BusinessOpsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState('workbook');
  const [loading, setLoading] = useState(true);
  const [handbook, setHandbook] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [summary, setSummary] = useState({ total: 0, completed: 0, inProgress: 0, pending: 0, onHold: 0, followUpDue: 0 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [followUpOnly, setFollowUpOnly] = useState(false);

  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [savingTask, setSavingTask] = useState(false);

  const [reportModal, setReportModal] = useState(false);
  const [reportForm, setReportForm] = useState(EMPTY_REPORT);
  const [savingReport, setSavingReport] = useState(false);

  const [copiedId, setCopiedId] = useState(null);
  const [refChecklist, setRefChecklist] = useState({});
  const [openSection, setOpenSection] = useState(1);
  const [tplVars, setTplVars] = useState({
    clientName: '',
    yourName: user?.fullName || '',
    productService: '',
    date: '',
    time: '',
    topic: '',
    managerName: '',
    refNo: '',
  });

  const loadTasks = async (page = 1) => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '25');
    if (search.trim()) params.set('search', search.trim());
    if (deptFilter) params.set('department', deptFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (followUpOnly) params.set('followUp', 'true');
    const res = await api.get(`/biz-ops/tasks?${params.toString()}`);
    setTasks(res.data?.items || []);
    setSummary(res.data?.summary || { total: 0, completed: 0, inProgress: 0, pending: 0, onHold: 0, followUpDue: 0 });
    setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0 });
  };

  const loadReports = async () => {
    const res = await api.get('/biz-ops/reports');
    setReports(res.data || []);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [hb] = await Promise.all([api.get('/biz-ops/handbook'), loadTasks(1), loadReports()]);
        if (active) setHandbook(hb.data);
      } catch (err) {
        if (active) toast(err.message || 'Failed to load Business Operations dashboard', 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!handbook) return;
    const t = setTimeout(() => {
      loadTasks(1).catch((err) => toast(err.message || 'Failed to filter tasks', 'error'));
    }, 220);
    return () => clearTimeout(t);
  }, [search, deptFilter, statusFilter, followUpOnly]);

  const openCreateTask = () => {
    setEditingTask(null);
    setTaskForm({ ...EMPTY_TASK, responsiblePerson: user?.fullName || '' });
    setTaskModal(true);
  };

  const openEditTask = (t) => {
    setEditingTask(t);
    setTaskForm({
      date: t.date ? new Date(t.date).toISOString().slice(0, 10) : '',
      taskActivity: t.taskActivity || '',
      department: t.department || 'Operations',
      description: t.description || '',
      assignedBy: t.assignedBy || '',
      responsiblePerson: t.responsiblePerson || '',
      status: t.status || 'Not Started',
      followUpRequired: Boolean(t.followUpRequired),
      followUpNote: t.followUpNote || '',
      pendingItems: t.pendingItems || '',
      remarks: t.remarks || '',
      submissionDate: t.submissionDate ? new Date(t.submissionDate).toISOString().slice(0, 10) : '',
    });
    setTaskModal(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      if (editingTask) {
        await api.patch(`/biz-ops/tasks/${editingTask.id}`, taskForm);
        toast('Task updated');
      } else {
        await api.post('/biz-ops/tasks', taskForm);
        toast('Task logged to workbook');
      }
      setTaskModal(false);
      await loadTasks(pagination.page);
    } catch (err) {
      toast(err.message || 'Failed to save task', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await api.delete(`/biz-ops/tasks/${id}`);
      toast('Task removed');
      await loadTasks(pagination.page);
    } catch (err) {
      toast(err.message || 'Failed to delete task', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const data = await api.get('/biz-ops/tasks/export/csv', { responseType: 'blob' });
      const blob = new Blob([data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Dept_ActivityTracker_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Workbook CSV exported');
    } catch (err) {
      toast(err.message || 'Export failed', 'error');
    }
  };

  const openReportModal = () => {
    setReportForm({
      ...EMPTY_REPORT,
      employeeName: user?.fullName || '',
      date: new Date().toISOString().slice(0, 10),
    });
    setReportModal(true);
  };

  const handleSaveReport = async (e) => {
    e.preventDefault();
    setSavingReport(true);
    try {
      await api.post('/biz-ops/reports', reportForm);
      toast('Daily EOD Report submitted');
      setReportModal(false);
      await loadReports();
    } catch (err) {
      toast(err.message || 'Failed to submit EOD report', 'error');
    } finally {
      setSavingReport(false);
    }
  };

  const handleDeleteReport = async (id) => {
    try {
      await api.delete(`/biz-ops/reports/${id}`);
      toast('Report deleted');
      await loadReports();
    } catch (err) {
      toast(err.message || 'Failed to delete report', 'error');
    }
  };

  const copyTemplate = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast('Clipboard permission blocked', 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader label="Loading Business Operations dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-slate-800" />
            <h1 className="text-xl font-bold text-slate-900">Business Operations Dashboard</h1>
            <Badge className="bg-slate-100 text-slate-700 border-slate-200">SOP v1.0</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {handbook?.meta?.organization || 'Akshara Enterprises'} — Effective {handbook?.meta?.effectiveDate || '4th Jan 2027'} · Daily workbook, EOD reporting, SOP handbook &amp; workflows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export Workbook CSV
          </button>
          <button
            onClick={openReportModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4" />
            Submit EOD Report
          </button>
          <button
            onClick={openCreateTask}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Log Task
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total Tasks', value: summary.total, tone: 'text-slate-900' },
          { label: 'Completed', value: summary.completed, tone: 'text-emerald-700' },
          { label: 'In Progress', value: summary.inProgress, tone: 'text-blue-700' },
          { label: 'Pending / On Hold', value: summary.pending + summary.onHold, tone: 'text-amber-700' },
          { label: 'Follow-Up Required', value: summary.followUpDue, tone: 'text-indigo-700' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 ${card.tone}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === key
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Activity Workbook (Section 11.1) */}
      {tab === 'workbook' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search task, description, responsible person, remarks..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Departments</option>
              {(handbook?.options?.departments || []).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Statuses</option>
              {(handbook?.options?.statuses || []).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={followUpOnly}
                onChange={(e) => setFollowUpOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Follow-Up Only
            </label>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Task / Activity</th>
                    <th className="px-3 py-2.5">Dept</th>
                    <th className="px-3 py-2.5">Responsible</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Follow-Up</th>
                    <th className="px-3 py-2.5">Pending Items</th>
                    <th className="px-3 py-2.5">Submitted</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tasks.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        No operational tasks logged yet. Click <strong>Log Task</strong> to add your first workbook entry.
                      </td>
                    </tr>
                  ) : (
                    tasks.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600">
                          {t.date ? new Date(t.date).toISOString().slice(0, 10) : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{t.taskActivity}</div>
                          <div className="text-xs text-slate-500 line-clamp-1 max-w-xs">{t.description}</div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">{t.department}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">
                          <div>{t.responsiblePerson}</div>
                          {t.assignedBy && <div className="text-[11px] text-slate-400">By: {t.assignedBy}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex px-2 py-0.5 rounded-full border text-xs font-medium ${STATUS_BADGE[t.status] || STATUS_BADGE['Not Started']}`}>
                            {t.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {t.followUpRequired ? (
                            <span className="text-indigo-700 font-medium">Yes{t.followUpNote ? ` · ${t.followUpNote}` : ''}</span>
                          ) : (
                            'No'
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 max-w-[180px] truncate">{t.pendingItems || '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600">
                          {t.submissionDate ? new Date(t.submissionDate).toISOString().slice(0, 10) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => openEditTask(t)}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Edit task"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(t.id)}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                            title="Delete task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {pagination.pages > 1 && (
              <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>Page {pagination.page} of {pagination.pages} ({pagination.total} tasks)</span>
                <div className="flex gap-1.5">
                  <button
                    disabled={pagination.page <= 1}
                    onClick={() => loadTasks(pagination.page - 1)}
                    className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    disabled={pagination.page >= pagination.pages}
                    onClick={() => loadTasks(pagination.page + 1)}
                    className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Daily EOD Reports (Section 12) */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              End-of-Day (EOD) Daily Work Reports formatted per <strong>Section 12</strong> of the Business Operations SOP Handbook.
            </p>
            <button
              onClick={openReportModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              New EOD Report
            </button>
          </div>
          {reports.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No EOD reports submitted yet. Click <strong>New EOD Report</strong> at the end of your workday.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {reports.map((r) => (
                <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{r.employeeName}</div>
                      <div className="text-xs text-slate-500">
                        {r.date ? new Date(r.date).toISOString().slice(0, 10) : ''}
                        {r.reportingManager ? ` · Manager: ${r.reportingManager}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteReport(r.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                      title="Delete report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                      <div className="font-semibold text-slate-600 mb-0.5">Tasks Assigned</div>
                      <p className="whitespace-pre-wrap text-slate-800">{r.tasksAssigned}</p>
                    </div>
                    <div className="bg-emerald-50/70 border border-emerald-100 rounded-lg p-2.5">
                      <div className="font-semibold text-emerald-800 mb-0.5">Tasks Completed</div>
                      <p className="whitespace-pre-wrap text-emerald-900">{r.tasksCompleted}</p>
                    </div>
                    {r.pendingTasks && (
                      <div className="bg-amber-50/70 border border-amber-100 rounded-lg p-2.5">
                        <div className="font-semibold text-amber-800 mb-0.5">Pending Tasks</div>
                        <p className="whitespace-pre-wrap text-amber-900">{r.pendingTasks}</p>
                      </div>
                    )}
                    {r.challengesBlockers && (
                      <div className="bg-rose-50/70 border border-rose-100 rounded-lg p-2.5">
                        <div className="font-semibold text-rose-800 mb-0.5">Challenges / Blockers</div>
                        <p className="whitespace-pre-wrap text-rose-900">{r.challengesBlockers}</p>
                      </div>
                    )}
                  </div>
                  {r.nextDayActionPlan && (
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5 text-xs">
                      <span className="font-semibold text-slate-700">Next-Day Action Plan: </span>
                      <span className="text-slate-700">{r.nextDayActionPlan}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SOP Handbook (Sections 1–13) */}
      {tab === 'handbook' && handbook && (
        <div className="space-y-2.5">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-900">
            <strong>Policy Governance Note:</strong> {handbook.meta.governanceNote}
          </div>
          {handbook.sections.map((sec) => {
            const expanded = openSection === sec.num;
            return (
              <div key={sec.num} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setOpenSection(expanded ? null : sec.num)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-6 w-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {sec.num}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{sec.title}</div>
                      <div className="text-xs text-slate-500 truncate">{sec.summary}</div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-500 shrink-0 ml-2">{expanded ? 'Hide' : 'View'}</span>
                </button>
                {expanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-2.5">
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
                      {sec.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                    {sec.confirmationNote && (
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{sec.confirmationNote}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: 7 Process Workflows (Section 16) */}
      {tab === 'workflows' && handbook && (
        <div className="space-y-3">
          {handbook.workflows.map((wf) => (
            <div key={wf.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">{wf.id}</span>
                <h3 className="text-sm font-bold text-slate-900">{wf.title}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {wf.steps.map((step, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
                      {step}
                    </span>
                    {idx < wf.steps.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: Templates & Scripts */}
      {tab === 'templates' && handbook && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase mb-2.5">
              Optional Quick-Fill Placeholders
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {[
                { key: 'clientName', label: 'Client / Vendor' },
                { key: 'yourName', label: 'Your Name' },
                { key: 'productService', label: 'Product / Service' },
                { key: 'date', label: 'Date' },
                { key: 'time', label: 'Time' },
                { key: 'topic', label: 'Topic / Issue' },
                { key: 'managerName', label: 'Manager Name' },
                { key: 'refNo', label: 'Ref No.' },
              ].map((f) => (
                <input
                  key={f.key}
                  type="text"
                  value={tplVars[f.key]}
                  onChange={(e) => setTplVars((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.label}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {handbook.templates.map((tpl) => {
              const renderedSubject = tpl.subject ? fillPlaceholders(tpl.subject, tplVars) : null;
              const renderedBody = fillPlaceholders(tpl.body, tplVars);
              const fullCopy = renderedSubject ? `Subject: ${renderedSubject}\n\n${renderedBody}` : renderedBody;
              return (
                <div key={tpl.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
                      <div className="text-xs text-slate-500">Section {tpl.section} · {tpl.type}</div>
                    </div>
                    <button
                      onClick={() => copyTemplate(tpl.id, fullCopy)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      {copiedId === tpl.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === tpl.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  {renderedSubject && (
                    <div className="text-xs font-medium text-slate-800 bg-slate-100 px-3 py-1.5 rounded-lg">
                      Subject: {renderedSubject}
                    </div>
                  )}
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg p-3 flex-1">
                    {renderedBody}
                  </pre>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: Checklist, Roles & Appendix */}
      {tab === 'checklist' && handbook && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {handbook.checklistGroups.map((g) => (
              <div key={g.key} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">{g.title}</h3>
                <div className="space-y-2">
                  {g.items.map((it) => (
                    <label key={it.id} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(refChecklist[it.id])}
                        onChange={(e) => setRefChecklist((prev) => ({ ...prev, [it.id]: e.target.checked }))}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span className={refChecklist[it.id] ? 'line-through text-slate-400' : ''}>{it.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">Roles &amp; Responsibilities (Section 15)</h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5 w-1/4">Role / Department</th>
                  <th className="px-4 py-2.5">Primary Operational Responsibilities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {handbook.rolesAndResponsibilities.map((r) => (
                  <tr key={r.role}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{r.role}</td>
                    <td className="px-4 py-2.5 text-slate-700">{r.responsibility}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <AlertCircle className="h-4 w-4" />
              Appendix: Pending Management Clarifications
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-amber-900 list-disc list-inside">
              {handbook.pendingClarifications.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Task Modal */}
      {taskModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingTask ? 'Edit Workbook Task' : 'Log Activity Workbook Task'}
              </h2>
              <button onClick={() => setTaskModal(false)} className="p-1.5 rounded text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="p-5 overflow-y-auto space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700">Date</label>
                  <input type="date" value={taskForm.date} onChange={(e) => setTaskForm((f) => ({ ...f, date: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Department *</label>
                  <select value={taskForm.department} onChange={(e) => setTaskForm((f) => ({ ...f, department: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                    {(handbook?.options?.departments || []).map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Task / Activity *</label>
                  <input required type="text" value={taskForm.taskActivity} onChange={(e) => setTaskForm((f) => ({ ...f, taskActivity: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Description *</label>
                  <textarea required rows={2} value={taskForm.description} onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Assigned By</label>
                  <input type="text" value={taskForm.assignedBy} onChange={(e) => setTaskForm((f) => ({ ...f, assignedBy: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Responsible Person *</label>
                  <input required type="text" value={taskForm.responsiblePerson} onChange={(e) => setTaskForm((f) => ({ ...f, responsiblePerson: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Status</label>
                  <select value={taskForm.status} onChange={(e) => setTaskForm((f) => ({ ...f, status: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                    {(handbook?.options?.statuses || []).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Submission Date</label>
                  <input type="date" value={taskForm.submissionDate} onChange={(e) => setTaskForm((f) => ({ ...f, submissionDate: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2 flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={taskForm.followUpRequired} onChange={(e) => setTaskForm((f) => ({ ...f, followUpRequired: e.target.checked }))} className="rounded border-slate-300" />
                    Follow-up Required
                  </label>
                  {taskForm.followUpRequired && (
                    <input type="text" value={taskForm.followUpNote} onChange={(e) => setTaskForm((f) => ({ ...f, followUpNote: e.target.value }))} placeholder="Next follow-up date or party..." className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs" />
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Pending Items / Dependencies</label>
                  <input type="text" value={taskForm.pendingItems} onChange={(e) => setTaskForm((f) => ({ ...f, pendingItems: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Remarks</label>
                  <textarea rows={2} value={taskForm.remarks} onChange={(e) => setTaskForm((f) => ({ ...f, remarks: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setTaskModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700">Cancel</button>
                <button type="submit" disabled={savingTask} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium disabled:opacity-50">
                  {savingTask ? 'Saving...' : editingTask ? 'Save Changes' : 'Log Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EOD Report Modal */}
      {reportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Submit Daily EOD Work Report</h2>
              <button onClick={() => setReportModal(false)} className="p-1.5 rounded text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveReport} className="p-5 overflow-y-auto space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700">Employee Name *</label>
                  <input required type="text" value={reportForm.employeeName} onChange={(e) => setReportForm((f) => ({ ...f, employeeName: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Date</label>
                  <input type="date" value={reportForm.date} onChange={(e) => setReportForm((f) => ({ ...f, date: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Tasks Assigned *</label>
                  <textarea required rows={2} value={reportForm.tasksAssigned} onChange={(e) => setReportForm((f) => ({ ...f, tasksAssigned: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Tasks Completed *</label>
                  <textarea required rows={2} value={reportForm.tasksCompleted} onChange={(e) => setReportForm((f) => ({ ...f, tasksCompleted: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Follow-up Activities</label>
                  <textarea rows={2} value={reportForm.followUpActivities} onChange={(e) => setReportForm((f) => ({ ...f, followUpActivities: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Pending Tasks</label>
                  <textarea rows={2} value={reportForm.pendingTasks} onChange={(e) => setReportForm((f) => ({ ...f, pendingTasks: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Challenges / Blockers</label>
                  <textarea rows={2} value={reportForm.challengesBlockers} onChange={(e) => setReportForm((f) => ({ ...f, challengesBlockers: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Next-Day Action Plan</label>
                  <textarea rows={2} value={reportForm.nextDayActionPlan} onChange={(e) => setReportForm((f) => ({ ...f, nextDayActionPlan: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Reporting Manager</label>
                  <input type="text" value={reportForm.reportingManager} onChange={(e) => setReportForm((f) => ({ ...f, reportingManager: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setReportModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700">Cancel</button>
                <button type="submit" disabled={savingReport} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium disabled:opacity-50">
                  {savingReport ? 'Submitting...' : 'Submit EOD Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
