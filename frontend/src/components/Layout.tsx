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
  CalendarCheck2,
  DoorOpen,
  BookOpen,
  HelpCircle,
  PackageSearch,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from './Toast';
import { campusApi, complaintsApi, movementsApi, todosApi } from '../lib/api';
import {
  type AppNotifPermission,
  getAppNotificationPermission,
  requestAppNotificationPermission,
  sendAppNotification,
  subscribeToWebPush,
} from '../lib/notifications';
import { cn, getMediaUrl } from '../lib/utils';

const studentNav = [
  { to: '/student', label: 'Campus Hub', icon: LayoutDashboard },
  { to: '/student/attendance', label: 'Attendance & Alerts', icon: CalendarCheck2 },
  { to: '/student/rooms', label: 'Empty Room Finder', icon: DoorOpen },
  { to: '/student/study-hub', label: 'PYQs & Flashcards', icon: BookOpen },
  { to: '/student/doubts', label: 'Doubts & Cabins', icon: HelpCircle },
  { to: '/student/lost-found', label: 'Lost & Found', icon: PackageSearch },
  { to: '/student/todos', label: 'To-Do & Streaks', icon: ListTodo },
  { to: '/student/movement', label: 'Student Movement', icon: ArrowRightLeft },
  { to: '/student/complaints', label: 'My Complaints', icon: FileText },
  { to: '/student/raise', label: 'Raise Complaint', icon: PlusCircle },
  { to: '/student/notifications', label: 'Notifications', icon: Bell },
  { to: '/student/profile', label: 'Profile & QR', icon: User },
];

const adminNavFull = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/attendance', label: 'Attendance & TT CSV', icon: CalendarCheck2 },
  { to: '/admin/rooms', label: 'Room & Lab CSV', icon: DoorOpen },
  { to: '/admin/study-hub', label: 'Study Hub & PYQs', icon: BookOpen },
  { to: '/admin/doubts', label: 'Cabins & Doubts', icon: HelpCircle },
  { to: '/admin/lost-found', label: 'Lost & Found', icon: PackageSearch },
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
  { to: '/admin/attendance', label: 'Attendance & TT CSV', icon: CalendarCheck2 },
  { to: '/admin/rooms', label: 'Room & Lab CSV', icon: DoorOpen },
  { to: '/admin/study-hub', label: 'Study Hub & PYQs', icon: BookOpen },
  { to: '/admin/doubts', label: 'Cabins & Doubts', icon: HelpCircle },
  { to: '/admin/lost-found', label: 'Lost & Found', icon: PackageSearch },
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
  const { addToast } = useToast();
  const [notifPerm, setNotifPerm] = useState<AppNotifPermission>('granted');
  const [promptDismissed, setPromptDismissed] = useState(false);
  const lastUnreadMovRef = useRef<number | null>(null);
  const lastComplaintVerRef = useRef<string | null>(null);

  const isStudent = user?.role === 'student';
  const isDeptAdmin = user?.role === 'dept_admin';
  const nav = isStudent ? studentNav : isDeptAdmin ? adminNavDept : adminNavFull;

  useEffect(() => {
    getAppNotificationPermission().then((perm) => {
      setNotifPerm(perm);
      if (perm === 'granted') {
        subscribeToWebPush().catch(() => {});
      }
    });
  }, []);

  // Global background watcher for To-Do reminders, Movement Pass timeouts, and live updates
  useEffect(() => {
    if (!user) return;
    const FIRED_KEY = 'cpms_global_notifs_v1';

    const readFired = (): Record<string, boolean> => {
      try {
        return JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
      } catch {
        return {};
      }
    };
    const writeFired = (map: Record<string, boolean>) => {
      try {
        localStorage.setItem(FIRED_KEY, JSON.stringify(map));
      } catch {
        // ignore quota errors
      }
    };

    const runChecks = async () => {
      const now = Date.now();
      const fired = readFired();
      let changed = false;

      // 1. Student To-Do task reminders
      if (isStudent) {
        try {
          const todoRes = await todosApi.list();
          const tasks = (todoRes.data?.results || []) as Array<{
            id: number;
            title: string;
            reminder_at: string | null;
            is_completed: boolean;
          }>;
          for (const t of tasks) {
            if (t.is_completed || !t.reminder_at) continue;
            const key = `todo:${t.id}:${t.reminder_at}`;
            if (fired[key]) continue;
            const dueMs = new Date(t.reminder_at).getTime();
            if (!Number.isNaN(dueMs) && now >= dueMs && now - dueMs < 24 * 60 * 60 * 1000) {
              fired[key] = true;
              changed = true;
              await sendAppNotification({
                title: 'CPMS Task Reminder',
                body: `Time to complete: ${t.title}`,
                tag: key,
              });
              addToast(`Task Reminder: ${t.title}`, 'info');
            }
          }
        } catch {
          // ignore transient poll errors
        }

        // 1b. 10-minute Timetable Class Alerts with room number
        try {
          const ttRes = await campusApi.timetableList();
          const slots = (ttRes.data?.results || []) as Array<{
            id: number;
            day_of_week: number;
            start_time_str: string;
            course_code: string;
            course_name: string;
            room_number: string;
          }>;
          const dNow = new Date();
          const pyWeekday = (dNow.getDay() + 6) % 7;
          const todayStr = dNow.toISOString().slice(0, 10);
          const nowMins = dNow.getHours() * 60 + dNow.getMinutes();
          for (const sl of slots) {
            if (sl.day_of_week !== pyWeekday || !sl.start_time_str) continue;
            const [hh, mm] = sl.start_time_str.split(':').map(Number);
            const startMins = hh * 60 + mm;
            const diff = startMins - nowMins;
            if (diff >= 0 && diff <= 10) {
              const ttKey = `class10m:${sl.id}:${todayStr}`;
              if (!fired[ttKey]) {
                fired[ttKey] = true;
                changed = true;
                const roomText = sl.room_number ? ` in Room ${sl.room_number}` : '';
                await sendAppNotification({
                  title: `Class in ${diff} min: ${sl.course_code}`,
                  body: `${sl.course_name}${roomText} starts at ${sl.start_time_str}.`,
                  tag: ttKey,
                });
                addToast(`Upcoming Class (${diff}m): ${sl.course_code}${roomText}`, 'info');
              }
            }
          }
        } catch {
          // ignore transient timetable errors
        }
      }

      // 2. Movement Pass timeout & 5-minute expiry warning
      try {
        const movRes = await movementsApi.list();
        const movs = (movRes.data?.results || []) as Array<{
          id: number;
          request_id: string;
          status: string;
          pass_expires_at: string | null;
          is_overdue?: boolean;
          student_name?: string;
        }>;
        const outStatuses = new Set([
          'released',
          'arrived_pending',
          'arrival_verified',
          'arrival_rejected',
          'return_pending',
        ]);
        for (const m of movs) {
          if (!outStatuses.has(m.status) || !m.pass_expires_at) continue;
          const expMs = new Date(m.pass_expires_at).getTime();
          if (Number.isNaN(expMs)) continue;
          const remaining = expMs - now;

          if (isStudent && remaining > 0 && remaining <= 5 * 60 * 1000) {
            const warnKey = `mov_warn:${m.id}:${m.pass_expires_at}`;
            if (!fired[warnKey]) {
              fired[warnKey] = true;
              changed = true;
              await sendAppNotification({
                title: `Movement Pass Expiring Soon (${m.request_id})`,
                body: 'Less than 5 minutes remaining. Please return to class or update your status.',
                tag: warnKey,
              });
              addToast(`Pass ${m.request_id} expires in under 5 min!`, 'info');
            }
          } else if (remaining <= 0 || m.is_overdue) {
            const expKey = `mov_exp:${m.id}:${m.pass_expires_at}`;
            if (!fired[expKey]) {
              fired[expKey] = true;
              changed = true;
              await sendAppNotification({
                title: isStudent
                  ? `Movement Pass Timed Out (${m.request_id})`
                  : `Overdue Student Pass (${m.request_id})`,
                body: isStudent
                  ? 'Your digital movement pass has expired. Please return to class immediately.'
                  : `${m.student_name || 'A student'} has exceeded their movement pass timeout.`,
                tag: expKey,
              });
              addToast(
                isStudent
                  ? `Movement Pass ${m.request_id} timed out!`
                  : `Overdue movement pass: ${m.request_id}`,
                'error'
              );
            }
          }
        }
      } catch {
        // ignore transient poll errors
      }

      // 3. New Movement & Complaint updates
      try {
        const [mSync, cSync] = await Promise.all([
          movementsApi.syncState(),
          complaintsApi.syncState(),
        ]);
        const unread = mSync.data?.unread_notifications ?? 0;
        if (lastUnreadMovRef.current !== null && unread > lastUnreadMovRef.current) {
          await sendAppNotification({
            title: 'New CPMS Movement Update',
            body: `You have ${unread} unread movement notification(s).`,
            tag: `mov-sync-${unread}`,
          });
          addToast('New movement notification received!', 'info');
        }
        lastUnreadMovRef.current = unread;

        const cVer = cSync.data?.version ?? null;
        if (lastComplaintVerRef.current !== null && cVer && cVer !== lastComplaintVerRef.current) {
          await sendAppNotification({
            title: 'CPMS Complaint Update',
            body: 'A complaint status or timeline entry was updated.',
            tag: `comp-sync-${cVer}`,
          });
        }
        lastComplaintVerRef.current = cVer;
      } catch {
        // ignore transient poll errors
      }

      if (changed) writeFired(fired);
    };

    runChecks();
    const timer = window.setInterval(runChecks, 15000);
    return () => window.clearInterval(timer);
  }, [user, isStudent, addToast]);

  const handleRequestAlerts = async () => {
    const res = await requestAppNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      await sendAppNotification({
        title: 'CPMS Sound & Pop-Up Alerts Active',
        body: 'You will receive alerts for tasks, movement timeouts, and campus updates.',
        tag: 'cpms-welcome-alert',
      });
      addToast('Sound & pop-up notifications enabled!', 'success');
    } else if (res === 'denied') {
      addToast('Notifications blocked. Please allow them in browser/device settings.', 'error');
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 text-[#1F1A1C] dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 dark:text-[#F7F2F0]">
      <AmbientBackdrop variant="portal" />
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-white/15 bg-gradient-to-r from-[#4A2B2F] via-[#5C162E] to-[#751C3A] md:from-[#4A2B2F]/95 md:via-[#5C162E]/95 md:to-[#751C3A]/95 md:backdrop-blur-md text-white shadow-md">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0 text-white hover:bg-white/20 hover:text-white"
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              {dark ? <Sun className="h-4 w-4 text-[#F7BC62]" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to={isStudent ? '/student/profile' : '/admin/profile'}
              className="hidden sm:flex items-center gap-2 rounded-full bg-white/15 px-2.5 py-1 border border-white/20 hover:bg-white/25 transition-colors"
              title="Open Profile"
            >
              {user?.avatar_url ? (
                <img
                  src={getMediaUrl(user.avatar_url)}
                  alt={user.full_name}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover border border-white/40"
                />
              ) : (
                <div className="h-6 w-6 rounded-full bg-[#8C2345] text-white text-xs font-bold flex items-center justify-center">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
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
          className="hidden lg:flex lg:flex-col items-center fixed left-4 top-20 bottom-4 z-30 w-[64px] rounded-full border border-white/25 bg-[#3B1E23]/55 dark:bg-[#1E0F14]/65 backdrop-blur-2xl text-white py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.28)]"
        >
          {/* Compact Avatar Bubble with High-Contrast Hover Card & Click-to-Profile */}
          <div className="group relative mb-2 pb-2 border-b border-white/15 flex justify-center w-full shrink-0">
            <Link
              to={isStudent ? '/student/profile' : '/admin/profile'}
              aria-label="Open Profile"
              className="block rounded-full"
            >
              <motion.div
                whileHover={{ scale: 1.12 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                className="h-9 w-9 rounded-full bg-white/15 border border-white/35 flex items-center justify-center text-sm font-bold text-white shadow-md cursor-pointer overflow-hidden hover:border-white"
              >
                {user?.avatar_url ? (
                  <img
                    src={getMediaUrl(user.avatar_url)}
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
          <nav className="flex-1 flex flex-col items-center justify-start gap-1 w-full px-1.5 overflow-visible">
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
                  className="group relative flex items-center justify-center w-9 h-9 shrink-0"
                >
                  {active && (
                    <motion.span
                      layoutId="portal-sidebar-active"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_0_20px_rgba(255,255,255,0.45)]"
                    />
                  )}
                  <motion.div
                    whileHover={{ scale: 1.2, y: -1 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 16 }}
                    className={cn(
                      'relative z-10 flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-200',
                      active
                        ? 'text-[#1F1A1C]'
                        : 'text-white/80 group-hover:text-white group-hover:bg-white/20 group-hover:border group-hover:border-white/35 group-hover:shadow-[0_0_22px_rgba(255,255,255,0.32)]'
                    )}
                  >
                    <Icon className="h-[17px] w-[17px]" />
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
            {notifPerm === 'default' && !promptDismissed && (
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-sm backdrop-blur-sm">
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 text-amber-500 shrink-0" />
                  <span className="font-medium">
                    Enable pop-up &amp; sound notifications for To-Do reminders, Movement Pass timeouts, and live updates.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" size="sm" onClick={handleRequestAlerts}>
                    Enable Alerts
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setPromptDismissed(true)}
                  >
                    Later
                  </Button>
                </div>
              </div>
            )}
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
