import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Edit3,
  MailCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';

const STATUS_TABS = ['ALL', 'PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'INVITED'];
const ROLES = [
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'HR', label: 'HR' },
  { value: 'TRAINER_MANAGER', label: 'Trainer / Manager' },
  { value: 'TRAINEE', label: 'Trainee' },
];
const SPECIALIZATIONS = [
  '',
  'FRONTEND_DEVELOPER',
  'BACKEND_DEVELOPER',
  'FULL_STACK_DEVELOPER',
  'UI_UX_DESIGNER',
  'SOFTWARE_TESTER',
  'DATA_ANALYST',
  'AI_ML_DEVELOPER',
  'AI_AUTOMATION_ENGINEER',
  'DEVOPS_ENGINEER',
  'OTHER',
];

function StatusBadge({ status }) {
  const styles = {
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    ACTIVE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
    SUSPENDED: 'bg-red-50 text-red-800 border-red-200',
    INVITED: 'bg-sky-50 text-sky-800 border-sky-200',
    INACTIVE: 'bg-slate-100 text-slate-700 border-slate-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-full ${styles[status] || styles.INACTIVE}`}>
      {status}
    </span>
  );
}

export function UserManagementPage() {
  const { toast } = useToast();
  const [summary, setSummary] = useState({ total: 0, pending: 0, active: 0, rejected: 0, suspended: 0 });
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [approveTarget, setApproveTarget] = useState(null);
  const [approveForm, setApproveForm] = useState({ role: 'TRAINEE', departmentId: '', specialization: '', employeeCode: '' });
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ role: 'TRAINEE', departmentId: '', specialization: '' });
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter !== 'ALL') params.set('accountStatus', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const [sumRes, userRes, deptRes] = await Promise.all([
        api.get('/users/summary'),
        api.get(`/users?${params.toString()}`),
        api.get('/departments'),
      ]);
      setSummary(sumRes.data || {});
      const list = Array.isArray(userRes.data) ? userRes.data : userRes.data?.users || [];
      setUsers(list);
      const pag = userRes.pagination || userRes.data?.pagination;
      setTotalPages(pag?.pages || 1);
      setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
    } catch (err) {
      toast(err.message || 'Failed to load user management data', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (e) => {
    e.preventDefault();
    if (!approveTarget) return;
    setBusy(true);
    try {
      await api.post(`/users/${approveTarget.id}/approve`, {
        role: approveForm.role,
        departmentId: approveForm.departmentId || null,
        specialization: approveForm.specialization || null,
        ...(approveForm.employeeCode.trim() ? { employeeCode: approveForm.employeeCode.trim() } : {}),
      });
      toast(`${approveTarget.fullName} approved and activated`, 'success');
      setApproveTarget(null);
      loadData();
    } catch (err) {
      toast(err.message || 'Approval failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await api.post(`/users/${rejectTarget.id}/reject`, { reason: rejectReason.trim() });
      toast(`${rejectTarget.fullName} rejected`, 'success');
      setRejectTarget(null);
      setRejectReason('');
      loadData();
    } catch (err) {
      toast(err.message || 'Rejection failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSuspend = async (u) => {
    if (!window.confirm(`Suspend ${u.fullName} and invalidate their active sessions?`)) return;
    try {
      await api.post(`/users/${u.id}/suspend`, {});
      toast(`${u.fullName} suspended`, 'success');
      loadData();
    } catch (err) {
      toast(err.message || 'Suspend failed', 'error');
    }
  };

  const handleReactivate = async (u) => {
    try {
      await api.post(`/users/${u.id}/reactivate`, {});
      toast(`${u.fullName} reactivated`, 'success');
      loadData();
    } catch (err) {
      toast(err.message || 'Reactivate failed', 'error');
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      await api.patch(`/users/${editTarget.id}`, {
        role: editForm.role,
        departmentId: editForm.departmentId || null,
        specialization: editForm.specialization || null,
      });
      toast(`Updated role/department for ${editTarget.fullName} (old sessions invalidated)`, 'success');
      setEditTarget(null);
      loadData();
    } catch (err) {
      toast(err.message || 'Update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    { label: 'Total Users', value: summary.total || 0, icon: Users, tone: 'text-slate-900' },
    { label: 'Pending Approval', value: summary.pending || 0, icon: Clock, tone: 'text-amber-700' },
    { label: 'Active Accounts', value: summary.active || 0, icon: UserCheck, tone: 'text-emerald-700' },
    { label: 'Rejected', value: summary.rejected || 0, icon: UserX, tone: 'text-rose-700' },
    { label: 'Suspended', value: summary.suspended || 0, icon: ShieldAlert, tone: 'text-red-700' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">User Management &amp; Approvals</h1>
        <p className="text-sm text-slate-500">
          Review self-registered accounts, assign roles and departments, and manage account access.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className={`text-2xl font-semibold mt-1 ${c.tone}`}>{c.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab}
              {tab === 'PENDING' && summary.pending > 0 ? ` (${summary.pending})` : ''}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, code..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center">
            <Loader label="Loading users..." />
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center space-y-1">
            <Users className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">No users found</p>
            <p className="text-xs text-slate-500">
              {statusFilter === 'PENDING'
                ? 'There are no pending registration requests right now.'
                : 'Try changing the status filter or search query.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department / Track</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 flex items-center gap-1.5">
                        <span>{u.fullName}</span>
                        {u.emailVerified && <MailCheck className="h-3.5 w-3.5 text-emerald-600" title="Email verified" />}
                      </div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                      {u.phone && <div className="text-[11px] text-slate-400">{u.phone}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {u.role || <span className="text-slate-400 italic">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.department?.name || (['SUPER_ADMIN', 'HR'].includes(u.role) ? 'ALL' : <span className="text-slate-400 italic">Unassigned</span>)}
                      {u.specialization && (
                        <div className="text-[11px] text-slate-400">{u.specialization.replace(/_/g, ' ')}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.accountStatus} />
                      {u.accountStatus === 'REJECTED' && u.rejectionReason && (
                        <div className="text-[11px] text-rose-600 mt-1 max-w-xs truncate" title={u.rejectionReason}>
                          {u.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(u.registeredAt || u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(u.accountStatus === 'PENDING' || u.accountStatus === 'REJECTED') && (
                          <button
                            type="button"
                            onClick={() => {
                              setApproveTarget(u);
                              setApproveForm({
                                role: u.role || 'TRAINEE',
                                departmentId: u.departmentId || '',
                                specialization: u.specialization || '',
                                employeeCode: u.employeeCode?.startsWith('REG-') ? '' : u.employeeCode || '',
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                        {u.accountStatus === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(u);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        )}
                        {u.accountStatus === 'ACTIVE' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditTarget(u);
                                setEditForm({
                                  role: u.role || 'TRAINEE',
                                  departmentId: u.departmentId || '',
                                  specialization: u.specialization || '',
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded"
                              title="Edit role & department"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSuspend(u)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded"
                              title="Suspend account"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Suspend
                            </button>
                          </>
                        )}
                        {(u.accountStatus === 'SUSPENDED' || u.accountStatus === 'INACTIVE') && (
                          <button
                            type="button"
                            onClick={() => handleReactivate(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Approve Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleApprove} className="bg-white border border-slate-200 rounded-lg p-5 w-full max-w-md space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Approve &amp; Activate — {approveTarget.fullName}</h2>
            <p className="text-xs text-slate-500">{approveTarget.email}</p>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assign Role</label>
              <select
                required
                value={approveForm.role}
                onChange={(e) => setApproveForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department / Track {['TRAINEE', 'TRAINER_MANAGER'].includes(approveForm.role) ? '(Required)' : '(Optional)'}
              </label>
              <select
                required={['TRAINEE', 'TRAINER_MANAGER'].includes(approveForm.role)}
                value={approveForm.departmentId}
                onChange={(e) => setApproveForm((f) => ({ ...f, departmentId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">{['SUPER_ADMIN', 'HR'].includes(approveForm.role) ? 'All Departments' : 'Select Department...'}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Technical Specialization (Optional)</label>
              <select
                value={approveForm.specialization}
                onChange={(e) => setApproveForm((f) => ({ ...f, specialization: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {SPECIALIZATIONS.map((s) => (
                  <option key={s || 'none'} value={s}>{s ? s.replace(/_/g, ' ') : 'None'}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Employee Code (Optional)</label>
              <input
                type="text"
                placeholder="e.g. AE-015"
                value={approveForm.employeeCode}
                onChange={(e) => setApproveForm((f) => ({ ...f, employeeCode: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApproveTarget(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-md disabled:opacity-50">
                {busy ? 'Approving...' : 'Approve & Activate'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleReject} className="bg-white border border-slate-200 rounded-lg p-5 w-full max-w-md space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Reject Registration — {rejectTarget.fullName}</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rejection Reason (Required)</label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why this registration is being declined..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-3 py-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded-md disabled:opacity-50">
                {busy ? 'Rejecting...' : 'Reject Registration'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Role & Department Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="bg-white border border-slate-200 rounded-lg p-5 w-full max-w-md space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Update Role &amp; Department — {editTarget.fullName}</h2>
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 p-2 rounded">
              Changing role or department immediately invalidates this user&apos;s active sessions.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                required
                value={editForm.role}
                onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department / Track</label>
              <select
                required={['TRAINEE', 'TRAINER_MANAGER'].includes(editForm.role)}
                value={editForm.departmentId}
                onChange={(e) => setEditForm((f) => ({ ...f, departmentId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">{['SUPER_ADMIN', 'HR'].includes(editForm.role) ? 'All Departments' : 'Select Department...'}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Specialization (Optional)</label>
              <select
                value={editForm.specialization}
                onChange={(e) => setEditForm((f) => ({ ...f, specialization: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {SPECIALIZATIONS.map((s) => (
                  <option key={s || 'none'} value={s}>{s ? s.replace(/_/g, ' ') : 'None'}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white rounded-md disabled:opacity-50">
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
