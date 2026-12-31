import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  BookOpen,
  X,
  Send,
  Volume2,
  VolumeX,
  ClipboardList,
  Upload,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Headphones,
  ShieldCheck,
  Database,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';
import { CallAuditsPage } from './CallAuditsPage';

const BRANDS = [
  { key: 'TALENTY', label: 'Talenty', tag: 'Recruitment Consultancy' },
  { key: 'DIGITAL_FOOTPRINT', label: 'Digital Footprint', tag: 'Websites, SEO & Social' },
  { key: 'RENOVATE_AI', label: 'Renewvate AI', tag: '3D Models & Interactive Web' },
  { key: 'SCALEWISE_PRO', label: 'ScaleWise Pro', tag: 'Commission-Based B2B Sales' },
];

const OUTCOME_LABELS = {
  POSITIVE: 'Positive',
  REQUIREMENT_CAPTURED: 'Requirement Captured',
  NOT_INTERESTED: 'Not Interested',
  CALLBACK: 'Callback Scheduled',
  RUDE_NO_ANSWER: 'Rude / No Answer',
};

const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1')
).replace(/\/api\/v1\/?$/, '');

function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function PitchingPracticePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [tab, setTab] = useState('pitch'); // 'pitch' | 'audit' | 'workbook' | 'audits'
  const [loading, setLoading] = useState(true);
  const [engineStatus, setEngineStatus] = useState({ provider: 'rule_based', model: 'SOP-Aware Persona Engine' });

  // Tab 1: AI Mock Pitching
  const [scenarios, setScenarios] = useState([]);
  const [selectedBrand, setSelectedBrand] = useState('TALENTY');
  const [skillLevel, setSkillLevel] = useState('fresher_bde');
  const [activeScenario, setActiveScenario] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [selectedAuditId, setSelectedAuditId] = useState(null);
  const [sopModalOpen, setSopModalOpen] = useState(false);

  // Live Call State
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [transcript, setTranscript] = useState([]);
  const [typedInput, setTypedInput] = useState('');
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [savingAttempt, setSavingAttempt] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [voiceOutputOn, setVoiceOutputOn] = useState(true);
  const [lastAttempt, setLastAttempt] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ trainerScore: 85, trainerFeedback: '' });

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const transcriptRef = useRef([]);
  const callSecondsRef = useRef(0);

  // Tab 2: Dummy Leads & Workbook Sandbox
  const [leads, setLeads] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [selectedSector, setSelectedSector] = useState('ALL');
  const [workbookLogs, setWorkbookLogs] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [wbForm, setWbForm] = useState({
    outcome: 'POSITIVE',
    notes: '',
    recordingUrl: '',
    screenshotUrls: [],
  });
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingShot, setUploadingShot] = useState(false);
  const [savingWb, setSavingWb] = useState(false);

  const loadAll = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [sRes, aRes, eRes, lRes, wRes] = await Promise.all([
        api.get('/pitching/scenarios'),
        api.get('/pitching/attempts'),
        api.get('/pitching/engine-status'),
        api.get('/pitching/sandbox-leads'),
        api.get('/pitching/workbook-logs'),
      ]);
      const scList = sRes.data || [];
      setScenarios(scList);
      setAttempts(aRes.data || []);
      setEngineStatus(eRes.data || { provider: 'rule_based', model: 'SOP-Aware Persona Engine' });
      setLeads(lRes.data?.leads || []);
      setSectors(lRes.data?.sectors || []);
      setWorkbookLogs(wRes.data || []);
      if (scList.length > 0 && !activeScenario) {
        const firstForBrand = scList.find((s) => s.brand === selectedBrand) || scList[0];
        setActiveScenario(firstForBrand);
      }
    } catch (err) {
      if (!silent) toast(err.message || 'Failed to load Pitching Practice data', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const onSync = () => loadAll({ silent: true });
    window.addEventListener('app:sync', onSync);
    return () => {
      window.removeEventListener('app:sync', onSync);
      stopCallMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    callSecondsRef.current = callSeconds;
  }, [callSeconds]);

  const brandScenarios = useMemo(
    () => scenarios.filter((s) => s.brand === selectedBrand),
    [scenarios, selectedBrand]
  );

  const filteredLeads = useMemo(
    () => (selectedSector === 'ALL' ? leads : leads.filter((l) => l.sector === selectedSector)),
    [leads, selectedSector]
  );

  const speakLine = (text, scenario) => {
    if (!voiceOutputOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.pitch = scenario?.voicePitch || 1.0;
      utter.rate = scenario?.voiceRate || 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore TTS errors on unsupported environments
    }
  };

  const stopCallMedia = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* ignore */ }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch { /* ignore */ }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    setMicActive(false);
  };

  const startCall = async () => {
    if (!activeScenario) return;
    // Automatically hide reference pitch & SOP modal during live call
    setSopModalOpen(false);
    setLastAttempt(null);
    setCallSeconds(0);
    callSecondsRef.current = 0;
    audioChunksRef.current = [];
    const opening = [{ speaker: 'client', text: activeScenario.openingLine, timestampSec: 0 }];
    transcriptRef.current = opening;
    setTranscript(opening);
    setCallActive(true);
    speakLine(activeScenario.openingLine, activeScenario);

    timerRef.current = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);

    // Attempt microphone capture for automatic recording
    if (navigator?.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setMicActive(true);
      } catch {
        toast('Microphone unavailable — you can still complete the mock call using text replies.', 'error');
      }
    }
  };

  const [isListening, setIsListening] = useState(false);
  const spokenBufferRef = useRef('');

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast('Live speech recognition is not supported in this browser — type your reply below.', 'error');
      return;
    }
    if (recognitionRef.current) {
      // Finish speaking: stop recognition and send ONE complete accumulated turn
      const fullTurn = spokenBufferRef.current.trim();
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      setIsListening(false);
      try { rec.stop(); } catch {}
      if (fullTurn) {
        spokenBufferRef.current = '';
        sendTraineeTurn(fullTurn);
      }
      return;
    }
    spokenBufferRef.current = '';
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      let finals = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finals += `${res[0]?.transcript || ''} `;
        else interim += `${res[0]?.transcript || ''} `;
      }
      const combined = `${finals}${interim}`.replace(/\s+/g, ' ').trim();
      spokenBufferRef.current = finals.trim() || combined;
      if (combined) setTypedInput(combined);
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };
    rec.onerror = (evt) => {
      if (evt?.error === 'no-speech') return;
      recognitionRef.current = null;
      setIsListening(false);
      toast('Microphone error or permission denied. Retry or type your response below.', 'error');
    };
    try {
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
      toast('Listening... Pause if needed, then tap Finish speaking to send one complete turn.');
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      toast('Microphone recognition is already active or unavailable. Try typing below.', 'error');
    }
  };

  const sendTraineeTurn = async (messageText) => {
    const clean = String(messageText || '').trim();
    if (!clean || !activeScenario || awaitingReply) return;

    const currentTranscript = transcriptRef.current || [];
    const currentSec = callSecondsRef.current || 0;
    const traineeEntry = { speaker: 'trainee', text: clean, timestampSec: currentSec };
    const nextTranscript = [...currentTranscript, traineeEntry];
    transcriptRef.current = nextTranscript;
    setTranscript(nextTranscript);
    setTypedInput('');
    setAwaitingReply(true);

    try {
      const res = await api.post('/pitching/reply', {
        scenarioId: activeScenario.id,
        transcript: nextTranscript,
        traineeMessage: clean,
      });
      const replyText = res.data?.reply || 'Understood. Could you tell me more?';
      const clientEntry = { speaker: 'client', text: replyText, timestampSec: callSecondsRef.current + 1 };
      setTranscript((prev) => {
        const updated = [...prev, clientEntry];
        transcriptRef.current = updated;
        return updated;
      });
      speakLine(replyText, activeScenario);
    } catch (err) {
      toast(err.message || 'Failed to get AI client reply', 'error');
    } finally {
      setAwaitingReply(false);
    }
  };

  const endCallAndScore = async () => {
    if (!activeScenario || savingAttempt) return;
    setSavingAttempt(true);
    const recordedSeconds = callSecondsRef.current || callSeconds;
    const latestTranscript = transcriptRef.current?.length ? transcriptRef.current : transcript;
    const finalTranscript = latestTranscript.length > 0 ? latestTranscript : [{ speaker: 'client', text: activeScenario.openingLine, timestampSec: 0 }];

    // Stop recorder cleanly & gather blob if recorded
    let audioBlob = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      audioBlob = await new Promise((resolve) => {
        const rec = mediaRecorderRef.current;
        const origOnStop = rec.onstop;
        rec.onstop = () => {
          if (typeof origOnStop === 'function') origOnStop();
          if (audioChunksRef.current.length > 0) {
            resolve(new Blob(audioChunksRef.current, { type: 'audio/webm' }));
          } else {
            resolve(null);
          }
        };
        rec.stop();
      });
    }
    stopCallMedia();
    setCallActive(false);

    try {
      let uploadedAudioUrl = null;
      if (audioBlob && audioBlob.size > 1000) {
        try {
          const fd = new FormData();
          fd.append('file', audioBlob, `pitch-${Date.now()}.webm`);
          const upRes = await api.post('/pitching/upload', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          uploadedAudioUrl = upRes.data?.url || null;
        } catch {
          toast('Audio upload skipped — scoring your call transcript instead.', 'error');
        }
      }

      const res = await api.post('/pitching/attempts', {
        scenarioId: activeScenario.id,
        traineeSkillLevel: skillLevel,
        audioUrl: uploadedAudioUrl,
        durationSeconds: recordedSeconds,
        transcript: finalTranscript,
      });
      setLastAttempt(res.data);
      setSelectedAuditId(res.data.id);
      toast(`Mock call scored: ${res.data.autoScore}/100 — opening AI Audit Coach`);
      await loadAll();
      setTab('audit');
    } catch (err) {
      toast(err.message || 'Failed to save pitch attempt', 'error');
    } finally {
      setSavingAttempt(false);
    }
  };

  const handleTrainerReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    try {
      await api.patch(`/pitching/attempts/${reviewModal.id}/review`, {
        trainerScore: Number(reviewForm.trainerScore),
        trainerFeedback: reviewForm.trainerFeedback,
      });
      toast('Trainer review saved');
      setReviewModal(null);
      loadAll();
    } catch (err) {
      toast(err.message || 'Failed to save review', 'error');
    }
  };

  const openLeadDrawer = (lead) => {
    setSelectedLead(lead);
    setWbForm({
      outcome: 'POSITIVE',
      notes: '',
      recordingUrl: '',
      screenshotUrls: [],
    });
  };

  const handleWorkbookUpload = async (file, kind) => {
    if (!file) return;
    const setter = kind === 'audio' ? setUploadingAudio : setUploadingShot;
    setter(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/pitching/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.url;
      if (url) {
        if (kind === 'audio') {
          setWbForm((prev) => ({ ...prev, recordingUrl: url }));
        } else {
          setWbForm((prev) => ({ ...prev, screenshotUrls: [...prev.screenshotUrls, url] }));
        }
        toast(`${kind === 'audio' ? 'Recording' : 'Screenshot'} uploaded`);
      }
    } catch (err) {
      toast(err.message || 'Upload failed', 'error');
    } finally {
      setter(false);
    }
  };

  const handleSaveWorkbookLog = async (e) => {
    e.preventDefault();
    if (!selectedLead || savingWb) return;
    setSavingWb(true);
    try {
      await api.post('/pitching/workbook-logs', {
        sandboxLeadId: selectedLead.id,
        outcome: wbForm.outcome,
        notes: wbForm.notes,
        recordingUrl: wbForm.recordingUrl || null,
        screenshotUrls: wbForm.screenshotUrls,
      });
      toast('Workbook practice log saved to isolated sandbox');
      setSelectedLead(null);
      loadAll();
    } catch (err) {
      toast(err.message || 'Failed to save workbook log', 'error');
    } finally {
      setSavingWb(false);
    }
  };

  if (loading) return <Loader label="Loading Pitching Practice..." />;

  const formatDuration = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pitching Practice</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Brand-specific AI mock calls, hidden-script pitching, and isolated Workbook call-logging practice.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-semibold text-teal-800">
            <ShieldCheck className="w-3.5 h-3.5" />
            Sandbox Isolated
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
            Engine: {engineStatus.provider === 'rule_based' ? 'SOP Persona Engine' : engineStatus.provider.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('pitch')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            tab === 'pitch' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          AI Mock Pitching
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            tab === 'audit' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          AI Audit & Visual Feedback
        </button>
        <button
          type="button"
          onClick={() => setTab('workbook')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            tab === 'workbook' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Database className="w-4 h-4" />
          Dummy Leads & Workbook ({leads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audits')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            tab === 'audits' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Headphones className="w-4 h-4" />
          Legacy Call Audits
        </button>
      </div>

      {/* TAB 1: AI MOCK PITCHING */}
      {tab === 'pitch' && (
        <div className="space-y-5">
          {/* Brand Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {BRANDS.map((b) => {
              const active = selectedBrand === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  disabled={callActive}
                  onClick={() => {
                    setSelectedBrand(b.key);
                    const first = scenarios.find((s) => s.brand === b.key);
                    if (first) setActiveScenario(first);
                    setLastAttempt(null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    active
                      ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  } disabled:opacity-60`}
                >
                  <p className="text-sm font-bold text-slate-900">{b.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{b.tag}</p>
                </button>
              );
            })}
          </div>

          {/* Experience / Skill Level Selector for Personalized AI Coaching */}
          <div className="card p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-800">Role / Experience Level (for AI Coaching Coach)</p>
              <p className="text-[11px] text-slate-500">Tailors post-call polite feedback and suggested phrasing to your level.</p>
            </div>
            <select
              value={skillLevel}
              disabled={callActive}
              onChange={(e) => setSkillLevel(e.target.value)}
              className="input text-xs sm:w-56"
            >
              <option value="fresher_bde">Fresher BDE</option>
              <option value="experienced_sales">Experienced Sales Executive</option>
              <option value="field_rep">Field-Visit Rep</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Persona Cards */}
            <div className="lg:col-span-5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                5 AI Client Voice Personas
              </p>
              {brandScenarios.map((sc, idx) => {
                const selected = activeScenario?.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    disabled={callActive}
                    onClick={() => {
                      setActiveScenario(sc);
                      setLastAttempt(null);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-teal-300'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {idx + 1}. {sc.personaLabel}
                      </p>
                    </div>
                    <p className={`text-xs mt-1 ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                      {sc.clientBehavior}
                    </p>
                    <p className={`text-[11px] mt-1.5 font-medium ${selected ? 'text-teal-300' : 'text-teal-700'}`}>
                      Tests: {sc.whatItTests}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live Call & Scoring Console */}
            <div className="lg:col-span-7 space-y-4">
              {activeScenario && (
                <div className="card p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <Badge tone="teal">{activeScenario.brand.replace('_', ' ')}</Badge>
                      <h2 className="text-base font-bold text-slate-900 mt-1.5">
                        {activeScenario.personaLabel}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!callActive ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setSopModalOpen(true)}
                            className="btn-secondary text-xs inline-flex items-center gap-1.5"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Study SOP & Pitch
                          </button>
                          <button
                            type="button"
                            onClick={startCall}
                            className="btn-primary text-xs inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            Start Call
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                            {formatDuration(callSeconds)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVoiceOutputOn((v) => !v)}
                            className="btn-secondary text-xs p-2"
                            title={voiceOutputOn ? 'Mute AI voice' : 'Unmute AI voice'}
                          >
                            {voiceOutputOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={endCallAndScore}
                            disabled={savingAttempt}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            {savingAttempt ? 'Scoring...' : 'End Call & Score'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {!callActive && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      <strong>No script-reading shortcut:</strong> You may study the SOP and reference pitch before clicking <strong>Start Call</strong>. Once the call begins, the reference pitch automatically closes so you practice natural delivery.
                    </div>
                  )}

                  {/* Transcript Area */}
                  <div className="h-64 overflow-y-auto rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                    {transcript.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        <span>Click <strong>Start Call</strong> to begin your interactive mock call with this AI client persona.</span>
                      </div>
                    ) : (
                      transcript.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex ${item.speaker === 'trainee' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                              item.speaker === 'trainee'
                                ? 'bg-teal-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-800'
                            }`}
                          >
                            <p className="text-[10px] opacity-75 font-semibold mb-0.5">
                              {item.speaker === 'trainee' ? 'You (BDE)' : 'AI Client'} • {formatDuration(item.timestampSec || 0)}
                            </p>
                            <p>{item.text}</p>
                          </div>
                        </div>
                      ))
                    )}
                    {awaitingReply && (
                      <p className="text-xs text-slate-400 italic">AI client is responding...</p>
                    )}
                  </div>

                  {/* Active Call Controls */}
                  {callActive && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={typedInput}
                          onChange={(e) => setTypedInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              sendTraineeTurn(typedInput);
                            }
                          }}
                          placeholder="Speak using mic or type your pitch response..."
                          className="input flex-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={toggleVoiceInput}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                            isListening
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                          title={isListening ? 'Tap to finish speaking and send turn' : 'Tap once to start speaking'}
                        >
                          {isListening ? (
                            <>
                              <Mic className="w-3.5 h-3.5 animate-pulse" />
                              Finish speaking
                            </>
                          ) : micActive ? (
                            <Mic className="w-4 h-4 text-teal-600" />
                          ) : (
                            <MicOff className="w-4 h-4 text-slate-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => sendTraineeTurn(typedInput)}
                          disabled={awaitingReply || !typedInput.trim()}
                          className="btn-primary text-xs inline-flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {micActive
                          ? 'Session audio recording is active. Click End Call & Score when done.'
                          : 'Text mode active (no microphone detected). Click End Call & Score when done.'}
                      </p>
                    </div>
                  )}

                  {/* Instant Post-Call Score Card */}
                  {lastAttempt && !callActive && (
                    <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-teal-900">Post-Call AI Skill Score</p>
                        <span className="text-lg font-extrabold text-teal-700">{lastAttempt.autoScore}/100</span>
                      </div>
                      {lastAttempt.branchScore && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div className="bg-white rounded-lg p-2 border border-teal-100">
                            <p className="text-slate-500 text-[10px]">Pitch Delivery</p>
                            <p className="font-bold text-slate-900">{lastAttempt.branchScore.pitchDelivery}/25</p>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-teal-100">
                            <p className="text-slate-500 text-[10px]">Tone Handling</p>
                            <p className="font-bold text-slate-900">{lastAttempt.branchScore.toneHandling}/25</p>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-teal-100">
                            <p className="text-slate-500 text-[10px]">Discovery</p>
                            <p className="font-bold text-slate-900">{lastAttempt.branchScore.requirementCapture}/25</p>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-teal-100">
                            <p className="text-slate-500 text-[10px]">Objection</p>
                            <p className="font-bold text-slate-900">{lastAttempt.branchScore.objectionConversion}/25</p>
                          </div>
                        </div>
                      )}
                      <p className="text-xs text-teal-900">{lastAttempt.aiFeedback}</p>
                      {lastAttempt.audioUrl && (
                        <audio controls src={resolveMediaUrl(lastAttempt.audioUrl)} className="w-full h-9" />
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Recent Attempts & Manager Review */}
              <div className="card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {isStaff ? 'Trainee Pitch Attempts & Manager Review' : 'My Recent Pitch Attempts'}
                </h3>
                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">No pitch attempts recorded yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {attempts.map((a) => (
                      <div key={a.id} className="p-3 rounded-lg border border-slate-200 bg-white space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {a.scenario?.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {a.trainee?.fullName} • {new Date(a.createdAt).toLocaleString()} • {formatDuration(a.durationSeconds || 0)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone="teal">AI: {a.autoScore ?? '—'}/100</Badge>
                            {a.trainerScore !== null && a.trainerScore !== undefined && (
                              <Badge tone="green">Trainer: {a.trainerScore}/100</Badge>
                            )}
                          </div>
                        </div>
                        {a.audioUrl && (
                          <audio controls src={resolveMediaUrl(a.audioUrl)} className="w-full h-8" />
                        )}
                        {a.aiFeedback && <p className="text-xs text-slate-600">{a.aiFeedback}</p>}
                        {a.trainerFeedback && (
                          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-2">
                            <strong>Trainer Remarks:</strong> {a.trainerFeedback}
                          </p>
                        )}
                        {isStaff && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewModal(a);
                              setReviewForm({
                                trainerScore: a.trainerScore ?? a.autoScore ?? 80,
                                trainerFeedback: a.trainerFeedback || '',
                              });
                            }}
                            className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {a.trainerScore !== null ? 'Update Review' : 'Add Trainer Review'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI AUDIT & VISUAL FEEDBACK (V2) */}
      {tab === 'audit' && (() => {
        const currentAuditAttempt =
          attempts.find((a) => a.id === selectedAuditId) ||
          lastAttempt ||
          attempts[0] ||
          null;
        const af = currentAuditAttempt?.auditFeedback || null;
        const sb = af?.skillBreakdownJson || {};
        const radarData = [
          { skill: 'Pitch Clarity', score: sb.clarity ?? 0 },
          { skill: 'Tone & Confidence', score: sb.tone ?? 0 },
          { skill: 'Active Discovery', score: sb.discovery ?? 0 },
          { skill: 'Objection Handling', score: sb.objection_handling ?? 0 },
          { skill: 'Brand / SLA', score: sb.sop_accuracy ?? 0 },
        ];
        const ratio = af?.talkListenRatio || { traineePct: 50, clientPct: 50 };
        const highlights = Array.isArray(af?.timestampedHighlightsJson) ? af.timestampedHighlightsJson : [];
        const strengths = Array.isArray(af?.strengthsJson) ? af.strengthsJson : [];
        const tips = Array.isArray(af?.nextAttemptTipsJson) ? af.nextAttemptTipsJson : [];

        return (
          <div className="space-y-5">
            {!currentAuditAttempt ? (
              <div className="card p-8 text-center space-y-2">
                <Sparkles className="w-8 h-8 text-teal-600 mx-auto" />
                <p className="text-sm font-bold text-slate-900">No AI Audit Report Yet</p>
                <p className="text-xs text-slate-500">
                  Complete any mock call in <strong>AI Mock Pitching</strong> to automatically generate your visual radar scorecard, timestamped highlights, and polite coaching summary.
                </p>
                <button type="button" onClick={() => setTab('pitch')} className="btn-primary text-xs mt-2">
                  Go to AI Mock Pitching
                </button>
              </div>
            ) : (
              <>
                <div className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <Badge tone="teal">{currentAuditAttempt.scenario?.brand?.replace('_', ' ')}</Badge>
                    <h2 className="text-base font-bold text-slate-900 mt-1">
                      {currentAuditAttempt.scenario?.title}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {currentAuditAttempt.trainee?.fullName} • {new Date(currentAuditAttempt.createdAt).toLocaleString()} • Overall Score: <strong>{currentAuditAttempt.autoScore}/100</strong>
                    </p>
                  </div>
                  <select
                    value={currentAuditAttempt.id}
                    onChange={(e) => setSelectedAuditId(e.target.value)}
                    className="input text-xs sm:w-64"
                  >
                    {attempts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.scenario?.personaLabel} — {a.autoScore}/100
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Radar Chart */}
                  <div className="lg:col-span-6 card p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Skill Performance Radar</h3>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={radarData}>
                          <PolarGrid stroke="#e2e8f0" />
                          <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11, fill: '#334155' }} />
                          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                          <Radar name="Score" dataKey="score" stroke="#0d9488" fill="#14b8a6" fillOpacity={0.35} />
                          <RechartsTooltip />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Skill Bars + Talk/Listen Ratio */}
                  <div className="lg:col-span-6 card p-5 space-y-4">
                    <h3 className="text-sm font-bold text-slate-900">Skill Breakdown & Talk-to-Listen Ratio</h3>
                    <div className="space-y-3">
                      {radarData.map((row) => (
                        <div key={row.skill} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700">{row.skill}</span>
                            <span className="font-bold text-slate-900">{row.score}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.score >= 75 ? 'bg-teal-600' : row.score >= 55 ? 'bg-amber-500' : 'bg-rose-500'}`}
                              style={{ width: `${row.score}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600">
                        <span>You spoke: {ratio.traineePct}%</span>
                        <span>AI Client spoke: {ratio.clientPct}%</span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-200 overflow-hidden flex">
                        <div className="bg-teal-600 h-full" style={{ width: `${ratio.traineePct}%` }} />
                        <div className="bg-slate-400 h-full" style={{ width: `${ratio.clientPct}%` }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Polite, Personalized Coaching Card */}
                <div className="card p-5 bg-teal-50/60 border-teal-200 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-700" />
                    <h3 className="text-sm font-bold text-teal-950">Polite AI Coaching Summary</h3>
                  </div>
                  <p className="text-xs text-teal-950 leading-relaxed">
                    {af?.politeFeedbackText || currentAuditAttempt.aiFeedback}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl p-3.5 border border-emerald-200 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase text-emerald-800">What You Did Well</p>
                      <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                        {strengths.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="bg-white rounded-xl p-3.5 border border-amber-200 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase text-amber-800">Gentle Tips for Next Attempt</p>
                      <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                        {tips.map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Timestamped Highlight Timeline */}
                <div className="card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Timestamped Call Highlight Timeline</h3>
                  <div className="space-y-2.5">
                    {highlights.map((h, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          h.type === 'strength'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{h.label}</span>
                          <span className="text-[11px] font-semibold opacity-75">
                            {formatDuration(h.timestampSec || 0)}
                          </span>
                        </div>
                        <p className="italic opacity-90">"{h.quote}"</p>
                        <p className="opacity-90">{h.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* TAB 3: DUMMY LEADS & WORKBOOK PRACTICE */}
      {tab === 'workbook' && (
        <div className="space-y-5">
          <div className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Sector-Selectable Dummy Leads (Sandbox)</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Some leads intentionally have blank optional fields — preserve and log them accurately rather than skipping or deleting.
              </p>
            </div>
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              className="input text-xs sm:w-56"
            >
              <option value="ALL">All Sectors ({leads.length})</option>
              {sectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec} ({leads.filter((l) => l.sector === sec).length})
                </option>
              ))}
            </select>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Company</th>
                    <th className="px-4 py-3 font-semibold">Sector</th>
                    <th className="px-4 py-3 font-semibold">Phone</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">Logs</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {lead.companyName}
                        {lead.notesHint && (
                          <p className="text-[11px] font-normal text-slate-400 mt-0.5">{lead.notesHint}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{lead.sector}</td>
                      <td className="px-4 py-3">
                        {lead.phoneNumber ? (
                          <span className="text-slate-700">{lead.phoneNumber}</span>
                        ) : (
                          <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[10px] font-medium">
                            Blank — preserve
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {lead.location ? (
                          <span className="text-slate-700">{lead.location}</span>
                        ) : (
                          <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[10px] font-medium">
                            Blank
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {lead.source ? (
                          <span className="text-slate-700">{lead.source}</span>
                        ) : (
                          <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[10px] font-medium">
                            Blank
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={lead.logs?.length > 0 ? 'green' : 'slate'}>
                          {lead.logs?.length || 0} logged
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openLeadDrawer(lead)}
                          className="btn-secondary text-xs inline-flex items-center gap-1"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          Log Call
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Workbook Practice Logs */}
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {isStaff ? 'Submitted Workbook Practice Logs (Isolated)' : 'My Workbook Practice Logs'}
            </h3>
            {workbookLogs.length === 0 ? (
              <p className="text-xs text-slate-500">Click any dummy lead above and submit a practice Workbook log.</p>
            ) : (
              <div className="space-y-2.5">
                {workbookLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-lg border border-slate-200 bg-white space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">
                        {log.sandboxLead?.companyName} <span className="font-normal text-slate-500">({log.sandboxLead?.sector})</span>
                      </p>
                      <Badge tone="teal">{OUTCOME_LABELS[log.outcome] || log.outcome}</Badge>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Logged by {log.trainee?.fullName} • {new Date(log.submittedAt).toLocaleString()}
                    </p>
                    {log.notes && <p className="text-slate-700">{log.notes}</p>}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {log.recordingUrl && (
                        <a
                          href={resolveMediaUrl(log.recordingUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 font-medium hover:underline"
                        >
                          <Play className="w-3 h-3" />
                          Call Recording
                        </a>
                      )}
                      {Array.isArray(log.screenshotUrls) &&
                        log.screenshotUrls.map((u, idx) => (
                          <a
                            key={idx}
                            href={resolveMediaUrl(u)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-slate-700 font-medium hover:underline"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Screenshot #{idx + 1}
                          </a>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LEGACY CALL AUDIT REVIEWS */}
      {tab === 'audits' && <CallAuditsPage />}

      {/* Pre-Call SOP & Reference Pitch Modal (Auto-closed on Start Call) */}
      {sopModalOpen && activeScenario && !callActive && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone="teal">{activeScenario.brand.replace('_', ' ')}</Badge>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  Pre-Call SOP & Reference Pitch
                </h3>
                <p className="text-xs text-slate-500">
                  Study this before starting. It automatically closes when you click Start Call.
                </p>
              </div>
              <button type="button" onClick={() => setSopModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-600">SOP, Pricing & SLA Logic</p>
              <p className="text-xs text-slate-800 leading-relaxed">{activeScenario.sopReference}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 space-y-1">
              <p className="text-[11px] font-bold uppercase text-teal-800">Hidden Reference Ideal Pitch (Learning Aid Only)</p>
              <p className="text-xs text-teal-900 whitespace-pre-line leading-relaxed">{activeScenario.hiddenIdealPitch}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSopModalOpen(false)} className="btn-secondary text-xs">
                Close
              </button>
              <button type="button" onClick={startCall} className="btn-primary text-xs inline-flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5" />
                Close & Start Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workbook Side Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 overflow-y-auto shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone="slate">{selectedLead.sector}</Badge>
                <h3 className="text-base font-bold text-slate-900 mt-1">{selectedLead.companyName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedLead.phoneNumber || 'Phone blank'} • {selectedLead.location || 'Location blank'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedLead(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-[11px] text-teal-900 inline-flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Saved strictly to the isolated <strong>practice sandbox</strong> (<code>isPractice = true</code>).</span>
            </div>

            <form onSubmit={handleSaveWorkbookLog} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Call Outcome / Disposition</label>
                <select
                  value={wbForm.outcome}
                  onChange={(e) => setWbForm({ ...wbForm, outcome: e.target.value })}
                  className="input w-full text-xs"
                >
                  {Object.entries(OUTCOME_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes & Captured Requirement Details</label>
                <textarea
                  rows={4}
                  required
                  value={wbForm.notes}
                  onChange={(e) => setWbForm({ ...wbForm, notes: e.target.value })}
                  placeholder="Document what the client said, missing fields observed, pricing discussed, or callback slot..."
                  className="input w-full text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Call Recording URL or Audio Upload</label>
                <input
                  type="text"
                  value={wbForm.recordingUrl}
                  onChange={(e) => setWbForm({ ...wbForm, recordingUrl: e.target.value })}
                  placeholder="Paste recording link or upload below..."
                  className="input w-full text-xs mb-2"
                />
                <label className="btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingAudio ? 'Uploading...' : 'Upload Audio'}
                  <input
                    type="file"
                    accept="audio/*,.webm,.mp3,.wav,.m4a"
                    className="hidden"
                    onChange={(e) => handleWorkbookUpload(e.target.files?.[0], 'audio')}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Screenshot Proof (e.g. WhatsApp follow-up)
                </label>
                <label className="btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingShot ? 'Uploading...' : 'Upload Screenshot'}
                  <input
                    type="file"
                    accept="image/*,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => handleWorkbookUpload(e.target.files?.[0], 'screenshot')}
                  />
                </label>
                {wbForm.screenshotUrls.length > 0 && (
                  <p className="text-[11px] text-emerald-700 mt-1.5">
                    {wbForm.screenshotUrls.length} screenshot(s) attached
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSelectedLead(null)} className="btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={savingWb} className="btn-primary text-xs">
                  {savingWb ? 'Saving...' : 'Save Workbook Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manager Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleTrainerReview} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Trainer Evaluation & Probation Remarks</h3>
            <p className="text-xs text-slate-500">
              {reviewModal.trainee?.fullName} — {reviewModal.scenario?.title}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trainer Score (0–100)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={reviewForm.trainerScore}
                onChange={(e) => setReviewForm({ ...reviewForm, trainerScore: e.target.value })}
                className="input w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Probation & Coaching Feedback</label>
              <textarea
                rows={4}
                required
                value={reviewForm.trainerFeedback}
                onChange={(e) => setReviewForm({ ...reviewForm, trainerFeedback: e.target.value })}
                placeholder="Note tone control, script naturalness, discovery accuracy..."
                className="input w-full text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary text-xs">
                Save Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
