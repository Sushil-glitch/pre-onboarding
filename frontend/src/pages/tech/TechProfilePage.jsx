import { useEffect, useState } from 'react';
import { Save, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Loader } from '../../components/Loader';

const splitCsv = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);
const joinCsv = (arr) => (Array.isArray(arr) ? arr.join(', ') : '');

export function TechProfilePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completion, setCompletion] = useState(0);
  const [form, setForm] = useState({
    qualification: '',
    institution: '',
    branch: '',
    graduationYear: '',
    previousExperience: '',
    internshipExperience: '',
    programmingLanguages: '',
    frontendFrameworks: '',
    backendFrameworks: '',
    databaseKnowledge: '',
    developmentTools: '',
    cloudPlatforms: '',
    versionControl: '',
    testingTools: '',
    aiTools: '',
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
    resumeUrl: '',
  });
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState({ name: '', level: 'Intermediate' });

  useEffect(() => {
    api
      .get('/tech/technical-profiles/me')
      .then((res) => {
        const p = res.data;
        if (p) {
          setCompletion(p.completionPercent || 0);
          setForm({
            qualification: p.qualification || '',
            institution: p.institution || '',
            branch: p.branch || '',
            graduationYear: p.graduationYear || '',
            previousExperience: p.previousExperience || '',
            internshipExperience: p.internshipExperience || '',
            programmingLanguages: joinCsv(p.programmingLanguages),
            frontendFrameworks: joinCsv(p.frontendFrameworks),
            backendFrameworks: joinCsv(p.backendFrameworks),
            databaseKnowledge: joinCsv(p.databaseKnowledge),
            developmentTools: joinCsv(p.developmentTools),
            cloudPlatforms: joinCsv(p.cloudPlatforms),
            versionControl: p.versionControl || '',
            testingTools: joinCsv(p.testingTools),
            aiTools: joinCsv(p.aiTools),
            githubUrl: p.githubUrl || '',
            linkedinUrl: p.linkedinUrl || '',
            portfolioUrl: p.portfolioUrl || '',
            resumeUrl: p.resumeUrl || '',
          });
          setSkills(Array.isArray(p.skills) ? p.skills : []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        qualification: form.qualification || null,
        institution: form.institution || null,
        branch: form.branch || null,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : null,
        previousExperience: form.previousExperience || null,
        internshipExperience: form.internshipExperience || null,
        programmingLanguages: splitCsv(form.programmingLanguages),
        frontendFrameworks: splitCsv(form.frontendFrameworks),
        backendFrameworks: splitCsv(form.backendFrameworks),
        databaseKnowledge: splitCsv(form.databaseKnowledge),
        developmentTools: splitCsv(form.developmentTools),
        cloudPlatforms: splitCsv(form.cloudPlatforms),
        versionControl: form.versionControl || null,
        testingTools: splitCsv(form.testingTools),
        aiTools: splitCsv(form.aiTools),
        skills,
        githubUrl: form.githubUrl || '',
        linkedinUrl: form.linkedinUrl || '',
        portfolioUrl: form.portfolioUrl || '',
        resumeUrl: form.resumeUrl || null,
      };
      const res = await api.put('/tech/technical-profiles/me', payload);
      setCompletion(res.data.completionPercent || 0);
      toast('Technical profile saved');
    } catch (err) {
      toast(err.message || 'Failed to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading technical profile..." />;

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Technical Profile</h1>
          <p className="text-xs text-slate-500">
            {user.fullName} · {user.specialization ? user.specialization.replace(/_/g, ' ') : 'Technology'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded">
            Completion: {completion}%
          </span>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md disabled:opacity-50">
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </div>

      {/* Education */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Educational Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input placeholder="Qualification (e.g. B.Tech)" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Institution" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Branch / Major" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input type="number" placeholder="Graduation Year" value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <textarea rows={2} placeholder="Previous Experience (optional)" value={form.previousExperience} onChange={(e) => setForm({ ...form, previousExperience: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <textarea rows={2} placeholder="Internship Experience (optional)" value={form.internshipExperience} onChange={(e) => setForm({ ...form, internshipExperience: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
        </div>
      </div>

      {/* Technical Stack */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Technical Stack (comma-separated)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input placeholder="Programming Languages (e.g. JavaScript, Python)" value={form.programmingLanguages} onChange={(e) => setForm({ ...form, programmingLanguages: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Frontend Frameworks (e.g. React, Next.js)" value={form.frontendFrameworks} onChange={(e) => setForm({ ...form, frontendFrameworks: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Backend Frameworks (e.g. Express, FastAPI)" value={form.backendFrameworks} onChange={(e) => setForm({ ...form, backendFrameworks: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Databases (e.g. PostgreSQL, MongoDB)" value={form.databaseKnowledge} onChange={(e) => setForm({ ...form, databaseKnowledge: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Development Tools (e.g. VS Code, Postman)" value={form.developmentTools} onChange={(e) => setForm({ ...form, developmentTools: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Cloud Platforms (e.g. Vercel, Render, AWS)" value={form.cloudPlatforms} onChange={(e) => setForm({ ...form, cloudPlatforms: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Version Control (e.g. Git & GitHub)" value={form.versionControl} onChange={(e) => setForm({ ...form, versionControl: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Testing Tools (e.g. Playwright, Jest)" value={form.testingTools} onChange={(e) => setForm({ ...form, testingTools: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
        </div>
        <input placeholder="AI Development Tools (e.g. ChatGPT, Claude, Copilot, Gemini)" value={form.aiTools} onChange={(e) => setForm({ ...form, aiTools: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
      </div>

      {/* Skills Proficiency */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Skill Proficiency</h2>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Skill name" value={newSkill.name} onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })} className="flex-1 min-w-[160px] px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <select value={newSkill.level} onChange={(e) => setNewSkill({ ...newSkill, level: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
            <option value="Expert">Expert</option>
          </select>
          <button
            type="button"
            onClick={() => {
              if (!newSkill.name.trim()) return;
              setSkills((prev) => [...prev, { name: newSkill.name.trim(), level: newSkill.level }]);
              setNewSkill({ name: '', level: 'Intermediate' });
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 rounded-md"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {skills.map((s, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-xs text-slate-800">
              <strong>{s.name}</strong> · {s.level}
              <button type="button" onClick={() => setSkills(skills.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Links */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Professional Links</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type="url" placeholder="GitHub URL (https://github.com/...)" value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input type="url" placeholder="LinkedIn URL" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input type="url" placeholder="Portfolio URL" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Resume URL or Drive Link" value={form.resumeUrl} onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
        </div>
      </div>
    </form>
  );
}
