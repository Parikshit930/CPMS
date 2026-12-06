import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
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
  ArrowRightLeft,
  ListTodo,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from './ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { cn } from '../lib/utils';

const studentNav = [
  { to: '/student', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student/todos', label: 'To-Do & Rank', icon: ListTodo },
  { to: '/student/movement', label: 'Student Movement', icon: ArrowRightLeft },
  { to: '/student/complaints', label: 'My Complaints', icon: FileText },
  { to: '/student/raise', label: 'Raise Complaint', icon: PlusCircle },
  { to: '/student/notifications', label: 'Notifications', icon: Bell },
  { to: '/student/profile', label: 'Profile', icon: User },
];

const adminNavFull = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/movements', label: 'Student Movement', icon: ArrowRightLeft },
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
  { to: '/admin/movements', label: 'Student Movement', icon: ArrowRightLeft },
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
    <div className="relative min-h-screen bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 text-[#1F1A1C] dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 dark:text-[#F7F2F0]">
      <AmbientBackdrop variant="portal" />
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-white/15 bg-gradient-to-r from-[#4A2B2F] via-[#5C162E] to-[#751C3A] md:from-[#4A2B2F]/95 md:via-[#5C162E]/95 md:to-[#751C3A]/95 md:backdrop-blur-md text-white shadow-md">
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
                src="/krmu-logo.png"
                alt="KRMU"
                className="h-9 w-9 rounded-lg bg-white p-0.5 border border-[#805600] object-contain shrink-0"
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

            <Link
              to={isStudent ? '/student/profile' : '/admin/profile'}
              className="hidden sm:flex items-center gap-2 rounded-full bg-[#1F314D] px-2.5 py-1 border border-white/10 hover:border-white/35 transition-colors"
              title="Open Profile"
            >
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
            </Link>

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
        {/* Desktop Slim Glass Pen Sidebar (both Student & Admin portals) */}
        <aside
          aria-label="Portal navigation"
          className="hidden lg:flex lg:flex-col items-center fixed left-4 top-20 bottom-4 z-30 w-[68px] rounded-full border border-white/25 bg-[#3B1E23]/55 dark:bg-[#1E0F14]/65 backdrop-blur-2xl text-white py-3 shadow-[0_20px_50px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.28)]"
        >
          {/* Compact Avatar Bubble with High-Contrast Hover Card & Click-to-Profile */}
          <div className="group relative mb-3 pb-3 border-b border-white/15 flex justify-center w-full">
            <Link
              to={isStudent ? '/student/profile' : '/admin/profile'}
              aria-label="Open Profile"
              className="block rounded-full"
            >
              <motion.div
                whileHover={{ scale: 1.15 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                className="h-10 w-10 rounded-full bg-white/15 border border-white/35 flex items-center justify-center text-sm font-bold text-white shadow-md cursor-pointer overflow-hidden hover:border-white"
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (user?.full_name || 'U').charAt(0).toUpperCase()
                )}
              </motion.div>
            </Link>
            <div className="pointer-events-none opacity-0 translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-150 absolute left-[76px] top-0 z-50 w-56 rounded-2xl border border-white/30 bg-[#1A0D12] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
              <p className="text-xs font-bold text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-slate-300 truncate mt-0.5">{user?.email}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full bg-white/15 text-[#F2C6D2] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                  {isStudent ? 'Student' : isDeptAdmin ? (user?.department_name || 'Dept Admin') : 'Super Admin'}
                </span>
                <span className="text-[10px] font-medium text-emerald-400">Click for Profile</span>
              </div>
            </div>
          </div>

          {/* Slim Pen Icon Rail with Bubble Hover Animations */}
          <nav className="flex-1 flex flex-col items-center justify-start gap-2 w-full px-2 overflow-visible">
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
                  aria-label={item.label}
                  className="group relative flex items-center justify-center w-11 h-11 shrink-0"
                >
                  {active && (
                    <motion.span
                      layoutId="portal-sidebar-active"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_0_20px_rgba(255,255,255,0.45)]"
                    />
                  )}
                  <motion.div
                    whileHover={{ scale: 1.24, y: -2 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 16 }}
                    className={cn(
                      'relative z-10 flex items-center justify-center w-11 h-11 rounded-full transition-colors duration-200',
                      active
                        ? 'text-[#1F1A1C]'
                        : 'text-white/80 group-hover:text-white group-hover:bg-white/20 group-hover:border group-hover:border-white/35 group-hover:shadow-[0_0_22px_rgba(255,255,255,0.32)]'
                    )}
                  >
                    <Icon className="h-[19px] w-[19px]" />
                  </motion.div>

                  {/* Floating Glass Bubble Tooltip */}
                  <span className="pointer-events-none opacity-0 -translate-x-2 scale-90 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 transition-all duration-200 absolute left-[64px] whitespace-nowrap rounded-full border border-white/25 bg-[#2B1418]/90 backdrop-blur-xl px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,0.4)] z-50">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Glass Slide-Down Menu Drawer */}
        <AnimatePresence>
          {sidebarOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-20 bg-black/45 backdrop-blur-sm lg:hidden"
                onClick={() => setSidebarOpen(false)}
              />
              <motion.aside
                initial={{ opacity: 0, y: -28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -28 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="fixed top-16 inset-x-0 z-30 max-h-[82vh] overflow-y-auto rounded-b-3xl border-b border-white/25 bg-[#2B1418]/90 backdrop-blur-md text-white shadow-[0_18px_40px_rgba(0,0,0,0.4)] lg:hidden transform-gpu"
              >
                <div className="p-4 border-b border-white/10">
                  <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/20 shadow-sm flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {user?.full_name}
                      </p>
                      <p className="text-[11px] text-white/75 truncate mt-0.5">
                        {user?.email}
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center rounded-full bg-white/15 text-[#F2C6D2] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      {isStudent ? 'Student' : isDeptAdmin ? (user?.department_name || 'Dept Admin') : 'Super Admin'}
                    </span>
                  </div>
                </div>

                <nav className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-3">
                  {nav.map((item, idx) => {
                    const Icon = item.icon;
                    const active =
                      item.to === '/student' || item.to === '/admin'
                        ? location.pathname === item.to
                        : location.pathname.startsWith(item.to);
                    return (
                      <motion.div
                        key={item.to}
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                      >
                        <Link
                          to={item.to}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition-all duration-200',
                            active
                              ? 'bg-white/95 text-[#1F1A1C] font-semibold shadow-md'
                              : 'bg-white/5 text-white/85 hover:bg-white/15 hover:text-white border border-white/10'
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8 lg:ml-24">
          <div className="mx-auto max-w-6xl">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: easeSmooth }}
            >
              <Outlet />
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
