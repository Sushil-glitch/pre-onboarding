import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  Building2,
  BookOpen,
  Headphones,
  Briefcase,
  ClipboardCheck,
  Award,
  History,
  MessageSquareWarning,
  Bell,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  CheckCheck,
  Settings,
  UserCircle,
  Laptop,
  Code2,
  FolderGit2,
  Library,
  LifeBuoy,
  Mail,
  PlayCircle,
  UserPlus,
} from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';
import { api } from '../api/client';
import { Badge } from './Badge';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/onboarding-guide', label: 'Onboarding Guide', icon: PlayCircle, roles: ['TRAINEE'] },
  { to: '/super-admin/users', label: 'User Management', icon: Users, roles: ['SUPER_ADMIN'] },
  { to: '/employees', label: 'Employees & Onboarding', icon: Users, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'] },
  { to: '/hr-recruitment', label: 'HR Recruitment & SOP', icon: UserPlus, roles: ['SUPER_ADMIN', 'HR'] },
  { to: '/departments', label: 'Departments', icon: Building2, roles: ['SUPER_ADMIN', 'HR'] },
  { to: '/modules', label: 'Training Modules', icon: BookOpen, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/library', label: 'SOP & File Library', icon: Library, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/pitching-practice', label: 'Pitching Practice', icon: Headphones, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], hideForTechTrainee: true },
  { to: '/ba-practice', label: 'Business Analyst Practice', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], baOnly: true },
  { to: '/da-practice', label: 'Data Analyst Practice', icon: ClipboardCheck, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], daOnly: true },
  { to: '/biz-ops', label: 'Business Operations', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], bizOpsOnly: true },
  { to: '/mock-sales', label: 'Mock Sales Scenarios', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], hideForTechTrainee: true },
  { to: '/tech/profile', label: 'My Tech Profile', icon: UserCircle, roles: ['TRAINEE'], techOnly: true },
  { to: '/tech/setup', label: 'System Setup', icon: Laptop, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], techOnly: true },
  { to: '/tech/assignments', label: 'Assignments', icon: Code2, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], techOnly: true },
  { to: '/tech/projects', label: 'Project Library', icon: FolderGit2, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'], techOnly: true },
  { to: '/tech/resources', label: 'Resources', icon: Library, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/tech/support', label: 'Support', icon: LifeBuoy, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/tech/certificate', label: 'Certificate', icon: Award, roles: ['TRAINEE'] },
  { to: '/assessments/practice', label: 'Practice Assessments', icon: ClipboardCheck, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/assessments/final', label: 'Final Assessments', icon: Award, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/attempts', label: 'Attempt History', icon: History, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/feedback-retraining', label: 'Feedback & Retraining', icon: MessageSquareWarning, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/settings', label: 'Settings & Logs', icon: Settings, roles: ['SUPER_ADMIN', 'HR'] },
  { to: '/email-management', label: 'Email & Evaluation', icon: Mail, roles: ['SUPER_ADMIN', 'HR'] },
];

export function Layout() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const lastNotifIdRef = useState(() => ({ current: null }))[0];
  const hasFetchedNotifsRef = useState(() => ({ current: false }))[0];

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      const list = res.data.notifications || [];
      const latestId = list[0]?.id || null;
      if (hasFetchedNotifsRef.current && latestId && latestId !== lastNotifIdRef.current) {
        window.dispatchEvent(new CustomEvent('app:sync'));
        refreshUser();
      }
      hasFetchedNotifsRef.current = true;
      lastNotifIdRef.current = latestId;
      setNotifications(list);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // ignore transient notification fetch errors
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 4000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    if (user?.mustChangePassword) {
      setPwModal(true);
    }
  }, [user?.mustChangePassword]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New passwords do not match');
      return;
    }
    setPwSaving(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      await refreshUser();
      setPwModal(false);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwError(err.message || 'Failed to update password');
    } finally {
      setPwSaving(false);
    }
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all', {});
    fetchNotifications();
  };

  const markOneRead = async (id, link) => {
    await api.patch(`/notifications/${id}/read`, {});
    setNotifOpen(false);
    fetchNotifications();
    if (link) navigate(link);
  };

  const deptCode = user?.department?.code;
  const isTechUser = deptCode === 'TECHNOLOGY';
  const isBaUser = deptCode === 'BUSINESS_ANALYST';
  const isDaUser = deptCode === 'DATA_ANALYST';
  const isBizOpsUser = deptCode === 'BUSINESS_OPERATIONS';
  const isTechTrainee = user?.role === 'TRAINEE' && isTechUser;
  const isTechManager = user?.role === 'TRAINER_MANAGER' && isTechUser;
  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(user?.role)) return false;
    if (item.techOnly && user?.role === 'TRAINEE' && !isTechTrainee) return false;
    if (item.techOnly && user?.role === 'TRAINER_MANAGER' && !isTechManager) return false;
    if (item.baOnly && user?.role === 'TRAINEE' && !isBaUser) return false;
    if (item.baOnly && user?.role === 'TRAINER_MANAGER' && !isBaUser) return false;
    if (item.daOnly && user?.role === 'TRAINEE' && !isDaUser) return false;
    if (item.daOnly && user?.role === 'TRAINER_MANAGER' && !isDaUser) return false;
    if (item.bizOpsOnly && user?.role === 'TRAINEE' && !isBizOpsUser) return false;
    if (item.bizOpsOnly && user?.role === 'TRAINER_MANAGER' && !isBizOpsUser) return false;
    if (item.hideForTechTrainee && (isTechTrainee || isTechManager || (user?.role === 'TRAINEE' && (isBaUser || isDaUser || isBizOpsUser)))) return false;
    return true;
  }).map((item) =>
    item.key === 'dashboard'
      ? { ...item, to: getDashboardPath(user) }
      : item
  );

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
        {(!collapsed || isMobile) && (
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
              OP
            </div>
            <span className="font-semibold text-sm text-slate-900 truncate">OnboardPro</span>
          </Link>
        )}
        {!isMobile ? (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        ) : (
          <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 shrink-0 space-y-1">
        {(!collapsed || isMobile) && (
          <div className="mb-2 px-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user?.fullName}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        )}
        <button
          onClick={() => {
            setPwError('');
            setPwModal(true);
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <span className="h-4 w-4 shrink-0 flex items-center justify-center text-[11px] font-bold">🔑</span>
          {(!collapsed || isMobile) && <span>Change Password</span>}
        </button>
        <button
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-16' : 'w-60'}`}>
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
            <motion.div
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ duration: 0.18 }}
              className="relative w-64 max-w-full h-full z-10"
            >
              <SidebarContent isMobile />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Badge value={user?.role} />
              {user?.department && (
                <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  {user.department.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
            <button
              onClick={() => {
                setNotifOpen((o) => !o);
                if (!notifOpen) fetchNotifications();
              }}
              className="relative p-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-indigo-600" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-40 overflow-hidden">
                <div className="px-3 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Notifications ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-center">No notifications</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => markOneRead(n.id, n.link)}
                        className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors ${
                          !n.isRead ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                          {!n.isRead && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {pwModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleChangePassword} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {user?.mustChangePassword ? 'Password Change Required' : 'Change Password'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Update your account password.</p>
            </div>
            {pwError && <p className="text-xs text-rose-600">{pwError}</p>}
            <div className="space-y-3">
              <input
                type="password"
                required
                minLength={6}
                placeholder="Current Password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="New Password (min 6 chars)"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Confirm New Password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              {!user?.mustChangePassword && (
                <button type="button" onClick={() => setPwModal(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md">
                  Cancel
                </button>
              )}
              <button type="submit" disabled={pwSaving} className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50">
                {pwSaving ? 'Saving...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {user?.role === 'TRAINEE' && location.pathname !== '/onboarding-guide' && (
        <Link
          to="/onboarding-guide"
          title="Watch Onboarding Guide"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-900 hover:bg-teal-700 text-white text-xs font-medium shadow-lg transition-colors"
        >
          <PlayCircle className="h-4 w-4 text-teal-300" />
          <span className="hidden sm:inline">Onboarding Guide</span>
        </Link>
      )}
    </div>
  );
}
