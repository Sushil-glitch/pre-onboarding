import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { useAuth, getDashboardPath } from '../context/AuthContext';
import { api } from '../api/client';
import { Badge } from './Badge';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/employees', label: 'Employees & Onboarding', icon: Users, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'] },
  { to: '/departments', label: 'Departments', icon: Building2, roles: ['SUPER_ADMIN', 'HR'] },
  { to: '/modules', label: 'Training Modules', icon: BookOpen, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/call-audits', label: 'Call Audit Practice', icon: Headphones, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/mock-sales', label: 'Mock Sales Scenarios', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/assessments/practice', label: 'Practice Assessments', icon: ClipboardCheck, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/assessments/final', label: 'Final Assessments', icon: Award, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/attempts', label: 'Attempt History', icon: History, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
  { to: '/feedback-retraining', label: 'Feedback & Retraining', icon: MessageSquareWarning, roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'] },
];

const QUICK_SWITCH_ROLES = [
  { label: 'Super Admin', role: 'SUPER_ADMIN', email: 'superadmin.ae@gmail.com', password: 'superadmin@123' },
  { label: 'HR', role: 'HR', email: 'hr.ae@gmail.com', password: 'hr@123' },
  { label: 'Manager', role: 'TRAINER_MANAGER', email: 'manager.ae@gmail.com', password: 'manager@123' },
  { label: 'Employee', role: 'TRAINEE', email: 'employee.ae@gmail.com', password: 'employee@123' },
];

export function Layout() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [switching, setSwitching] = useState(false);

  const handleQuickSwitch = async (email) => {
    const target = QUICK_SWITCH_ROLES.find((r) => r.email === email);
    if (!target || target.email === user?.email) return;
    setSwitching(true);
    try {
      const switchedUser = await login(target.email, target.password);
      navigate(getDashboardPath(switchedUser.role));
      fetchNotifications();
    } finally {
      setSwitching(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // ignore transient notification fetch errors
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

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

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role)).map((item) =>
    item.key === 'dashboard' ? { ...item, to: getDashboardPath(user?.role) } : item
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

      <div className="p-3 border-t border-slate-200 shrink-0">
        {(!collapsed || isMobile) && (
          <div className="mb-2 px-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user?.fullName}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        )}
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
            <div className="hidden sm:flex items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200">
              {QUICK_SWITCH_ROLES.map((r) => {
                const isActive = user?.role === r.role;
                return (
                  <button
                    key={r.email}
                    type="button"
                    disabled={switching || isActive}
                    onClick={() => handleQuickSwitch(r.email)}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
            <select
              aria-label="Quick Role Switch"
              disabled={switching}
              value={QUICK_SWITCH_ROLES.some((r) => r.email === user?.email) ? user.email : ''}
              onChange={(e) => handleQuickSwitch(e.target.value)}
              className="sm:hidden text-xs border border-slate-200 bg-slate-50 text-slate-700 rounded-md px-2 py-1"
            >
              {!QUICK_SWITCH_ROLES.some((r) => r.email === user?.email) && <option value="">Switch Role...</option>}
              {QUICK_SWITCH_ROLES.map((r) => (
                <option key={r.email} value={r.email}>{r.label}</option>
              ))}
            </select>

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
    </div>
  );
}
