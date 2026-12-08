import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  CalendarCheck2,
  DoorOpen,
  Flame,
  HelpCircle,
  ListTodo,
  PackageSearch,
  PlusCircle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { campusApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { getMediaUrl } from '../../lib/utils';

type HubSummary = {
  free_rooms_count: number;
  total_rooms_count: number;
  overall_attendance: number | null;
  at_risk_courses: number;
  next_class: {
    course_code: string;
    start_time_str: string;
    room_number: string;
  } | null;
  resources_count: number;
  available_cabins_count: number;
  open_lost_found_count: number;
  streak: number;
  xp: number;
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const [hub, setHub] = useState<HubSummary | null>(null);

  useEffect(() => {
    campusApi.hubSummary().then(({ data }) => setHub(data)).catch(() => {});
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
      title: 'Attendance & QR',
      subtitle: '75% safe margin, zero-proxy QR & class alerts',
      badge:
        hub?.overall_attendance !== null && hub?.overall_attendance !== undefined
          ? `${hub.overall_attendance}% Avg`
          : 'Live QR',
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
      title: 'Empty Room Finder',
      subtitle: 'Free classrooms, labs & quiet study pods now',
      badge: `${hub?.free_rooms_count ?? 0} Free`,
      badgeTone: 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-300',
      icon: DoorOpen,
      glow: 'from-cyan-500/25 via-sky-500/10 to-transparent',
      iconBg: 'from-cyan-500 to-blue-600',
    },
    {
      to: '/student/study-hub',
      title: 'PYQs & Flashcards',
      subtitle: 'Verified papers + 5-min AI revision (+25 XP)',
      badge: `${hub?.resources_count ?? 0} Sets`,
      badgeTone: 'bg-violet-500/20 text-violet-800 dark:text-violet-300',
      icon: BookOpen,
      glow: 'from-violet-500/25 via-purple-500/10 to-transparent',
      iconBg: 'from-violet-500 to-purple-600',
    },
    {
      to: '/student/doubts',
      title: 'Doubts & Cabins',
      subtitle: 'Faculty cabin status & peer Q&A (+15 XP)',
      badge: `${hub?.available_cabins_count ?? 0} Free`,
      badgeTone: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
      icon: HelpCircle,
      glow: 'from-amber-500/25 via-orange-500/10 to-transparent',
      iconBg: 'from-amber-500 to-orange-600',
    },
    {
      to: '/student/lost-found',
      title: 'Lost & Found',
      subtitle: 'Photo AI auto-tag & verified handover log',
      badge: `${hub?.open_lost_found_count ?? 0} Open`,
      badgeTone: 'bg-pink-500/20 text-pink-800 dark:text-pink-300',
      icon: PackageSearch,
      glow: 'from-pink-500/25 via-rose-500/10 to-transparent',
      iconBg: 'from-pink-500 to-rose-600',
    },
    {
      to: '/student/todos',
      title: 'To-Do & Streaks',
      subtitle: 'Daily streaks, badges & campus leaderboard',
      badge: `${hub?.streak ?? 0}d 🔥`,
      badgeTone: 'bg-orange-500/20 text-orange-800 dark:text-orange-300',
      icon: ListTodo,
      glow: 'from-orange-500/25 via-amber-500/10 to-transparent',
      iconBg: 'from-orange-500 to-red-600',
    },
    {
      to: '/student/movement',
      title: 'Movement Pass',
      subtitle: 'Request digital hall pass with live timer',
      badge: 'Digital Pass',
      badgeTone: 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-300',
      icon: ArrowRightLeft,
      glow: 'from-indigo-500/25 via-blue-500/10 to-transparent',
      iconBg: 'from-indigo-500 to-blue-600',
    },
    {
      to: '/student/raise',
      title: 'Raise Complaint',
      subtitle: 'Report a campus issue with AI auto-triage',
      badge: 'Report Issue',
      badgeTone: 'bg-primary/15 text-[#5C162E] dark:bg-white/15 dark:text-white',
      icon: PlusCircle,
      glow: 'from-[#8C2345]/25 via-[#5C162E]/10 to-transparent',
      iconBg: 'from-[#5C162E] to-[#8C2345]',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Lightweight Glass Hero Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-box p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <Link to="/student/profile" className="shrink-0">
            {user?.avatar_url ? (
              <img
                src={getMediaUrl(user.avatar_url)}
                alt={user.full_name}
                className="h-14 w-14 rounded-2xl object-cover border-2 border-white/70 shadow-md"
              />
            ) : (
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#5C162E] to-[#8C2345] text-white flex items-center justify-center text-lg font-bold shadow-md border-2 border-white/40">
                {initials}
              </div>
            )}
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-[#5C162E] dark:bg-white/15 dark:text-white">
                <Sparkles className="h-2.5 w-2.5" /> Smart Campus
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                <Flame className="h-2.5 w-2.5" /> {hub?.streak ?? 0}d • {hub?.xp ?? 0} XP
              </span>
            </div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold mt-0.5 truncate">
              Hi, {user?.full_name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              {hub?.next_class
                ? `Next: ${hub.next_class.course_code} at ${hub.next_class.start_time_str}${hub.next_class.room_number ? ` (${hub.next_class.room_number})` : ''}`
                : 'Select a campus tool below.'}
            </p>
          </div>
        </div>

        <Link
          to="/student/settings"
          className="glass-subtle px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto hover:bg-white/80 dark:hover:bg-white/15 transition-colors"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#5C162E] dark:text-[#F2C6D2]" />
          Settings &amp; More
        </Link>
      </motion.div>

      {/* 2-Column Mobile / 3-Column Desktop Glass Grid (Core 6 Features) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
        {hubCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group glass-box-hover relative block p-3 sm:p-5 h-full overflow-hidden"
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.glow} opacity-55 group-hover:opacity-100 transition-opacity`}
              />
              <div className="relative flex flex-col justify-between h-full gap-2.5 sm:gap-4">
                <div className="flex items-start justify-between gap-1.5 sm:gap-3">
                  <div
                    className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl bg-gradient-to-br ${item.iconBg} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0`}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <span className={`text-[9px] sm:text-[11px] font-bold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full truncate max-w-[92px] sm:max-w-none ${item.badgeTone}`}>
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
          );
        })}
      </div>
    </div>
  );
}
