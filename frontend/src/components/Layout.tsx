import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AmbientBackdrop } from './ui/motion';
import { easeSmooth } from '../lib/motion';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  BarChart3,
  Building2,
  Tags,
  Settings,
  ClipboardList,
  Brain,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from './ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { cn } from '../lib/utils';

const studentNav = [
  { to: '/student', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student/complaints', label: 'My Complaints', icon: FileText },
  { to: '/student/raise', label: 'Raise Complaint', icon: PlusCircle },
  { to: '/student/notifications', label: 'Notifications', icon: Bell },
  { to: '/student/profile', label: 'Profile', icon: User },
];

const adminNavFull = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/complaints', label: 'Complaints', icon: FileText },
  { to: '/admin/ml-studio', label: 'ML & AI Studio', icon: Brain },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/users', label: 'Users', icon: User },
  { to: '/admin/reports', label: 'Reports', icon: ClipboardList },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/profile', label: 'Profile', icon: User },
];

const adminNavDept = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/complaints', label: 'Department Complaints', icon: FileText },
  { to: '/admin/ml-studio', label: 'ML & AI Studio', icon: Brain },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/reports', label: 'Reports', icon: ClipboardList },
  { to: '/admin/profile', label: 'Profile', icon: User },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { dark, toggleDark } = useTheme();

  const isStudent = user?.role === 'student';
  const isDeptAdmin = user?.role === 'dept_admin';
  const nav = isStudent ? studentNav : isDeptAdmin ? adminNavDept : adminNavFull;

  return (
    <div className="relative min-h-screen bg-[#FBF9F6]/85 text-[#1B1C1A] dark:bg-[#131412]/90 dark:text-[#E4E2DF]">
      <AmbientBackdrop variant="portal" />
      <header className="sticky top-0 z-40 border-b-2 border-[#805600] bg-[#0B1F3A]/90 backdrop-blur-xl text-white shadow-sm dark:bg-[#0E0E0D]/85">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0 text-white hover:bg-[#1F314D] hover:text-white"
              aria-label="Toggle navigation menu"
              onClick={() => setSidebarOpen((o) => !o)}
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Link
              to={isStudent ? '/student' : '/admin'}
              className="flex items-center gap-2.5 min-w-0"
            >
              <img
                src="/krmu-emblem.svg"
                alt="KRMU"
                className="h-9 w-9 rounded bg-white p-0.5 border border-[#805600] shrink-0"
              />
              <div className="flex flex-col min-w-0">
                <span className="truncate text-sm sm:text-base font-semibold text-white leading-tight">
                  K.R. Mangalam University
                </span>
                <span className="truncate text-[11px] font-semibold text-[#B5C7EA]">
                  {isStudent ? 'Student Portal' : isDeptAdmin ? 'Department Portal' : 'Super Admin Portal'}
                </span>
              </div>
            </Link>
            {!isStudent && user?.department_name && (
              <span className="hidden md:inline-flex items-center rounded-full bg-[#FFEEDB] text-[#442C00] dark:bg-[#875A00] dark:text-[#FFDBA9] px-3 py-1 text-xs font-semibold">
                {user.department_name}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle color theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#1F314D] text-[#B5C7EA] hover:text-white transition-colors"
            >
              {dark ? <Sun className="h-4 w-4 text-[#F7BC62]" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 rounded-full bg-[#1F314D] px-2.5 py-1 border border-white/10">
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover border border-[#805600]"
                />
              ) : (
                <div className="h-6 w-6 rounded-full bg-[#805600] text-white text-xs font-bold flex items-center justify-center">
                  {(user?.full_name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="max-w-[140px] truncate text-xs font-medium text-white">
                {user?.full_name}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate(isStudent ? '/login/student' : '/login/admin', { replace: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1F314D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#805600] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 w-64 lg:w-60 border-r border-white/60 bg-white/75 backdrop-blur-xl pt-16 transition-transform duration-300 dark:border-white/10 dark:bg-[#1B1C1A]/75 lg:translate-x-0 overflow-y-auto',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="p-4 border-b border-[#C4C6CE]/40 dark:border-white/10">
            <div className="rounded-xl bg-[#F5F3F0]/80 backdrop-blur-md dark:bg-[#1F201E]/75 p-3 border border-white/60 dark:border-white/10 shadow-sm">
              <p className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF] truncate">
                {user?.full_name}
              </p>
              <p className="text-[11px] text-[#44474D] dark:text-[#C4C6CE] truncate mt-0.5">
                {user?.email}
              </p>
              <span className="mt-2 inline-flex items-center rounded-full bg-[#FFEEDB]/90 text-[#442C00] dark:bg-[#875A00]/40 dark:text-[#FFDBA9] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                {isStudent ? 'Student' : isDeptAdmin ? (user?.department_name || 'Department Admin') : 'Super Admin'}
              </span>
            </div>
          </div>

          <nav className="flex flex-col gap-1 p-3">
            {nav.map((item) => {
              const Icon = item.icon;
              const active =
                item.to === '/student' || item.to === '/admin'
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-200',
                    active
                      ? isStudent
                        ? 'text-white dark:text-[#0B1F3A]'
                        : 'text-white dark:text-[#442C00]'
                      : 'text-[#44474D] hover:bg-white/60 hover:text-[#1B1C1A] dark:text-[#C4C6CE] dark:hover:bg-white/10 dark:hover:text-white'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="portal-sidebar-active"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className={cn(
                        'absolute inset-0 rounded-xl shadow-sm',
                        isStudent
                          ? 'bg-[#0B1F3A] dark:bg-[#B5C7EA]'
                          : 'bg-[#805600] dark:bg-[#F7BC62]'
                      )}
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/40 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8 lg:ml-60">
          <div className="mx-auto max-w-6xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: easeSmooth }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
