import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  Bell,
  BookOpen,
  CalendarCheck2,
  DoorOpen,
  FileText,
  Flame,
  HelpCircle,
  ListTodo,
  PackageSearch,
  PlusCircle,
  QrCode,
  Sparkles,
  User,
} from 'lucide-react';
import { campusApi, dashboardApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { getMediaUrl } from '../../lib/utils';

type HubSummary = {
  free_rooms_count: number;
  total_rooms_count: number;
  overall_attendance: number | null;
  at_risk_courses: number;
  courses_count: number;
  next_class: {
    course_code: string;
    course_name: string;
    start_time_str: string;
    room_number: string;
  } | null;
  resources_count: number;
  open_doubts_count: number;
  available_cabins_count: number;
  open_lost_found_count: number;
  streak: number;
  xp: number;
  badges_count: number;
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const [hub, setHub] = useState<HubSummary | null>(null);
  const [complaintTotal, setComplaintTotal] = useState<number>(0);

  useEffect(() => {
    campusApi.hubSummary().then(({ data }) => setHub(data)).catch(() => {});
    dashboardApi.stats().then(({ data }) => setComplaintTotal(data?.total ?? 0)).catch(() => {});
  }, []);

  const initials = (user?.full_name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const hubCards = [
    {
      to: '/student/attendance',
      title: 'Attendance & Timetable',
      subtitle: '75% Safe Margin predictor, CSV import & 10-min lecture alerts',
      badge:
        hub?.overall_attendance !== null && hub?.overall_attendance !== undefined
          ? `${hub.overall_attendance}% Avg`
          : 'Setup CSV',
      badgeTone:
        hub && hub.at_risk_courses > 0
          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
          : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
      icon: CalendarCheck2,
      glow: 'from-emerald-500/25 via-teal-500/10 to-transparent',
      iconBg: 'from-emerald-500 to-teal-600',
    },
    {
      to: '/student/rooms',
      title: 'Empty Room & Open Lab',
      subtitle: 'Live free classrooms, seminar halls & study pods right now',
      badge: `${hub?.free_rooms_count ?? '—'} Free Now`,
      badgeTone: 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-300',
      icon: DoorOpen,
      glow: 'from-cyan-500/25 via-sky-500/10 to-transparent',
      iconBg: 'from-cyan-500 to-blue-600',
    },
    {
      to: '/student/study-hub',
      title: 'PYQs, Notes & Flashcards',
      subtitle: 'Verified question papers + 5-min AI flashcard revision (+25 XP)',
      badge: `${hub?.resources_count ?? 0} Sets`,
      badgeTone: 'bg-violet-500/20 text-violet-800 dark:text-violet-300',
      icon: BookOpen,
      glow: 'from-violet-500/25 via-purple-500/10 to-transparent',
      iconBg: 'from-violet-500 to-purple-600',
    },
    {
      to: '/student/doubts',
      title: 'Doubt Board & Faculty Cabins',
      subtitle: 'Live professor cabin availability & peer Q&A (+15 XP)',
      badge: `${hub?.available_cabins_count ?? 0} Cabins Free`,
      badgeTone: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
      icon: HelpCircle,
      glow: 'from-amber-500/25 via-orange-500/10 to-transparent',
      iconBg: 'from-amber-500 to-orange-600',
    },
    {
      to: '/student/lost-found',
      title: 'Smart Lost & Found',
      subtitle: 'Photo AI auto-tagging by item & block + verified handover log',
      badge: `${hub?.open_lost_found_count ?? 0} Active`,
      badgeTone: 'bg-pink-500/20 text-pink-800 dark:text-pink-300',
      icon: PackageSearch,
      glow: 'from-pink-500/25 via-rose-500/10 to-transparent',
      iconBg: 'from-pink-500 to-rose-600',
    },
    {
      to: '/student/todos',
      title: 'To-Do, Streaks & Rank',
      subtitle: 'Daily task streaks, campus badges, gift quotes & leaderboard',
      badge: `${hub?.streak ?? 0}d 🔥 • ${hub?.xp ?? 0} XP`,
      badgeTone: 'bg-orange-500/20 text-orange-800 dark:text-orange-300',
      icon: ListTodo,
      glow: 'from-orange-500/25 via-amber-500/10 to-transparent',
      iconBg: 'from-orange-500 to-red-600',
    },
    {
      to: '/student/movement',
      title: 'Student Movement Pass',
      subtitle: 'Request digital hall/lab movement approval with live timer',
      badge: 'Digital Pass',
      badgeTone: 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-300',
      icon: ArrowRightLeft,
      glow: 'from-indigo-500/25 via-blue-500/10 to-transparent',
      iconBg: 'from-indigo-500 to-blue-600',
    },
    {
      to: '/student/complaints',
      title: 'Campus Problems & Issues',
      subtitle: 'Track reported campus issues or raise a new AI-triaged ticket',
      badge: `${complaintTotal} Tickets`,
      badgeTone: 'bg-primary/15 text-primary dark:bg-white/15 dark:text-white',
      icon: FileText,
      glow: 'from-[#8C2345]/25 via-[#5C162E]/10 to-transparent',
      iconBg: 'from-[#5C162E] to-[#8C2345]',
    },
    {
      to: '/student/profile',
      title: 'Profile, Photo & Share QR',
      subtitle: 'Upload profile pic, scan & share KRMU APK QR, manage alerts',
      badge: 'Share QR',
      badgeTone: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
      icon: QrCode,
      glow: 'from-rose-500/20 via-amber-500/10 to-transparent',
      iconBg: 'from-slate-700 to-slate-900',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Glass Hero Welcome Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-box p-5 sm:p-6 relative overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/student/profile" className="shrink-0">
              {user?.avatar_url ? (
                <img
                  src={getMediaUrl(user.avatar_url)}
                  alt={user.full_name}
                  className="h-16 w-16 rounded-2xl object-cover border-2 border-white/70 shadow-lg hover:scale-105 transition-transform"
                />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#5C162E] to-[#8C2345] text-white flex items-center justify-center text-xl font-bold shadow-lg border-2 border-white/40 hover:scale-105 transition-transform">
                  {initials}
                </div>
              )}
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/15 text-primary dark:bg-white/15 dark:text-white">
                  <Sparkles className="h-3 w-3" /> KRMU Smart Campus Hub
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                  <Flame className="h-3 w-3" /> {hub?.streak ?? 0}d Streak • {hub?.xp ?? 0} XP
                </span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Student'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                {hub?.next_class
                  ? `Next lecture: ${hub.next_class.course_code} at ${hub.next_class.start_time_str}${hub.next_class.room_number ? ` (Room ${hub.next_class.room_number})` : ''}`
                  : 'Choose any campus tool below — everything is synced in real time.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/student/raise"
              className="glass-subtle px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-white/80 dark:hover:bg-white/15 transition-all"
            >
              <PlusCircle className="h-4 w-4 text-primary" /> Raise Issue
            </Link>
            <Link
              to="/student/notifications"
              className="glass-subtle px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-white/80 dark:hover:bg-white/15 transition-all"
            >
              <Bell className="h-4 w-4 text-amber-500" /> Alerts
            </Link>
            <Link
              to="/student/profile"
              className="glass-subtle px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-white/80 dark:hover:bg-white/15 transition-all"
            >
              <User className="h-4 w-4 text-emerald-500" /> Profile & QR
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Glass UI Launcher Grid — 2 columns on mobile, 3 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
        {hubCards.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.to}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.02, 0.16) }}
            >
              <Link
                to={item.to}
                className="group glass-box-hover relative block p-3 sm:p-5 h-full overflow-hidden"
              >
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.glow} opacity-60 group-hover:opacity-100 transition-opacity`}
                />
                <div className="relative flex flex-col justify-between h-full gap-2.5 sm:gap-4">
                  <div className="flex items-start justify-between gap-1.5 sm:gap-3">
                    <div
                      className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl bg-gradient-to-br ${item.iconBg} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0`}
                    >
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <span className={`text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full truncate max-w-[96px] sm:max-w-none ${item.badgeTone}`}>
                      {item.badge}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-heading text-xs sm:text-base font-bold flex items-center justify-between gap-1 leading-snug">
                      <span className="line-clamp-2">{item.title}</span>
                      <ArrowRight className="hidden sm:block h-4 w-4 shrink-0 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
