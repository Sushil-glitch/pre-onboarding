import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Headphones,
  FileText,
  ShieldCheck,
  Lock,
  Unlock,
  Upload,
  MessageSquare,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

const TABS = [
  { key: 'journey', label: '15-Day Journey', icon: CheckCircle2 },
  { key: 'sandbox', label: 'Dummy Data Sandbox', icon: Database },
  { key: 'analyzer', label: 'POS / COS Analyzer', icon: FileSpreadsheet },
  { key: 'audits', label: 'BET Call Audit Lab', icon: Headphones },
  { key: 'reports', label: 'Report Builder', icon: FileText },
  { key: 'validator', label: 'Lead CSV Validator', icon: ShieldCheck },
];

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1')
).replace(/\/+$/, '');

export function DaPracticePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [tab, setTab] = useState('journey');
  const [loading, setLoading] = useState(true);
  const [journey, setJourney] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [goldUnlocked, setGoldUnlocked] = useState(false);
  const [goldReport, setGoldReport] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);

  const [subForm, setSubForm] = useState({
    submissionType: 'data_cleaning',
    datasetId: '',
    title: '',
    executiveSummary: '',
    anomalies: '',
  });
  const [auditForm, setAuditForm] = useState({
    sampleCallId: 'SAMPLE-02',
    sampleCallTitle: 'Talenty Discovery Call (Anonymized)',
    greeting: '',
    clarity: '',
    brandAccuracy: '',
    objectionHandling: '',
    remarkLogging: '',
    remarkAccuracyFlag: false,
    auditNotes: '',
  });
  const [improvedPreview, setImprovedPreview] = useState(null);
  const [improvingNotes, setImprovingNotes] = useState(false);
  const [csvText, setCsvText] = useState(
    'company_name,phone,location,sector\nAcme IT,+91 9845011201,Bengaluru,IT Companies\nBeta Homes,,Whitefield,Real Estate\nAcme IT,+91 9845011201,Bengaluru,IT Companies'
  );
  const [validationResult, setValidationResult] = useState(null);
  const [validating, setValidating] = useState(false);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const loadAll = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [ov, subs, logs] = await Promise.all([
        api.get('/da/overview'),
        api.get('/da/submissions'),
        api.get('/da/call-audit-logs'),
      ]);
      setJourney(ov.data?.journey || []);
      setDatasets(ov.data?.datasets || []);
      setSubmissions(subs.data?.submissions || []);
      setGoldUnlocked(Boolean(subs.data?.goldStandardUnlocked));
      setGoldReport(subs.data?.goldStandardReport || null);
      setAuditLogs(logs.data || []);
    } catch (err) {
      if (!silent) toast(err.message || 'Failed to load DA Practice Portal', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const onSync = () => loadAll({ silent: true });
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, []);

  const updateDayStatus = async (dayNumber, status) => {
    try {
      await api.patch(`/da/progress/${dayNumber}`, { status });
      toast(`Day ${dayNumber} marked ${status}`);
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Failed to update progress', 'error');
    }
  };

  const downloadCsv = async (ds) => {
    try {
      const token = localStorage.getItem('auth_token');
      const r = await fetch(`${API_BASE}/da/datasets/${ds.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!r.ok) throw new Error('Download failed');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${ds.datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(err.message || 'CSV download failed', 'error');
    }
  };

  const handleSubmitWork = async (e, forcedType) => {
    e.preventDefault();
    try {
      const type = forcedType || subForm.submissionType;
      const res = await api.post('/da/submissions', {
        datasetId: subForm.datasetId || null,
        submissionType: type,
        title: subForm.title,
        executiveSummary: subForm.executiveSummary,
        anomaliesFound: subForm.anomalies.split(',').map((x) => x.trim()).filter(Boolean),
      });
      toast(type === 'review_report' ? 'Report submitted — Gold Standard unlocked!' : 'DA deliverable submitted');
      setSubForm({ submissionType: type, datasetId: '', title: '', executiveSummary: '', anomalies: '' });
      if (res.goldStandardReport) {
        setGoldUnlocked(true);
        setGoldReport(res.goldStandardReport);
      }
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Submission failed', 'error');
    }
  };

  const handleAuditSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/da/call-audit-logs', {
        sampleCallId: auditForm.sampleCallId,
        sampleCallTitle: auditForm.sampleCallTitle,
        rubricScoresJson: {
          greeting: Number(auditForm.greeting),
          clarity: Number(auditForm.clarity),
          brandAccuracy: Number(auditForm.brandAccuracy),
          objectionHandling: Number(auditForm.objectionHandling),
          remarkLogging: Number(auditForm.remarkLogging),
        },
        remarkAccuracyFlag: Boolean(auditForm.remarkAccuracyFlag),
        auditNotes: auditForm.auditNotes,
      });
      toast('BET call audit saved & manager notified');
      setAuditForm({ ...auditForm, auditNotes: '' });
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Audit log failed', 'error');
    }
  };

  const handleValidateCsv = async (file = null) => {
    setValidating(true);
    try {
      let res;
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        res = await api.post('/da/validate-leads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        res = await api.post('/da/validate-leads', { csvText });
      }
      setValidationResult(res.data);
      toast(`Validation complete — Score: ${res.data.qualityScore}%`);
    } catch (err) {
      toast(err.message || 'Validation failed', 'error');
    } finally {
      setValidating(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/da/submissions/${reviewModal.id}/review`, {
        trainerScore: Number(reviewForm.trainerScore),
        trainerFeedback: reviewForm.trainerFeedback,
      });
      toast('Review saved & trainee notified');
      setReviewModal(null);
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Review failed', 'error');
    }
  };

  if (loading) return <Loader label="Loading Data Analyst Practice Portal..." />;

  const doneDays = journey.filter((j) => j.status === 'submitted' || j.status === 'reviewed').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Analyst (DA / DAS) Practice Portal</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            15-day data cleaning, POS/COS analysis, BET call auditing, and lead validation sandbox.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-semibold text-teal-800">
          <ShieldCheck className="w-3.5 h-3.5" />
          Sandbox Isolated • {doneDays}/15 Days Done
        </span>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                tab === t.key ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 15-DAY JOURNEY */}
      {tab === 'journey' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {journey.map((item) => (
            <div key={item.day} className="card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Day {item.day}</span>
                <Badge tone={item.status === 'submitted' || item.status === 'reviewed' ? 'green' : item.status === 'in_progress' ? 'teal' : 'slate'}>
                  {item.status.replace('_', ' ')}
                </Badge>
              </div>
              <p className="text-[11px] font-semibold text-teal-700">{item.phase}</p>
              <p className="text-xs text-slate-600">{item.task}</p>
              {!isStaff && item.status !== 'submitted' && item.status !== 'reviewed' && (
                <button
                  type="button"
                  onClick={() => updateDayStatus(item.day, 'submitted')}
                  className="text-[11px] font-semibold text-teal-700 hover:underline"
                >
                  Mark Day Complete →
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: DUMMY DATA SANDBOX */}
      {tab === 'sandbox' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => (
            <div key={ds.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge tone="teal">{ds.category}</Badge>
                  <h2 className="text-sm font-bold text-slate-900 mt-1">{ds.datasetName}</h2>
                </div>
                <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  {ds.plantedErrorsCount} planted errors
                </span>
              </div>
              <p className="text-xs text-slate-600">{ds.description}</p>
              <button
                type="button"
                onClick={() => downloadCsv(ds)}
                className="btn-secondary text-xs inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download Practice CSV
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: POS / COS ANALYZER */}
      {tab === 'analyzer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={(e) => handleSubmitWork(e, 'pos_cos_analysis')} className="lg:col-span-5 card p-5 space-y-3 h-fit">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Submit POS / COS / Follow-Up Analysis</h2>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const token = localStorage.getItem('auth_token');
                    const r = await fetch(`${API_BASE}/da/practice-csv/pos-cos`, {
                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                    });
                    if (!r.ok) throw new Error('Download failed');
                    const blob = await r.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'pos-cos-100-row-practice.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                    toast('Downloaded 100-row POS/COS practice CSV (no answer key)');
                  } catch (err) {
                    toast(err.message || 'CSV download failed', 'error');
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800"
              >
                <Download className="w-3 h-3" /> 100-Row Practice CSV
              </button>
            </div>
            <select value={subForm.datasetId} onChange={(e) => setSubForm({ ...subForm, datasetId: e.target.value })} className="input w-full text-xs">
              <option value="">Select Sandbox Dataset (optional)</option>
              {datasets.map((d) => <option key={d.id} value={d.id}>{d.datasetName}</option>)}
            </select>
            <input required placeholder="Analysis Title" value={subForm.title} onChange={(e) => setSubForm({ ...subForm, title: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Anomalies spotted (comma separated)" value={subForm.anomalies} onChange={(e) => setSubForm({ ...subForm, anomalies: e.target.value })} className="input w-full text-xs" />
            <textarea required rows={4} placeholder="Key KPIs, conversion %, remark mismatches & recommendations..." value={subForm.executiveSummary} onChange={(e) => setSubForm({ ...subForm, executiveSummary: e.target.value })} className="input w-full text-xs" />
            <button type="submit" className="btn-primary w-full text-xs">Submit Analysis</button>
          </form>
          <div className="lg:col-span-7 space-y-2.5">
            {submissions.filter((s) => s.submissionType === 'pos_cos_analysis').length === 0 ? (
              <div className="card p-6 text-xs text-slate-500">No POS/COS analyses submitted yet.</div>
            ) : (
              submissions.filter((s) => s.submissionType === 'pos_cos_analysis').map((s) => (
                <div key={s.id} className="card p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <p className="font-bold text-slate-900">{s.title}</p>
                    <Badge tone={s.status === 'reviewed' ? 'green' : 'teal'}>{s.status}</Badge>
                  </div>
                  <p className="text-slate-600">{s.executiveSummary}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BET CALL AUDIT LAB */}
      {tab === 'audits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAuditSubmit} className="lg:col-span-5 card p-5 space-y-3 h-fit">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Log BET Call Audit (Evidence-Based)</h2>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const token = localStorage.getItem('auth_token');
                    const r = await fetch(`${API_BASE}/da/templates/talenty-audit-csv`, {
                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                    });
                    if (!r.ok) throw new Error('Download failed');
                    const blob = await r.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'talenty-leadwise-audit-template.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                    toast('Downloaded Talenty Leadwise Audit CSV template (A–X, 2-row header)');
                  } catch (err) {
                    toast(err.message || 'Template download failed', 'error');
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800"
              >
                <Download className="w-3 h-3" /> Audit Sheet (A–X)
              </button>
            </div>
            <input required placeholder="Sample Call Title" value={auditForm.sampleCallTitle} onChange={(e) => setAuditForm({ ...auditForm, sampleCallTitle: e.target.value })} className="input w-full text-xs" />
            <div className="grid grid-cols-2 gap-2 text-xs">
              {['greeting', 'clarity', 'brandAccuracy', 'objectionHandling', 'remarkLogging'].map((k) => (
                <label key={k} className="space-y-1">
                  <span className="capitalize text-slate-600">{k.replace(/([A-Z])/g, ' $1')}</span>
                  <input type="number" required min={1} max={5} placeholder="1–5" value={auditForm[k]} onChange={(e) => setAuditForm({ ...auditForm, [k]: e.target.value })} className="input w-full text-xs" />
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={auditForm.remarkAccuracyFlag} onChange={(e) => setAuditForm({ ...auditForm, remarkAccuracyFlag: e.target.checked })} />
              Remark accurately matches call outcome
            </label>
            <textarea required rows={3} placeholder="Constructive coaching notes..." value={auditForm.auditNotes} onChange={(e) => setAuditForm({ ...auditForm, auditNotes: e.target.value })} className="input w-full text-xs" />
            <button type="submit" className="btn-primary w-full text-xs">Save Call Audit Log</button>
          </form>
          <div className="lg:col-span-7 space-y-2.5">
            {auditLogs.length === 0 ? (
              <div className="card p-6 text-xs text-slate-500">No BET call audits logged yet.</div>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="card p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <p className="font-bold text-slate-900">{l.sampleCallTitle}</p>
                    <Badge tone={l.remarkAccuracyFlag ? 'green' : 'amber'}>
                      {l.remarkAccuracyFlag ? 'Remarks Accurate' : 'Remark Mismatch'}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{l.auditNotes}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REPORT BUILDER */}
      {tab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={(e) => handleSubmitWork(e, 'review_report')} className="lg:col-span-6 card p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">Submit Executive Review Report</h2>
            <input required placeholder="Report Title" value={subForm.title} onChange={(e) => setSubForm({ ...subForm, title: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Key anomalies found (comma separated)" value={subForm.anomalies} onChange={(e) => setSubForm({ ...subForm, anomalies: e.target.value })} className="input w-full text-xs" />
            <textarea required rows={4} placeholder="Executive Summary: why numbers shifted, bottlenecks, and recommendations..." value={subForm.executiveSummary} onChange={(e) => setSubForm({ ...subForm, executiveSummary: e.target.value })} className="input w-full text-xs" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={improvingNotes || subForm.executiveSummary.trim().length < 5}
                onClick={async () => {
                  setImprovingNotes(true);
                  try {
                    const res = await api.post('/pitching/improve-notes', { notes: subForm.executiveSummary, mode: 'improve' });
                    setImprovedPreview(res.data);
                    if (res.data?.warning) toast(res.data.warning, 'error');
                  } catch (err) {
                    toast(err.message || 'AI assistant unavailable — keeping original notes', 'error');
                  } finally {
                    setImprovingNotes(false);
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 disabled:opacity-50"
              >
                {improvingNotes ? 'Improving...' : 'Improve my notes (AI)'}
              </button>
              <span className="text-[11px] text-slate-500">Optional — original notes stay intact until you accept.</span>
            </div>
            {improvedPreview && (
              <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs space-y-2">
                <p className="font-semibold text-amber-900">Preview Suggested Version ({improvedPreview.mode})</p>
                <p className="text-slate-800 whitespace-pre-line">{improvedPreview.improvedNotes}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubForm({ ...subForm, executiveSummary: improvedPreview.improvedNotes });
                      setImprovedPreview(null);
                      toast('Improved notes applied');
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Use Improved Version
                  </button>
                  <button
                    type="button"
                    onClick={() => setImprovedPreview(null)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    Keep Original
                  </button>
                </div>
              </div>
            )}
            <button type="submit" className="btn-primary w-full text-xs">Submit Review Report</button>
          </form>

          <div className="lg:col-span-6 space-y-3">
            <div className={`card p-4 space-y-2 border ${goldUnlocked ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
              <p className="text-xs font-bold inline-flex items-center gap-1.5 text-slate-900">
                {goldUnlocked ? <Unlock className="w-4 h-4 text-emerald-700" /> : <Lock className="w-4 h-4 text-slate-500" />}
                Gold Standard Report {goldUnlocked ? '(Unlocked)' : '(Submit a report to unlock)'}
              </p>
              {goldUnlocked && goldReport ? (
                <div className="text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-emerald-900">{goldReport.title}</p>
                  <p>{goldReport.executiveSummary}</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {(goldReport.keyFindings || []).map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Submit your first Review Report to unlock the reference Gold Standard sample.</p>
              )}
            </div>

            {submissions.map((s) => (
              <div key={s.id} className="card p-4 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <p className="font-bold text-slate-900">{s.title}</p>
                  <Badge tone={s.status === 'reviewed' ? 'green' : 'teal'}>{s.status}</Badge>
                </div>
                {s.aiFeedbackJson?.summary && (
                  <p className="text-[11px] bg-teal-50 border border-teal-200 rounded p-2 text-teal-900">{s.aiFeedbackJson.summary}</p>
                )}
                {s.trainerFeedback && (
                  <p className="text-[11px] bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900">
                    <strong>Manager ({s.trainerScore}/100):</strong> {s.trainerFeedback}
                  </p>
                )}
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewModal(s);
                      setReviewForm({ trainerScore: s.trainerScore ?? 85, trainerFeedback: s.trainerFeedback || '' });
                    }}
                    className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Review Submission
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: LEAD SCRAPING CSV VALIDATOR */}
      {tab === 'validator' && (
        <div className="space-y-4">
          <div className="card p-4 bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700 space-y-0.5">
              <p className="font-bold text-slate-900">Step 1: Download Lead Generation Starter (Python / Google Colab)</p>
              <p className="text-slate-600">
                Required 5 columns: <code>Business Name, Phone number, Category, Address, Address URL</code>. Run for 100 rows, then upload your CSV below to validate.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  const token = localStorage.getItem('auth_token');
                  const r = await fetch(`${API_BASE}/da/templates/lead-gen-starter`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                  });
                  if (!r.ok) throw new Error('Download failed');
                  const blob = await r.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'onboardpro_lead_gen_starter.py';
                  a.click();
                  URL.revokeObjectURL(url);
                  toast('Downloaded Lead Gen Python/Colab starter script');
                } catch (err) {
                  toast(err.message || 'Download failed', 'error');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 text-white shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Download Starter Script (.py)
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Automated Lead CSV Validator (Colab / VS Code Companion)</h2>
            <p className="text-xs text-slate-500">
              Checks required columns (<code>company_name, phone, location, sector</code>), phone formatting, duplicate phone numbers, and blank fields.
            </p>
            <textarea rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="input w-full text-xs font-mono" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => handleValidateCsv(null)} disabled={validating} className="btn-primary text-xs">
                {validating ? 'Validating...' : 'Validate Pasted CSV'}
              </button>
              <label className="btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload CSV File
                <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && handleValidateCsv(e.target.files[0])} />
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Data-Quality Score Card</h3>
            {!validationResult ? (
              <p className="text-xs text-slate-500">Run a validation to inspect quality score, missing columns, and row-level flags.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="font-bold text-slate-900">Overall Quality Score</span>
                  <Badge tone={validationResult.passed ? 'green' : 'rose'}>
                    {validationResult.qualityScore}% ({validationResult.passed ? 'PASS' : 'NEEDS CLEANING'})
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded bg-slate-50 border"><p className="font-bold">{validationResult.totalRows}</p><p className="text-[10px] text-slate-500">Total Rows</p></div>
                  <div className="p-2 rounded bg-emerald-50 border border-emerald-200"><p className="font-bold text-emerald-800">{validationResult.cleanRows}</p><p className="text-[10px] text-emerald-700">Clean</p></div>
                  <div className="p-2 rounded bg-amber-50 border border-amber-200"><p className="font-bold text-amber-800">{validationResult.flaggedRows}</p><p className="text-[10px] text-amber-700">Flagged</p></div>
                </div>
                {validationResult.issues?.length > 0 && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {validationResult.issues.map((iss, idx) => (
                      <div key={idx} className="p-2 rounded border border-amber-200 bg-amber-50 text-amber-900">
                        <strong>Row {iss.row} ({iss.company}):</strong> {iss.errors.join(', ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReview} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Review DA Deliverable</h3>
            <input type="number" min={0} max={100} required value={reviewForm.trainerScore} onChange={(e) => setReviewForm({ ...reviewForm, trainerScore: e.target.value })} className="input w-full text-xs" />
            <textarea rows={3} required placeholder="Manager feedback..." value={reviewForm.trainerFeedback} onChange={(e) => setReviewForm({ ...reviewForm, trainerFeedback: e.target.value })} className="input w-full text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="btn-secondary text-xs">Cancel</button>
              <button type="submit" className="btn-primary text-xs">Save Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
