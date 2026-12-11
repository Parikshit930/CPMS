import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Circle,
  Crown,
  Gift,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Clock,
  Flame,
} from 'lucide-react';
import { todosApi } from '../../lib/api';
import {
  type AppNotifPermission,
  getAppNotificationPermission,
  requestAppNotificationPermission,
  sendAppNotification,
} from '../../lib/notifications';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';
import { cn } from '../../lib/utils';

type StudentTask = {
  id: number;
  title: string;
  notes: string;
  category: 'study' | 'assignment' | 'campus' | 'personal';
  priority: 'low' | 'medium' | 'high';
  due_date: string;
  reminder_at: string | null;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
};

type BadgeItem = {
  id: string;
  label: string;
  icon: string;
};

type TodoSummary = {
  today: string;
  total_today: number;
  completed_today: number;
  pending_today: number;
  total_completed_all_time: number;
  xp?: number;
  bonus_xp?: number;
  current_streak?: number;
  longest_streak?: number;
  badges?: BadgeItem[];
  gift_claimed_today: boolean;
  today_quote: { text: string; author: string; claim_date: string } | null;
};

type LeaderboardEntry = {
  rank: number;
  id: number;
  full_name: string;
  avatar_url?: string;
  student_id: string;
  department_name: string;
  completed_count: number;
  today_completed: number;
  total_tasks: number;
  xp?: number;
  streak?: number;
  longest_streak?: number;
  badges?: BadgeItem[];
  is_me: boolean;
};

type GiftBoxState = {
  quote: string;
  author: string;
  opened: boolean;
};

const FIRED_REMINDERS_KEY = 'cpms_global_notifs_v1';

export default function TodoLeaderboard() {
  const { addToast } = useToast();
  const [tasks, setTasks] = useState<StudentTask[]>([]);
  const [summary, setSummary] = useState<TodoSummary | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<LeaderboardEntry | null>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'study' | 'assignment' | 'campus' | 'personal'>('study');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reminderTime, setReminderTime] = useState('');

  // Notification & Gift Box state
  const [notifPerm, setNotifPerm] = useState<AppNotifPermission>('default');
  const [giftBox, setGiftBox] = useState<GiftBoxState | null>(null);

  useEffect(() => {
    getAppNotificationPermission().then(setNotifPerm);
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [todoRes, lbRes] = await Promise.all([
        todosApi.list({ all: 'true' }),
        todosApi.leaderboard(),
      ]);
      setTasks(todoRes.data.results || []);
      setSummary(todoRes.data.summary || null);
      setLeaderboard(lbRes.data.leaderboard || []);
      setMyRank(lbRes.data.my_rank || null);
      setTotalStudents(lbRes.data.total_students || 0);
    } catch {
      addToast('Failed to load tasks & leaderboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Background task reminder checker for laptop & mobile browser notifications
  useEffect(() => {
    const checkReminders = async () => {
      const now = Date.now();
      let fired: Record<string, boolean> = {};
      try {
        fired = JSON.parse(localStorage.getItem(FIRED_REMINDERS_KEY) || '{}');
      } catch {
        fired = {};
      }
      let changed = false;
      for (const task of tasks) {
        if (task.is_completed || !task.reminder_at) continue;
        const key = `todo:${task.id}:${task.reminder_at}`;
        if (fired[key]) continue;
        const dueMs = new Date(task.reminder_at).getTime();
        if (!Number.isNaN(dueMs) && now >= dueMs && now - dueMs < 24 * 60 * 60 * 1000) {
          fired[key] = true;
          changed = true;
          await sendAppNotification({
            title: 'Nexora Task Reminder',
            body: `Time to complete: ${task.title}`,
            tag: key,
          });
          addToast(`Reminder: ${task.title}`, 'info');
        }
      }
      if (changed) {
        try {
          localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(fired));
        } catch {
          // ignore storage quota errors
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(timer);
  }, [tasks, addToast]);

  const handleEnableNotifications = async () => {
    const perm = await requestAppNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      await sendAppNotification({
        title: 'Nexora Reminders Active',
        body: 'You will receive task reminders with sound on this device!',
        tag: 'cpms-todo-test',
      });
      addToast('Device task reminders enabled with sound!', 'success');
    } else {
      addToast('Notification permission was declined.', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      let reminderIso: string | null = null;
      if (reminderTime) {
        const dt = new Date(`${dueDate}T${reminderTime}:00`);
        if (!Number.isNaN(dt.getTime())) {
          reminderIso = dt.toISOString();
        }
      }
      await todosApi.create({
        title: title.trim(),
        category,
        priority,
        due_date: dueDate,
        reminder_at: reminderIso,
      });
      if (reminderIso) {
        const dt = new Date(reminderIso);
        if (!Number.isNaN(dt.getTime())) {
          await sendAppNotification({
            title: 'Nexora Task Reminder',
            body: `Time to complete: ${title.trim()}`,
            scheduleAt: dt,
            playSound: false,
          });
        }
      }
      setTitle('');
      setReminderTime('');
      addToast('Task added to your checklist!', 'success');
      await fetchAll();
    } catch {
      addToast('Could not create task', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (task: StudentTask) => {
    try {
      const res = await todosApi.toggle(task.id);
      const gb = res.data?.gift_box;
      if (gb && gb.unlocked) {
        setGiftBox({
          quote: gb.quote,
          author: gb.author,
          opened: false,
        });
      }
      await fetchAll();
    } catch {
      addToast('Unable to update task', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await todosApi.remove(id);
      addToast('Task deleted', 'info');
      await fetchAll();
    } catch {
      addToast('Unable to delete task', 'error');
    }
  };

  const progressPct = useMemo(() => {
    if (!summary || summary.total_today === 0) return 0;
    return Math.round((summary.completed_today / summary.total_today) * 100);
  }, [summary]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Student To-Do & Rank Leaderboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Complete daily tasks to climb the campus rank board and unlock your unique daily Gift Box quote.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary?.today_quote && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setGiftBox({
                  quote: summary.today_quote!.text,
                  author: summary.today_quote!.author,
                  opened: true,
                })
              }
              className="gap-2 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
            >
              <Gift className="h-4 w-4" />
              Today&apos;s Gift Quote
            </Button>
          )}
          <Button
            type="button"
            variant={notifPerm === 'granted' ? 'outline' : 'default'}
            onClick={handleEnableNotifications}
            className="gap-2"
          >
            {notifPerm === 'granted' ? <BellRing className="h-4 w-4 text-emerald-500" /> : <Bell className="h-4 w-4" />}
            {notifPerm === 'granted' ? 'Reminders Active' : 'Enable Reminders'}
          </Button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="backdrop-blur-md bg-white/75 dark:bg-slate-900/65 border-white/30 dark:border-white/10">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Your Campus Rank</p>
              <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
                {myRank ? `#${myRank.rank}` : '—'}
              </p>
              <p className="text-[11px] text-slate-500">of {totalStudents} students</p>
            </div>
            <Trophy className="h-8 w-8 text-amber-500/80" />
          </CardContent>
        </Card>

        <Card className="backdrop-blur-md bg-white/75 dark:bg-slate-900/65 border-white/30 dark:border-white/10">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Streak & XP</p>
              <p className="text-2xl font-bold mt-1 text-orange-500 flex items-center gap-1.5">
                {summary?.current_streak ?? 0}d 🔥
                <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  • {summary?.xp ?? 0} XP
                </span>
              </p>
              <p className="text-[11px] text-slate-500">
                Best: {summary?.longest_streak ?? 0}d · {summary?.total_completed_all_time ?? 0} tasks done
              </p>
            </div>
            <Flame className="h-8 w-8 text-orange-500/85" />
          </CardContent>
        </Card>

        <Card className="backdrop-blur-md bg-white/75 dark:bg-slate-900/65 border-white/30 dark:border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Progress</p>
              <span className="text-xs font-bold text-primary">{progressPct}%</span>
            </div>
            <p className="text-xl font-bold mt-1">
              {summary?.completed_today ?? 0} / {summary?.total_today ?? 0}
            </p>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="backdrop-blur-md bg-white/75 dark:bg-slate-900/65 border-white/30 dark:border-white/10">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Gift Box</p>
              <p className="text-sm font-bold mt-1">
                {summary?.gift_claimed_today ? 'Unlocked Today!' : 'Finish today’s last task'}
              </p>
              <p className="text-[11px] text-slate-500">Unique daily quote</p>
            </div>
            <Gift className={cn('h-8 w-8', summary?.gift_claimed_today ? 'text-amber-500 animate-bounce' : 'text-slate-400')} />
          </CardContent>
        </Card>
      </div>

      {/* Main Split: To-Do List + All-Student Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: To-Do Manager */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="backdrop-blur-md bg-white/80 dark:bg-slate-900/70 border-white/30 dark:border-white/10 shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Plus className="h-5 w-5 text-emerald-500" />
                Add New Task
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3">
                <div>
                  <Label htmlFor="todo-title">Task Title</Label>
                  <Input
                    id="todo-title"
                    placeholder="e.g., Revise Operating Systems Unit 3..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <Label htmlFor="todo-cat">Category</Label>
                    <Select
                      id="todo-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as StudentTask['category'])}
                    >
                      <option value="study">Study</option>
                      <option value="assignment">Assignment</option>
                      <option value="campus">Campus</option>
                      <option value="personal">Personal</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="todo-prio">Priority</Label>
                    <Select
                      id="todo-prio"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as StudentTask['priority'])}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="todo-date">Due Date</Label>
                    <Input
                      id="todo-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="todo-rem">Reminder Time</Label>
                    <Input
                      id="todo-rem"
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" disabled={submitting} className="w-full sm:w-auto gap-2">
                  <Plus className="h-4 w-4" />
                  {submitting ? 'Adding...' : 'Add Task'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="backdrop-blur-md bg-white/80 dark:bg-slate-900/70 border-white/30 dark:border-white/10 shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">My Checklist ({tasks.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {loading ? (
                <p className="text-sm text-slate-500">Loading tasks...</p>
              ) : tasks.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No tasks yet. Add your first task above to start climbing the leaderboard!
                </p>
              ) : (
                <AnimatePresence initial={false}>
                  {tasks.map((task) => (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      whileHover={{ scale: 1.008 }}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors',
                        task.is_completed
                          ? 'bg-emerald-500/10 border-emerald-500/25 opacity-80'
                          : 'bg-white/70 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/60'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggle(task)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1"
                      >
                        {task.is_completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-400 hover:text-emerald-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'text-sm font-semibold break-words',
                              task.is_completed && 'line-through text-slate-500'
                            )}
                          >
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="rounded-full bg-slate-200/70 dark:bg-slate-700/70 px-2 py-0.5 capitalize font-medium">
                              {task.category}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 capitalize font-semibold',
                                task.priority === 'high'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                  : task.priority === 'medium'
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                              )}
                            >
                              {task.priority}
                            </span>
                            <span>Due {task.due_date}</span>
                            {task.reminder_at && (
                              <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400">
                                <Clock className="h-3 w-3" />
                                {new Date(task.reminder_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label="Delete task"
                        onClick={() => handleDelete(task.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Campus Student Rank Leaderboard */}
        <div className="lg:col-span-5">
          <Card className="backdrop-blur-md bg-white/80 dark:bg-slate-900/70 border-white/30 dark:border-white/10 shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-500" />
                Campus Student Leaderboard
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
              {leaderboard.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No ranked students yet.</p>
              ) : (
                leaderboard.map((row) => (
                  <motion.div
                    key={row.id}
                    whileHover={{ x: 3 }}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                      row.is_me
                        ? 'bg-emerald-500/15 border-emerald-500/50 shadow-sm'
                        : 'bg-white/60 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                          row.rank === 1
                            ? 'bg-amber-400 text-slate-950'
                            : row.rank === 2
                            ? 'bg-slate-300 text-slate-900'
                            : row.rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        )}
                      >
                        #{row.rank}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate flex items-center gap-1.5">
                          <span>{row.full_name}</span>
                          {row.is_me && <span className="text-xs text-emerald-600 dark:text-emerald-400">(You)</span>}
                          {(row.streak ?? 0) > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-300 font-semibold">
                              🔥 {row.streak}d
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {row.student_id} · {row.department_name}
                        </p>
                        {row.badges && row.badges.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {row.badges.slice(0, 3).map((b) => (
                              <span
                                key={b.id}
                                className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/70 dark:bg-white/10 border border-white/40"
                              >
                                {b.icon} {b.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {row.xp ?? row.completed_count * 10} XP
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {row.completed_count} done · +{row.today_completed} today
                      </p>
                    </div>
                  </motion.div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Interactive Daily Gift Box Modal */}
      <AnimatePresence>
        {giftBox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, y: 20 }}
              className="relative w-full max-w-md rounded-3xl border border-amber-400/40 bg-gradient-to-br from-slate-900 via-[#1E1124] to-slate-900 p-7 text-center text-white shadow-2xl"
            >
              {!giftBox.opened ? (
                <div className="space-y-5">
                  <motion.div
                    animate={{ rotate: [-4, 4, -4, 4, 0], scale: [1, 1.08, 1] }}
                    transition={{ repeat: Infinity, duration: 1.6 }}
                    className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-rose-500 shadow-lg shadow-amber-500/30 cursor-pointer"
                    onClick={() => setGiftBox({ ...giftBox, opened: true })}
                  >
                    <Gift className="h-12 w-12 text-slate-950" />
                  </motion.div>
                  <div>
                    <h2 className="text-2xl font-bold">All Tasks Completed Today!</h2>
                    <p className="text-sm text-slate-300 mt-1">
                      You finished your last task of the day. Tap the Gift Box to unwrap your unique daily quote!
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => setGiftBox({ ...giftBox, opened: true })}
                    className="w-full bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-bold hover:opacity-95"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    Open My Gift Box
                  </Button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-5"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40">
                    <Sparkles className="h-8 w-8 text-amber-400" />
                  </div>
                  <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
                    Your Unique Daily Motivation
                  </p>
                  <blockquote className="text-lg sm:text-xl font-semibold leading-relaxed text-white">
                    &ldquo;{giftBox.quote}&rdquo;
                  </blockquote>
                  <p className="text-sm text-amber-300 font-medium">— {giftBox.author}</p>
                  <Button
                    type="button"
                    onClick={() => setGiftBox(null)}
                    className="w-full bg-white text-slate-950 font-semibold hover:bg-slate-200"
                  >
                    Keep Crushing It
                  </Button>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
