import { useEffect, useState } from 'react';
import { Plus, Search, UserCheck, Building2, Download, Eye, EyeOff, Pencil, Trash2, FileText, Award } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';
import { Badge } from '../components/Badge';

const ONBOARDING_OPTIONS = [
  'NOT_STARTED',
  'TRAINING_IN_PROGRESS',
  'PRACTICE_IN_PROGRESS',
  'ASSESSMENT_PENDING',
  'UNDER_REVIEW',
  'RETRAINING_REQUIRED',
  'READY_FOR_ONBOARDING',
  'ONBOARDING_APPROVED',
  'REJECTED',
];

export function EmployeesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user.role === 'SUPER_ADMIN';
  const canManage = ['SUPER_ADMIN', 'HR'].includes(user.role);
  const canUpdateOnboarding = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);

  const [users, setUsers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [onboardingFilter, setOnboardingFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const [showCreate, setShowCreate] = useState(false);
  const [showInitialPassword, setShowInitialPassword] = useState(false);
  const [createForm, setCreateForm] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    password: '',
    sendInvite: true,
    role: 'TRAINEE',
    departmentId: '',
    specialization: '',
    reportingManager: '',
  });
  const [formError, setFormError] = useState('');

  const [allocModal, setAllocModal] = useState(null);
  const [allocDeptId, setAllocDeptId] = useState('');
  const [allocTrainerId, setAllocTrainerId] = useState('');

  const [onboardModal, setOnboardModal] = useState(null);
  const [onboardStatus, setOnboardStatus] = useState('ONBOARDING_APPROVED');
  const [onboardNotes, setOnboardNotes] = useState('');

  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({ fullName: '', phone: '', role: 'TRAINEE', accountStatus: 'ACTIVE' });
  const [profileModal, setProfileModal] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const load = async (targetPage = page, silent = false) => {
    if (!silent) setLoading(true);
    const params = new URLSearchParams();
    params.set('page', String(targetPage));
    params.set('limit', '15');
    if (search) params.set('search', search);
    if (roleFilter) params.set('role', roleFilter);
    if (deptFilter) params.set('departmentId', deptFilter);
    if (onboardingFilter) params.set('onboardingStatus', onboardingFilter);

    try {
      const reqs = [api.get(`/users?${params.toString()}`), api.get('/departments')];
      if (canManage) reqs.push(api.get('/users?role=TRAINER_MANAGER&limit=100'));
      const [uRes, dRes, tRes] = await Promise.all(reqs);
      setUsers(uRes.data);
      setPagination(uRes.pagination || { total: uRes.data.length, totalPages: 1 });
      setDepartments(dRes.data);
      if (tRes) setTrainers(tRes.data);
    } catch (err) {
      if (!silent) toast(err.message || 'Failed to load employees', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [roleFilter, deptFilter, onboardingFilter, page]);

  useEffect(() => {
    const onSync = () => load(page, true);
    window.addEventListener('app:sync', onSync);
    return () => window.removeEventListener('app:sync', onSync);
  }, [page, roleFilter, deptFilter, onboardingFilter, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const payload = {
        ...createForm,
        departmentId: createForm.departmentId || null,
        specialization: createForm.specialization || null,
        reportingManager: createForm.reportingManager || null,
        ...(createForm.sendInvite ? { password: undefined } : {}),
      };
      const res = await api.post('/users', payload);
      if (res.inviteToken) {
        toast(`Employee invited! One-time invite token: ${res.inviteToken}`);
      } else {
        toast('Employee created successfully');
      }
      setShowCreate(false);
      setCreateForm({
        employeeCode: '',
        fullName: '',
        email: '',
        password: '',
        sendInvite: true,
        role: 'TRAINEE',
        departmentId: '',
        specialization: '',
        reportingManager: '',
      });
      load(1);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/users/${allocModal.id}/allocate-department`, {
        departmentId: allocDeptId,
        trainerId: allocTrainerId || null,
      });
      toast('Department & trainer allocated');
      setAllocModal(null);
      load(page);
    } catch (err) {
      toast(err.message || 'Allocation failed', 'error');
    }
  };

  const handleOnboarding = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/users/${onboardModal.id}/onboarding`, {
        onboardingStatus: onboardStatus,
        onboardingNotes: onboardNotes,
      });
      toast('Onboarding status updated');
      setOnboardModal(null);
      load(page);
    } catch (err) {
      toast(err.message || 'Failed to update onboarding status', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.get('/users/export/csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'employees.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('Employees CSV exported');
    } catch (err) {
      toast(err.message || 'Export failed', 'error');
    }
  };

  const openProfile = async (u) => {
    setProfileLoading(true);
    setProfileModal({ fullName: u.fullName, employeeCode: u.employeeCode });
    try {
      const res = await api.get(`/users/${u.id}`);
      setProfileModal(res.data);
    } catch (err) {
      toast(err.message || 'Failed to load profile', 'error');
      setProfileModal(null);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/users/${editModal.id}`, {
        fullName: editForm.fullName,
        phone: editForm.phone || null,
        role: editForm.role,
        accountStatus: editForm.accountStatus,
      });
      toast('Employee updated');
      setEditModal(null);
      load(page);
    } catch (err) {
      toast(err.message || 'Failed to update employee', 'error');
    }
  };

  const handleIssueCertificate = async (u) => {
    try {
      const res = await api.post(`/tech/certificates/issue/${u.id}`, {});
      toast(`Certificate issued: ${res.data.certificateCode}`);
    } catch (err) {
      toast(err.message || 'Failed to issue certificate', 'error');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user "${u.fullName}" (${u.employeeCode})? This cannot be undone.`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      toast('User deleted');
      load(page);
    } catch (err) {
      toast(err.message || 'Failed to delete user', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Employees & Onboarding</h1>
          <p className="text-xs text-slate-500">Manage employees, allocate departments, and grant final onboarding approval.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {canManage && (
            <button
              onClick={() => setShowCreate((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Employee
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(1)}
            placeholder="Search name, email, or code (Enter)..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md"
          />
        </div>
        <select value={roleFilter} onChange={(e) => { setPage(1); setRoleFilter(e.target.value); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md">
          <option value="">All Roles</option>
          <option value="TRAINEE">Trainee</option>
          <option value="TRAINER_MANAGER">Trainer / Manager</option>
          <option value="HR">HR</option>
          <option value="SUPER_ADMIN">Super Admin</option>
        </select>
        <select value={deptFilter} onChange={(e) => { setPage(1); setDeptFilter(e.target.value); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md">
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={onboardingFilter} onChange={(e) => { setPage(1); setOnboardingFilter(e.target.value); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md">
          <option value="">All Onboarding</option>
          {ONBOARDING_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <button onClick={() => load(1)} className="px-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium">
          Apply
        </button>
      </div>

      {showCreate && canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">New Employee</h2>
          {formError && <p className="text-xs text-rose-600">{formError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Employee Code (e.g. AE-010)" value={createForm.employeeCode} onChange={(e) => setCreateForm({ ...createForm, employeeCode: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input required placeholder="Full Name" value={createForm.fullName} onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <input required type="email" placeholder="Work Email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <div className="relative">
              <input required={!createForm.sendInvite} disabled={createForm.sendInvite} type={showInitialPassword ? 'text' : 'password'} placeholder={createForm.sendInvite ? 'Set by employee via invite' : 'Initial Password'} value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="w-full pl-3 pr-8 py-1.5 text-xs border border-slate-300 rounded-md disabled:bg-slate-50" />
              <button
                type="button"
                onClick={() => setShowInitialPassword((s) => !s)}
                aria-label={showInitialPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-700"
              >
                {showInitialPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="TRAINEE">Trainee</option>
              <option value="TRAINER_MANAGER">Trainer / Manager</option>
              <option value="HR">HR</option>
              {user.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
            </select>
            <select value={createForm.departmentId} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={createForm.specialization} onChange={(e) => setCreateForm({ ...createForm, specialization: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
              <option value="">Specialization (Tech only)</option>
              <option value="FRONTEND_DEVELOPER">Frontend Developer</option>
              <option value="BACKEND_DEVELOPER">Backend Developer</option>
              <option value="FULL_STACK_DEVELOPER">Full Stack Developer</option>
              <option value="UI_UX_DESIGNER">UI/UX Designer</option>
              <option value="SOFTWARE_TESTER">Software Tester</option>
              <option value="DATA_ANALYST">Data Analyst</option>
              <option value="AI_ML_DEVELOPER">AI/ML Developer</option>
              <option value="AI_AUTOMATION_ENGINEER">AI Automation Engineer</option>
              <option value="DEVOPS_ENGINEER">DevOps Engineer</option>
              <option value="OTHER">Other</option>
            </select>
            <input placeholder="Reporting Manager (optional)" value={createForm.reportingManager} onChange={(e) => setCreateForm({ ...createForm, reportingManager: e.target.value })} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 px-1">
              <input type="checkbox" checked={createForm.sendInvite} onChange={(e) => setCreateForm({ ...createForm, sendInvite: e.target.checked })} className="accent-teal-600" />
              Send secure invite token (recommended)
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Create Employee</button>
          </div>
        </form>
      )}

      {loading ? (
        <Loader label="Loading employees..." />
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Employee</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Department</th>
                  <th className="px-4 py-2.5 font-medium">Account</th>
                  <th className="px-4 py-2.5 font-medium">Onboarding</th>
                  {canUpdateOnboarding && <th className="px-4 py-2.5 font-medium text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-slate-500">{u.employeeCode} · {u.email}</p>
                    </td>
                    <td className="px-4 py-3"><Badge value={u.role} /></td>
                    <td className="px-4 py-3 text-slate-700">{u.department?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3"><Badge value={u.accountStatus} /></td>
                    <td className="px-4 py-3"><Badge value={u.onboardingStatus} /></td>
                    {canUpdateOnboarding && (
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => openProfile(u)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                        >
                          <FileText className="h-3 w-3" />
                          Profile
                        </button>
                        {canManage && (
                          <>
                            <button
                              onClick={() => {
                                setEditModal(u);
                                setEditForm({
                                  fullName: u.fullName,
                                  phone: u.phone || '',
                                  role: u.role,
                                  accountStatus: u.accountStatus,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                setAllocModal(u);
                                setAllocDeptId(u.departmentId || (departments[0]?.id ?? ''));
                                setAllocTrainerId(u.trainerId || '');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Building2 className="h-3 w-3" />
                              Allocate
                            </button>
                          </>
                        )}
                        {u.role === 'TRAINEE' && (
                          <button
                            onClick={() => {
                              setOnboardModal(u);
                              setOnboardStatus(
                                !isSuperAdmin && ['ONBOARDING_APPROVED', 'REJECTED'].includes(u.onboardingStatus)
                                  ? 'READY_FOR_ONBOARDING'
                                  : u.onboardingStatus
                              );
                              setOnboardNotes(u.onboardingNotes || '');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-teal-50 border border-teal-200 hover:bg-teal-100 text-teal-800"
                          >
                            <UserCheck className="h-3 w-3" />
                            {isSuperAdmin ? 'PO Pass / Fail' : 'Review Status'}
                          </button>
                        )}
                        {canManage && u.onboardingStatus === 'ONBOARDING_APPROVED' && u.role === 'TRAINEE' && (
                          <button
                            onClick={() => handleIssueCertificate(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
                          >
                            <Award className="h-3 w-3" />
                            Certificate
                          </button>
                        )}
                        {user.role === 'SUPER_ADMIN' && u.id !== user.id && (
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 hover:bg-rose-50 text-rose-700"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Showing {users.length} of {pagination.total} employees</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 border border-slate-200 rounded bg-white disabled:opacity-50">Prev</button>
              <span>Page {page} of {Math.max(1, pagination.totalPages)}</span>
              <button disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 border border-slate-200 rounded bg-white disabled:opacity-50">Next</button>
            </div>
          </div>
        </>
      )}

      {/* Allocate Department Modal */}
      {allocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleAllocate} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Allocate Department — {allocModal.fullName}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <select required value={allocDeptId} onChange={(e) => setAllocDeptId(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Trainer</label>
                <select value={allocTrainerId} onChange={(e) => setAllocTrainerId(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                  <option value="">None</option>
                  {trainers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAllocModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Save Allocation</button>
            </div>
          </form>
        </div>
      )}

      {/* Onboarding Approval Modal */}
      {onboardModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleOnboarding} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Onboarding Decision — {onboardModal.fullName}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select value={onboardStatus} onChange={(e) => setOnboardStatus(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                  {ONBOARDING_OPTIONS.filter(
                    (opt) => isSuperAdmin || !['ONBOARDING_APPROVED', 'REJECTED'].includes(opt)
                  ).map((opt) => (
                    <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Approval Notes</label>
                <textarea rows={3} value={onboardNotes} onChange={(e) => setOnboardNotes(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" placeholder="Optional notes..." />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOnboardModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-teal-600 text-white rounded-md hover:bg-teal-700">Confirm Decision</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleEditUser} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Edit Employee — {editModal.employeeCode}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md" placeholder="Optional" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                    <option value="TRAINEE">Trainee</option>
                    <option value="TRAINER_MANAGER">Trainer / Manager</option>
                    <option value="HR">HR</option>
                    {user.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
                  <select value={editForm.accountStatus} onChange={(e) => setEditForm({ ...editForm, accountStatus: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md">
                    <option value="ACTIVE">Active</option>
                    <option value="INVITED">Invited</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditModal(null)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">Cancel</button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Trainee Profile & Status History Modal */}
      {profileModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {profileModal.fullName} <span className="text-slate-400">({profileModal.employeeCode})</span>
                </h3>
                {profileModal.email && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {profileModal.email} · {profileModal.department?.name || 'Unassigned'}
                  </p>
                )}
              </div>
              <button type="button" onClick={() => setProfileModal(null)} className="text-xs text-slate-500 hover:text-slate-900">Close</button>
            </div>

            {profileLoading ? (
              <Loader label="Loading trainee profile..." />
            ) : (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Status</p>
                    <div className="mt-1"><Badge value={profileModal.onboardingStatus} /></div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Modules Done</p>
                    <p className="font-semibold text-slate-900 mt-1">
                      {(profileModal.moduleProgress || []).filter((m) => m.completed).length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Attempts</p>
                    <p className="font-semibold text-slate-900 mt-1">{(profileModal.assessmentAttempts || []).length}</p>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Practice Subs</p>
                    <p className="font-semibold text-slate-900 mt-1">
                      {(profileModal.callAuditSubmissions || []).length + (profileModal.mockSalesSubmissions || []).length}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-800 mb-2">Status History</h4>
                  {(profileModal.statusHistory || []).length === 0 ? (
                    <p className="text-slate-500">No status changes recorded.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {profileModal.statusHistory.map((h) => (
                        <div key={h.id} className="p-2 rounded border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-medium text-slate-900">{h.toStatus.replace(/_/g, ' ')}</span>
                            {h.reason && <span className="text-slate-600"> — {h.reason}</span>}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {h.changedBy?.fullName || 'System'} · {new Date(h.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
