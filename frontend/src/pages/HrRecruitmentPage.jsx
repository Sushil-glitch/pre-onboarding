import { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  Download,
  Plus,
  CheckCircle2,
  Copy,
  Check,
  Edit3,
  Trash2,
  X,
  Phone,
  Mail,
  Workflow,
  Users,
  ClipboardList,
  AlertCircle,
  Clock,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

const TABS = [
  { key: 'tracker', label: 'Candidate Tracker (ATS)', icon: Users },
  { key: 'workflow', label: '12-Step SOP Workflow', icon: Workflow },
  { key: 'templates', label: 'Call & Email Scripts', icon: Phone },
  { key: 'roles', label: 'Roles & Contacts', icon: ClipboardList },
  { key: 'checklist', label: 'Execution Checklist', icon: CheckCircle2 },
];

const EMPTY_FORM = {
  candidateName: '',
  contactNo: '',
  email: '',
  collegeOrSource: '',
  category: 'Fresher / Intern',
  roleApplied: '',
  interviewMode: 'In-Person',
  interviewDate: '',
  interviewTime: '',
  meetingLink: '',
  meetingId: '',
  meetingPassword: '',
  round: 'Screening',
  interviewStatus: 'Sourced',
  feedback: '',
  selectionStatus: 'Pending',
  handoverStatus: 'N/A',
  notes: '',
  checklistJson: {},
};

const SELECTION_BADGE = {
  Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Hold: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
};

function applyPlaceholders(text, values) {
  return String(text || '')
    .replace(/\[Candidate Name\]/g, values.candidateName || '[Candidate Name]')
    .replace(/\[Role Name\]/g, values.roleName || '[Role Name]')
    .replace(/\[Date\]/g, values.date || '[Date]')
    .replace(/\[Time\]/g, values.time || '[Time]')
    .replace(/\[Your Name\]/g, values.yourName || '[Your Name]')
    .replace(/\[Office Address\/Floor\]/g, values.venue || '[Office Address/Floor]')
    .replace(/\[Contact Number\]/g, values.contactNo || '[Contact Number]');
}

export function HrRecruitmentPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState('tracker');
  const [loading, setLoading] = useState(true);
  const [sop, setSop] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [summary, setSummary] = useState({ total: 0, scheduled: 0, pending: 0, selected: 0, handedOver: 0 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectionFilter, setSelectionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [selectedStep, setSelectedStep] = useState(1);
  const [copiedId, setCopiedId] = useState(null);
  const [refChecklist, setRefChecklist] = useState({});
  const [templateVars, setTemplateVars] = useState({
    candidateName: '',
    roleName: '',
    date: '',
    time: '',
    yourName: '',
    venue: '',
    contactNo: '',
  });

  const loadSop = async () => {
    const res = await api.get('/hr-recruitment/sop');
    setSop(res.data);
  };

  const loadCandidates = async (page = 1) => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '25');
    if (search.trim()) params.set('search', search.trim());
    if (categoryFilter) params.set('category', categoryFilter);
    if (selectionFilter) params.set('selectionStatus', selectionFilter);
    if (statusFilter) params.set('interviewStatus', statusFilter);

    const res = await api.get(`/hr-recruitment/candidates?${params.toString()}`);
    setCandidates(res.data?.items || []);
    setSummary(res.data?.summary || { total: 0, scheduled: 0, pending: 0, selected: 0, handedOver: 0 });
    setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0 });
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        await Promise.all([loadSop(), loadCandidates(1)]);
      } catch (err) {
        if (active) toast(err.message || 'Failed to load HR Recruitment module', 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sop) return;
    const t = setTimeout(() => {
      loadCandidates(1).catch((err) => toast(err.message || 'Failed to filter candidates', 'error'));
    }, 220);
    return () => clearTimeout(t);
  }, [search, categoryFilter, selectionFilter, statusFilter]);

  const activeStage = useMemo(
    () => (sop?.stages || []).find((s) => s.step === selectedStep) || sop?.stages?.[0] || null,
    [sop, selectedStep]
  );

  const openCreateModal = () => {
    setEditingCandidate(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = async (c) => {
    setEditingCandidate(c);
    setForm({
      candidateName: c.candidateName || '',
      contactNo: c.contactNo || '',
      email: c.email || '',
      collegeOrSource: c.collegeOrSource || '',
      category: c.category || 'Fresher / Intern',
      roleApplied: c.roleApplied || '',
      interviewMode: c.interviewMode || 'In-Person',
      interviewDate: c.interviewDate ? new Date(c.interviewDate).toISOString().slice(0, 10) : '',
      interviewTime: c.interviewTime || '',
      meetingLink: c.meetingLink || '',
      meetingId: c.meetingId || '',
      meetingPassword: '',
      round: c.round || 'Screening',
      interviewStatus: c.interviewStatus || 'Sourced',
      feedback: c.feedback || '',
      selectionStatus: c.selectionStatus || 'Pending',
      handoverStatus: c.handoverStatus || 'N/A',
      notes: c.notes || '',
      checklistJson: c.checklistJson && typeof c.checklistJson === 'object' ? { ...c.checklistJson } : {},
    });
    setModalOpen(true);
    try {
      const detail = await api.get(`/hr-recruitment/candidates/${c.id}`);
      if (detail?.data?.meetingPassword) {
        setForm((prev) => ({ ...prev, meetingPassword: detail.data.meetingPassword }));
      }
    } catch {
      // keep existing modal values
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.candidateName.trim() || !form.contactNo.trim()) {
      toast('Candidate name and contact number are required', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingCandidate) {
        await api.patch(`/hr-recruitment/candidates/${editingCandidate.id}`, form);
        toast('Candidate updated', 'success');
      } else {
        await api.post('/hr-recruitment/candidates', form);
        toast('Candidate added to ATS tracker', 'success');
      }
      setModalOpen(false);
      await loadCandidates(pagination.page);
    } catch (err) {
      toast(err.message || 'Failed to save candidate', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await api.delete(`/hr-recruitment/candidates/${id}`);
      toast('Candidate removed', 'success');
      await loadCandidates(pagination.page);
    } catch (err) {
      toast(err.message || 'Failed to delete candidate', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/hr-recruitment/candidates/export/csv', { responseType: 'blob' });
      const blob = new Blob([res], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hr-candidate-tracker.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('CSV exported', 'success');
    } catch (err) {
      toast(err.message || 'Export failed', 'error');
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast('Copied to clipboard', 'success');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast('Clipboard permission blocked', 'error');
    }
  };

  const checklistProgress = (json) => {
    const obj = json && typeof json === 'object' ? json : {};
    const done = Object.values(obj).filter(Boolean).length;
    return `${done}/21`;
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader label="Loading HR Recruitment & SOP workspace..." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-slate-800" />
            <h1 className="text-xl font-bold text-slate-900">HR Recruitment &amp; SOP</h1>
            <Badge className="bg-slate-100 text-slate-700 border-slate-200">v1.0</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {sop?.meta?.organization || 'Akshara'} — 12-step recruitment SOP, ATS tracker, scripts, and Day-1 handover checklist.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Add Candidate
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total Candidates', value: summary.total, tone: 'text-slate-900' },
          { label: 'Scheduled / Active', value: summary.scheduled, tone: 'text-blue-700' },
          { label: 'Pending Feedback', value: summary.pending, tone: 'text-amber-700' },
          { label: 'Selected', value: summary.selected, tone: 'text-emerald-700' },
          { label: 'Payroll / Onboarding', value: summary.handedOver, tone: 'text-indigo-700' },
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

      {/* TAB 1: ATS Candidate Tracker */}
      {tab === 'tracker' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, email, college, role..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Categories</option>
              {(sop?.options?.categories || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select
              value={selectionFilter}
              onChange={(e) => setSelectionFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Decisions</option>
              {(sop?.options?.selectionStatuses || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Stage Statuses</option>
              {(sop?.options?.interviewStatuses || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5">Candidate</th>
                    <th className="px-3.5 py-2.5">Contact</th>
                    <th className="px-3.5 py-2.5">Source</th>
                    <th className="px-3.5 py-2.5">Category</th>
                    <th className="px-3.5 py-2.5">Interview Date</th>
                    <th className="px-3.5 py-2.5">Round</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Decision</th>
                    <th className="px-3.5 py-2.5">Handover</th>
                    <th className="px-3.5 py-2.5">Checklist</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {candidates.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                        No candidates tracked yet. Click <strong>Add Candidate</strong> to log your first sourced profile.
                      </td>
                    </tr>
                  ) : (
                    candidates.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-slate-900">{c.candidateName}</div>
                          {c.roleApplied && <div className="text-xs text-slate-500">{c.roleApplied}</div>}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          <div>{c.contactNo}</div>
                          {c.email && <div className="text-xs text-slate-400">{c.email}</div>}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">{c.collegeOrSource || '—'}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">{c.category}</td>
                        <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">
                          <div>{c.interviewDate ? new Date(c.interviewDate).toISOString().slice(0, 10) : '—'}</div>
                          {c.interviewTime && <div className="text-[11px] text-slate-400">{c.interviewTime}</div>}
                          {c.interviewMode === 'Online (Zoho Meeting)' && (
                            <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-medium">
                              Online · Zoho
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">{c.round}</td>
                        <td className="px-3.5 py-2.5 text-slate-700">{c.interviewStatus}</td>
                        <td className="px-3.5 py-2.5">
                          <span className={`inline-flex px-2 py-0.5 rounded-full border text-xs font-medium ${SELECTION_BADGE[c.selectionStatus] || SELECTION_BADGE.Pending}`}>
                            {c.selectionStatus}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">{c.handoverStatus}</td>
                        <td className="px-3.5 py-2.5 text-xs font-medium text-slate-600">
                          {checklistProgress(c.checklistJson)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => openEditModal(c)}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Edit candidate & checklist"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(c.id)}
                            disabled={deletingId === c.id}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                            title="Delete candidate"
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
                <span>
                  Page {pagination.page} of {pagination.pages} ({pagination.total} total)
                </span>
                <div className="flex gap-1.5">
                  <button
                    disabled={pagination.page <= 1}
                    onClick={() => loadCandidates(pagination.page - 1)}
                    className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                  >
                    Prev
                  </button>
                  <button
                    disabled={pagination.page >= pagination.pages}
                    onClick={() => loadCandidates(pagination.page + 1)}
                    className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 12-Step Workflow */}
      {tab === 'workflow' && sop && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2">
            {sop.stages.map((st) => (
              <button
                key={st.step}
                onClick={() => setSelectedStep(st.step)}
                className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 ${
                  selectedStep === st.step
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                    selectedStep === st.step ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {st.step}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{st.title}</div>
                  <div className={`text-xs mt-0.5 line-clamp-2 ${selectedStep === st.step ? 'text-slate-300' : 'text-slate-500'}`}>
                    {st.shortFlow}
                  </div>
                </div>
                <ChevronRight className={`h-4 w-4 shrink-0 mt-1 ${selectedStep === st.step ? 'text-white' : 'text-slate-400'}`} />
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {activeStage && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 sticky top-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Stage {activeStage.step} of 12
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">{activeStage.title}</h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Objective</div>
                    <p className="text-slate-800 mt-1">{activeStage.objective}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Responsible</div>
                    <p className="text-slate-800 mt-1">{activeStage.responsible}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Communication</div>
                    <p className="text-slate-800 mt-1">{activeStage.communication}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Records</div>
                    <p className="text-slate-800 mt-1">{activeStage.records}</p>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase mb-2">Step-by-Step Actions</div>
                  <ol className="space-y-2">
                    {activeStage.actions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <span className="h-5 w-5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{act}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-sm text-emerald-800">
                  <strong>Expected Outcome:</strong> {activeStage.outcome}
                </div>

                {activeStage.onlineSchedulingNote && (
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900">
                    <strong>Online Scheduling:</strong> {activeStage.onlineSchedulingNote}
                  </div>
                )}

                {activeStage.confirmationNote && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{activeStage.confirmationNote}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Call & Email Templates */}
      {tab === 'templates' && sop && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase mb-2.5">
              Optional Quick-Fill Placeholders (auto-updates all scripts &amp; emails below)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {[
                { key: 'candidateName', label: 'Candidate Name' },
                { key: 'roleName', label: 'Role Name' },
                { key: 'date', label: 'Interview Date' },
                { key: 'time', label: 'Time' },
                { key: 'yourName', label: 'Your Name' },
                { key: 'venue', label: 'Office Address' },
                { key: 'contactNo', label: 'HR Contact No.' },
              ].map((field) => (
                <input
                  key={field.key}
                  type="text"
                  value={templateVars[field.key]}
                  onChange={(e) => setTemplateVars((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  placeholder={field.label}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Phone className="h-4 w-4" />
              5 Sample Phone Call Scripts
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {sop.phoneScripts.map((s) => {
                const rendered = applyPlaceholders(s.body, templateVars);
                return (
                  <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{s.title}</div>
                        <div className="text-xs text-slate-500">{s.stage}</div>
                      </div>
                      <button
                        onClick={() => handleCopy(s.id, rendered)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                      >
                        {copiedId === s.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === s.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg p-3 flex-1">
                      {rendered}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Mail className="h-4 w-4" />
              2 Official Email Formats
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {sop.emailFormats.map((em) => {
                const renderedSubject = applyPlaceholders(em.subject, templateVars);
                const renderedBody = applyPlaceholders(em.body, templateVars);
                const fullCopy = `Subject: ${renderedSubject}\n\n${renderedBody}`;
                return (
                  <div key={em.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{em.title}</div>
                        <div className="text-xs text-slate-500">{em.stage}</div>
                      </div>
                      <button
                        onClick={() => handleCopy(em.id, fullCopy)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                      >
                        {copiedId === em.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === em.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="text-xs font-medium text-slate-800 bg-slate-100 px-3 py-1.5 rounded-lg">
                      Subject: {renderedSubject}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg p-3">
                      {renderedBody}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Roles & Contacts */}
      {tab === 'roles' && sop && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Clock className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase">Standard Office Timings</div>
                <div className="text-slate-900 font-medium">{sop.meta.standardOfficeTimings}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Mail className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase">Official Careers Email</div>
                <div className="text-slate-900 font-medium">{sop.meta.officialCareersEmail}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ClipboardList className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase">Status</div>
                <div className="text-slate-900 font-medium">{sop.meta.versionStatus}</div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5 w-1/4">Role / Team</th>
                  <th className="px-4 py-2.5">Core Responsibilities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sop.rolesAndResponsibilities.map((row) => (
                  <tr key={row.role}>
                    <td className="px-4 py-3 font-semibold text-slate-900 align-top">{row.role}</td>
                    <td className="px-4 py-3 text-slate-700 leading-relaxed">{row.responsibilities}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <AlertCircle className="h-4 w-4" />
              Items marked “To be confirmed with the HR Manager”
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-amber-900 list-disc list-inside">
              {sop.openConfirmationItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 5: Reference Execution Checklist */}
      {tab === 'checklist' && sop && (
        <div className="space-y-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-600 flex items-center justify-between">
            <span>
              Interactive quick-reference checklist (21 steps). For <strong>per-candidate saved checklists</strong>, open any candidate inside the <strong>Candidate Tracker</strong> tab.
            </span>
            <button
              onClick={() => setRefChecklist({})}
              className="text-slate-800 font-medium hover:underline shrink-0 ml-3"
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {sop.checklistGroups.map((group) => (
              <div key={group.key} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">{group.title}</h3>
                <div className="space-y-2">
                  {group.items.map((item) => (
                    <label key={item.id} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(refChecklist[item.id])}
                        onChange={(e) =>
                          setRefChecklist((prev) => ({ ...prev, [item.id]: e.target.checked }))
                        }
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span className={refChecklist[item.id] ? 'line-through text-slate-400' : ''}>
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Candidate Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingCandidate ? `Edit Candidate — ${editingCandidate.candidateName}` : 'Add Candidate to ATS Tracker'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700">Candidate Name *</label>
                  <input
                    required
                    type="text"
                    value={form.candidateName}
                    onChange={(e) => setForm((f) => ({ ...f, candidateName: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Contact No. *</label>
                  <input
                    required
                    type="text"
                    value={form.contactNo}
                    onChange={(e) => setForm((f) => ({ ...f, contactNo: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">College / Source</label>
                  <input
                    type="text"
                    value={form.collegeOrSource}
                    onChange={(e) => setForm((f) => ({ ...f, collegeOrSource: e.target.value }))}
                    placeholder="e.g., XYZ College / Direct / Portal"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {(sop?.options?.categories || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Role Applied</label>
                  <input
                    type="text"
                    value={form.roleApplied}
                    onChange={(e) => setForm((f) => ({ ...f, roleApplied: e.target.value }))}
                    placeholder="e.g., BDE / HR Intern / Developer"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Interview Mode</label>
                  <select
                    value={form.interviewMode}
                    onChange={(e) => setForm((f) => ({ ...f, interviewMode: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {(sop?.options?.interviewModes || ['In-Person', 'Online (Zoho Meeting)']).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Interview Date</label>
                  <input
                    type="date"
                    value={form.interviewDate}
                    onChange={(e) => setForm((f) => ({ ...f, interviewDate: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Interview Time (IST)</label>
                  <input
                    type="text"
                    value={form.interviewTime}
                    onChange={(e) => setForm((f) => ({ ...f, interviewTime: e.target.value }))}
                    placeholder="e.g., 12:00 PM – 01:00 PM IST"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                {form.interviewMode === 'Online (Zoho Meeting)' && (
                  <div className="sm:col-span-2 bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2.5">
                    <p className="text-[11px] text-blue-900 leading-relaxed">
                      <strong>Zoho Mail &amp; Zoho Meeting:</strong> Schedule online interviews via{' '}
                      <span className="font-mono">careers@aksharaenterprises.info</span>. Automated reminders are sent 15 minutes before the session with the Meeting ID and password.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-3">
                        <label className="text-xs font-medium text-blue-900">Zoho Meeting Link</label>
                        <input
                          type="url"
                          value={form.meetingLink}
                          onChange={(e) => setForm((f) => ({ ...f, meetingLink: e.target.value }))}
                          placeholder="https://meeting.zoho.in/..."
                          className="mt-1 w-full px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-medium text-blue-900">Meeting ID</label>
                        <input
                          type="text"
                          value={form.meetingId}
                          onChange={(e) => setForm((f) => ({ ...f, meetingId: e.target.value }))}
                          placeholder="e.g., 1234567890"
                          className="mt-1 w-full px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-blue-900">Meeting Password</label>
                        <input
                          type="text"
                          value={form.meetingPassword}
                          onChange={(e) => setForm((f) => ({ ...f, meetingPassword: e.target.value }))}
                          placeholder="Optional passcode"
                          className="mt-1 w-full px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-slate-700">Round</label>
                  <input
                    type="text"
                    value={form.round}
                    onChange={(e) => setForm((f) => ({ ...f, round: e.target.value }))}
                    placeholder="e.g., Round 1 & 2"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Interview Status</label>
                  <select
                    value={form.interviewStatus}
                    onChange={(e) => setForm((f) => ({ ...f, interviewStatus: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {(sop?.options?.interviewStatuses || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Selection Status</label>
                  <select
                    value={form.selectionStatus}
                    onChange={(e) => setForm((f) => ({ ...f, selectionStatus: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {(sop?.options?.selectionStatuses || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Handover Status</label>
                  <select
                    value={form.handoverStatus}
                    onChange={(e) => setForm((f) => ({ ...f, handoverStatus: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {(sop?.options?.handoverStatuses || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Panel Feedback</label>
                  <textarea
                    rows={2}
                    value={form.feedback}
                    onChange={(e) => setForm((f) => ({ ...f, feedback: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Internal HR Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {sop?.checklistGroups && (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-700 uppercase">
                    Per-Candidate HR Execution Checklist ({checklistProgress(form.checklistJson)})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {sop.checklistGroups.map((group) => (
                      <div key={group.key} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                        <div className="text-xs font-semibold text-slate-800">{group.title}</div>
                        {group.items.map((item) => (
                          <label key={item.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(form.checklistJson?.[item.id])}
                              onChange={(e) =>
                                setForm((f) => ({
                                  ...f,
                                  checklistJson: {
                                    ...(f.checklistJson || {}),
                                    [item.id]: e.target.checked,
                                  },
                                }))
                              }
                              className="mt-0.5 rounded border-slate-300"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingCandidate ? 'Save Changes' : 'Create Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
