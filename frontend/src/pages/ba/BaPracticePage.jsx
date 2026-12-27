import { useEffect, useState } from 'react';
import {
  Briefcase,
  BarChart3,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Lock,
  Unlock,
  CheckCircle2,
  Plus,
  MessageSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';

const TABS = [
  { key: 'journey', label: '15-Day Journey', icon: CheckCircle2 },
  { key: 'competitors', label: 'Competitor Lab', icon: Briefcase },
  { key: 'sectors', label: 'Sector Reach Analytics', icon: BarChart3 },
  { key: 'loopholes', label: 'Audit & Loopholes', icon: AlertTriangle },
  { key: 'strategy', label: 'Strategy & BRD Builder', icon: FileText },
];

export function BaPracticePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [tab, setTab] = useState('journey');
  const [loading, setLoading] = useState(true);
  const [journey, setJourney] = useState([]);
  const [sectorStats, setSectorStats] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [briefs, setBriefs] = useState([]);
  const [loopholes, setLoopholes] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [goldUnlocked, setGoldUnlocked] = useState(false);
  const [goldExample, setGoldExample] = useState(null);

  const [compForm, setCompForm] = useState({
    brand: 'digital_footprint',
    competitorName: '',
    services: '',
    pricingNotes: '',
    estimatedMarginNotes: '',
    differentiationSummary: '',
  });
  const [briefForm, setBriefForm] = useState({
    topSectors: '',
    weakSectors: '',
    newSectors: '',
    strategyNotes: '',
  });
  const [loopForm, setLoopForm] = useState({
    sourceType: 'call_audit',
    area: '',
    gapDescription: '',
    impactLevel: 'medium',
    rootCause: '',
    proposedFix: '',
    targetTeam: 'BET',
  });
  const [stratForm, setStratForm] = useState({
    deliverableType: 'brd',
    title: '',
    executiveSummary: '',
    targetSectors: '',
    pricingOffer: '',
    channelPlan: '',
    expectedLift: '',
  });
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const loadAll = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [ov, c, b, l, s] = await Promise.all([
        api.get('/ba/overview'),
        api.get('/ba/competitors'),
        api.get('/ba/sector-briefs'),
        api.get('/ba/loopholes'),
        api.get('/ba/strategies'),
      ]);
      setJourney(ov.data?.journey || []);
      setSectorStats(ov.data?.sectorStats || []);
      setCompetitors(c.data || []);
      setBriefs(b.data || []);
      setLoopholes(l.data || []);
      setStrategies(s.data?.submissions || []);
      setGoldUnlocked(Boolean(s.data?.goldStandardUnlocked));
      setGoldExample(s.data?.goldStandardExample || null);
    } catch (err) {
      if (!silent) toast(err.message || 'Failed to load BA Practice Portal', 'error');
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
      await api.patch(`/ba/progress/${dayNumber}`, { status });
      toast(`Day ${dayNumber} marked ${status}`);
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Update failed', 'error');
    }
  };

  const handleAddCompetitor = async (e) => {
    e.preventDefault();
    try {
      await api.post('/ba/competitors', {
        brand: compForm.brand,
        competitorName: compForm.competitorName,
        servicesJson: compForm.services.split(',').map((x) => x.trim()).filter(Boolean),
        pricingNotes: compForm.pricingNotes,
        estimatedMarginNotes: compForm.estimatedMarginNotes,
        differentiationSummary: compForm.differentiationSummary,
      });
      toast('Competitor benchmark saved');
      setCompForm({ brand: compForm.brand, competitorName: '', services: '', pricingNotes: '', estimatedMarginNotes: '', differentiationSummary: '' });
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Failed to save competitor', 'error');
    }
  };

  const handleAddBrief = async (e) => {
    e.preventDefault();
    try {
      await api.post('/ba/sector-briefs', {
        topSectorsJson: briefForm.topSectors.split(',').map((x) => x.trim()).filter(Boolean),
        weakSectorsJson: briefForm.weakSectors.split(',').map((x) => x.trim()).filter(Boolean),
        newSectorsProposed: briefForm.newSectors.split(',').map((x) => x.trim()).filter(Boolean),
        strategyNotes: briefForm.strategyNotes,
      });
      toast('Sector Strategy Brief submitted');
      setBriefForm({ topSectors: '', weakSectors: '', newSectors: '', strategyNotes: '' });
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Failed to submit brief', 'error');
    }
  };

  const handleAddLoophole = async (e) => {
    e.preventDefault();
    try {
      await api.post('/ba/loopholes', loopForm);
      toast('Business loophole logged');
      setLoopForm({ sourceType: 'call_audit', area: '', gapDescription: '', impactLevel: 'medium', rootCause: '', proposedFix: '', targetTeam: 'BET' });
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Failed to log loophole', 'error');
    }
  };

  const handleSubmitStrategy = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/ba/strategies', stratForm);
      toast('Strategy / BRD submitted — Gold Standard example unlocked!');
      setStratForm({ deliverableType: 'brd', title: '', executiveSummary: '', targetSectors: '', pricingOffer: '', channelPlan: '', expectedLift: '' });
      if (res.goldStandardExample) {
        setGoldUnlocked(true);
        setGoldExample(res.goldStandardExample);
      }
      loadAll({ silent: true });
    } catch (err) {
      toast(err.message || 'Submission failed', 'error');
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/ba/strategies/${reviewModal.id}/review`, {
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

  if (loading) return <Loader label="Loading Business Analyst Practice Portal..." />;

  const doneDays = journey.filter((j) => j.status === 'submitted' || j.status === 'reviewed').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Business Analyst (BA) Practice Portal</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            15-day strategy onboarding across Talenty, Digital Footprint & Renovate AI.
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

      {/* TAB 2: COMPETITOR LAB */}
      {tab === 'competitors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddCompetitor} className="lg:col-span-5 card p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-teal-600" />
              Add Competitor Benchmark
            </h2>
            <select value={compForm.brand} onChange={(e) => setCompForm({ ...compForm, brand: e.target.value })} className="input w-full text-xs">
              <option value="digital_footprint">Digital Footprint</option>
              <option value="talenty">Talenty</option>
              <option value="renovate_ai">Renovate AI</option>
            </select>
            <input required placeholder="Competitor Name" value={compForm.competitorName} onChange={(e) => setCompForm({ ...compForm, competitorName: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Services (comma separated)" value={compForm.services} onChange={(e) => setCompForm({ ...compForm, services: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Pricing / Quotation Notes" value={compForm.pricingNotes} onChange={(e) => setCompForm({ ...compForm, pricingNotes: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Estimated Margin Notes" value={compForm.estimatedMarginNotes} onChange={(e) => setCompForm({ ...compForm, estimatedMarginNotes: e.target.value })} className="input w-full text-xs" />
            <textarea required rows={3} placeholder="Where Akshara Can Win (differentiation summary)..." value={compForm.differentiationSummary} onChange={(e) => setCompForm({ ...compForm, differentiationSummary: e.target.value })} className="input w-full text-xs" />
            <button type="submit" className="btn-primary w-full text-xs">Save Competitor Entry</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {competitors.length === 0 ? (
              <div className="card p-6 text-xs text-slate-500">No competitor benchmarks logged yet.</div>
            ) : (
              competitors.map((c) => (
                <div key={c.id} className="card p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">{c.competitorName}</p>
                    <Badge tone="teal">{c.brand.replace('_', ' ')}</Badge>
                  </div>
                  {c.pricingNotes && <p className="text-slate-600"><strong>Pricing:</strong> {c.pricingNotes}</p>}
                  {c.estimatedMarginNotes && <p className="text-slate-600"><strong>Margins:</strong> {c.estimatedMarginNotes}</p>}
                  <p className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-2">
                    <strong>Where Akshara Can Win:</strong> {c.differentiationSummary}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SECTOR REACH ANALYTICS */}
      {tab === 'sectors' && (
        <div className="space-y-5">
          <div className="card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Sector Reach, POS & COS Sandbox Analytics</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="sector" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="baselineReachPct" name="Reach %" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="baselinePosPct" name="POS %" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="baselineCosPct" name="COS %" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleAddBrief} className="lg:col-span-5 card p-5 space-y-3 h-fit">
              <h3 className="text-sm font-bold text-slate-900">Submit Sector Strategy Brief</h3>
              <input required placeholder="Top Performing Sectors (comma separated)" value={briefForm.topSectors} onChange={(e) => setBriefForm({ ...briefForm, topSectors: e.target.value })} className="input w-full text-xs" />
              <input required placeholder="Underperforming Sectors (comma separated)" value={briefForm.weakSectors} onChange={(e) => setBriefForm({ ...briefForm, weakSectors: e.target.value })} className="input w-full text-xs" />
              <input required placeholder="3 New Sectors to Test (comma separated)" value={briefForm.newSectors} onChange={(e) => setBriefForm({ ...briefForm, newSectors: e.target.value })} className="input w-full text-xs" />
              <textarea required rows={3} placeholder="Suspected cause & recommendation notes..." value={briefForm.strategyNotes} onChange={(e) => setBriefForm({ ...briefForm, strategyNotes: e.target.value })} className="input w-full text-xs" />
              <button type="submit" className="btn-primary w-full text-xs">Submit Sector Brief</button>
            </form>
            <div className="lg:col-span-7 space-y-3">
              {briefs.length === 0 ? (
                <div className="card p-6 text-xs text-slate-500">No sector strategy briefs submitted yet.</div>
              ) : (
                briefs.map((b) => (
                  <div key={b.id} className="card p-4 space-y-1.5 text-xs">
                    <p className="font-bold text-slate-900">Top: {(b.topSectorsJson || []).join(', ')}</p>
                    <p className="text-amber-800">Weak: {(b.weakSectorsJson || []).join(', ')}</p>
                    <p className="text-teal-800">Proposed New: {(b.newSectorsProposed || []).join(', ')}</p>
                    <p className="text-slate-600">{b.strategyNotes}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT & LOOPHOLES */}
      {tab === 'loopholes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddLoophole} className="lg:col-span-5 card p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">Log Business / Workflow Loophole</h2>
            <div className="grid grid-cols-2 gap-2">
              <select value={loopForm.sourceType} onChange={(e) => setLoopForm({ ...loopForm, sourceType: e.target.value })} className="input text-xs">
                <option value="call_audit">Call Audit</option>
                <option value="workflow">Workflow</option>
                <option value="pricing">Pricing</option>
              </select>
              <select value={loopForm.impactLevel} onChange={(e) => setLoopForm({ ...loopForm, impactLevel: e.target.value })} className="input text-xs">
                <option value="low">Low Impact</option>
                <option value="medium">Medium Impact</option>
                <option value="high">High Impact</option>
              </select>
            </div>
            <input required placeholder="Area (e.g. Follow-up SLA, Pricing Deck)" value={loopForm.area} onChange={(e) => setLoopForm({ ...loopForm, area: e.target.value })} className="input w-full text-xs" />
            <textarea required rows={2} placeholder="Observed gap description..." value={loopForm.gapDescription} onChange={(e) => setLoopForm({ ...loopForm, gapDescription: e.target.value })} className="input w-full text-xs" />
            <input placeholder="Root cause (optional)" value={loopForm.rootCause} onChange={(e) => setLoopForm({ ...loopForm, rootCause: e.target.value })} className="input w-full text-xs" />
            <textarea required rows={2} placeholder="Recommended fix..." value={loopForm.proposedFix} onChange={(e) => setLoopForm({ ...loopForm, proposedFix: e.target.value })} className="input w-full text-xs" />
            <select value={loopForm.targetTeam} onChange={(e) => setLoopForm({ ...loopForm, targetTeam: e.target.value })} className="input w-full text-xs">
              <option value="BET">Owner Team: BET (Callers)</option>
              <option value="DA">Owner Team: DA (Data Analysts)</option>
              <option value="Tech">Owner Team: Tech</option>
              <option value="Ops">Owner Team: Ops</option>
              <option value="HR">Owner Team: HR</option>
            </select>
            <button type="submit" className="btn-primary w-full text-xs">Log Loophole</button>
          </form>
          <div className="lg:col-span-7 space-y-3">
            {loopholes.length === 0 ? (
              <div className="card p-6 text-xs text-slate-500">No business loopholes logged yet.</div>
            ) : (
              loopholes.map((l) => (
                <div key={l.id} className="card p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">{l.area}</p>
                    <Badge tone={l.impactLevel === 'high' ? 'rose' : l.impactLevel === 'medium' ? 'amber' : 'slate'}>
                      {l.impactLevel} • {l.targetTeam}
                    </Badge>
                  </div>
                  <p className="text-slate-700"><strong>Gap:</strong> {l.gapDescription}</p>
                  <p className="text-teal-800"><strong>Proposed Fix:</strong> {l.proposedFix}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: STRATEGY & BRD BUILDER */}
      {tab === 'strategy' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleSubmitStrategy} className="lg:col-span-6 card p-5 space-y-3 h-fit">
              <h2 className="text-sm font-bold text-slate-900">Submit Growth Plan / Marketing Plan / Mini BRD</h2>
              <select value={stratForm.deliverableType} onChange={(e) => setStratForm({ ...stratForm, deliverableType: e.target.value })} className="input w-full text-xs">
                <option value="brd">Mini BRD (Business Requirements Document)</option>
                <option value="growth_plan">Quarterly Growth Plan</option>
                <option value="marketing_plan">Marketing & Positioning Plan</option>
              </select>
              <input required placeholder="Deliverable Title" value={stratForm.title} onChange={(e) => setStratForm({ ...stratForm, title: e.target.value })} className="input w-full text-xs" />
              <textarea required rows={3} placeholder="Executive Summary (why this matters & target outcome)..." value={stratForm.executiveSummary} onChange={(e) => setStratForm({ ...stratForm, executiveSummary: e.target.value })} className="input w-full text-xs" />
              <input placeholder="Target Sectors" value={stratForm.targetSectors} onChange={(e) => setStratForm({ ...stratForm, targetSectors: e.target.value })} className="input w-full text-xs" />
              <input placeholder="Pricing / Offer Tweak" value={stratForm.pricingOffer} onChange={(e) => setStratForm({ ...stratForm, pricingOffer: e.target.value })} className="input w-full text-xs" />
              <input placeholder="Marketing Channel Plan" value={stratForm.channelPlan} onChange={(e) => setStratForm({ ...stratForm, channelPlan: e.target.value })} className="input w-full text-xs" />
              <input placeholder="Expected Requirement Lift / KPI" value={stratForm.expectedLift} onChange={(e) => setStratForm({ ...stratForm, expectedLift: e.target.value })} className="input w-full text-xs" />
              <button type="submit" className="btn-primary w-full text-xs">Submit Deliverable</button>
            </form>

            <div className="lg:col-span-6 space-y-4">
              <div className={`card p-4 space-y-2 border ${goldUnlocked ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                <p className="text-xs font-bold inline-flex items-center gap-1.5 text-slate-900">
                  {goldUnlocked ? <Unlock className="w-4 h-4 text-emerald-700" /> : <Lock className="w-4 h-4 text-slate-500" />}
                  Gold Standard Example {goldUnlocked ? '(Unlocked)' : '(Submit a draft to unlock)'}
                </p>
                {goldUnlocked && goldExample ? (
                  <div className="text-xs text-slate-700 space-y-1">
                    <p className="font-semibold text-emerald-900">{goldExample.title}</p>
                    <p><strong>Summary:</strong> {goldExample.executiveSummary}</p>
                    <p><strong>Sectors:</strong> {goldExample.targetSectors}</p>
                    <p><strong>Pricing:</strong> {goldExample.pricingOffer}</p>
                    <p><strong>Expected Lift:</strong> {goldExample.expectedLift}</p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Complete your first submission on the left to compare against Akshara\'s reference BRD.</p>
                )}
              </div>

              <div className="space-y-2.5">
                {strategies.map((s) => (
                  <div key={s.id} className="card p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">{s.title}</p>
                      <Badge tone={s.status === 'reviewed' ? 'green' : 'teal'}>{s.status}</Badge>
                    </div>
                    <p className="text-slate-600">{s.executiveSummary}</p>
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
          </div>
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReview} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Review BA Deliverable</h3>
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
