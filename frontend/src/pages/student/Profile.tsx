import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CheckCircle2,
  FileText,
  Gift,
  ListTodo,
  LogOut,
  Moon,
  Sun,
  Trash2,
  Trophy,
  ArrowRightLeft,
} from 'lucide-react';
import { authApi, dashboardApi, movementsApi, todosApi } from '../../lib/api';
import {
  type AppNotifPermission,
  getAppNotificationPermission,
  requestAppNotificationPermission,
  sendAppNotification,
} from '../../lib/notifications';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { useToast } from '../../components/Toast';
import { ProfileAvatarBanner, ShareAppQRCard } from '../../components/ProfileExtras';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

const profileSchema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters'),
  student_id: z.string().optional(),
  course: z.string().optional(),
  year: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function StudentProfile() {
  const navigate = useNavigate();
  const { user, refreshUser, setUser, logout } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [delConfirmOpen, setDelConfirmOpen] = useState(false);
  const [delInput, setDelInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [stats, setStats] = useState({
    complaintsTotal: 0,
    complaintsResolved: 0,
    rank: null as number | null,
    totalStudents: 0,
    tasksCompleted: 0,
    giftUnlocked: false,
    movementsTotal: 0,
  });
  const [notifPerm, setNotifPerm] = useState<AppNotifPermission>('default');

  useEffect(() => {
    getAppNotificationPermission().then(setNotifPerm);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      dashboardApi.stats(),
      todosApi.list({ all: 'true' }),
      todosApi.leaderboard(),
      movementsApi.list(),
    ]).then(([cRes, tRes, lRes, mRes]) => {
      if (!active) return;
      setStats({
        complaintsTotal: cRes.status === 'fulfilled' ? cRes.value.data?.total ?? 0 : 0,
        complaintsResolved: cRes.status === 'fulfilled' ? cRes.value.data?.by_status?.resolved ?? 0 : 0,
        tasksCompleted: tRes.status === 'fulfilled' ? tRes.value.data?.summary?.total_completed_all_time ?? 0 : 0,
        giftUnlocked: tRes.status === 'fulfilled' ? Boolean(tRes.value.data?.summary?.gift_claimed_today) : false,
        rank: lRes.status === 'fulfilled' ? lRes.value.data?.my_rank?.rank ?? null : null,
        totalStudents: lRes.status === 'fulfilled' ? lRes.value.data?.total_students ?? 0 : 0,
        movementsTotal: mRes.status === 'fulfilled' ? mRes.value.data?.count ?? (mRes.value.data?.results?.length ?? 0) : 0,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEnableNotifs = async () => {
    const perm = await requestAppNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      await sendAppNotification({
        title: 'Nexora Reminders Active',
        body: 'Task, movement timeout, and campus updates enabled with sound!',
        tag: 'cpms-profile-alert',
      });
      addToast('Device notifications enabled with sound!', 'success');
    } else {
      addToast('Notification permission declined.', 'error');
    }
  };

  const hasPassword = user?.has_password !== false;

  const passwordSchema = z.object({
    old_password: hasPassword ? z.string().min(1, 'Current password required') : z.string().optional(),
    new_password: z.string().min(8, 'New password must be at least 8 characters'),
    confirm_password: z.string(),
  }).refine((d) => d.new_password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

  type PasswordFormData = z.infer<typeof passwordSchema>;

  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    values: user ? {
      full_name: user.full_name,
      student_id: user.student_id ?? '',
      course: user.course ?? '',
      year: user.year ?? '',
    } : undefined,
  });

  const {
    register: regPw,
    handleSubmit: handlePwSubmit,
    reset: resetPw,
    formState: { errors: pwErrors },
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: ProfileFormData) => {
    setLoading(true);
    try {
      await authApi.updateMe(data);
      await refreshUser();
      addToast('Profile updated.', 'success');
    } catch {
      addToast('Update failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onChangePassword = async (data: PasswordFormData) => {
    setPwLoading(true);
    try {
      await authApi.changePassword({
        old_password: data.old_password || '',
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      await refreshUser();
      addToast(hasPassword ? 'Password changed successfully.' : 'Password set successfully.', 'success');
      resetPw();
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> } };
      const d = e?.response?.data;
      const msg = d ? Object.values(d).flat().join(' ') : 'Failed to update password.';
      addToast(String(msg), 'error');
    } finally {
      setPwLoading(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      const refresh = localStorage.getItem('refresh');
      await authApi.deleteMe(
        hasPassword
          ? { password: delInput, refresh }
          : { confirmation: delInput, refresh }
      );
      localStorage.removeItem('access');
      localStorage.removeItem('refresh');
      setUser(null);
      addToast('Your account has been permanently deleted.', 'success');
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Failed to delete account.';
      addToast(String(msg), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Student Profile & Preferences</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage your academic identity, campus stats, notifications, and account security.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            logout();
            navigate('/login/student', { replace: true });
          }}
          className="gap-2 self-start sm:self-auto"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>

      {/* Profile Picture & Identity */}
      <ProfileAvatarBanner />

      {/* Share App QR Card */}
      <ShareAppQRCard />

      {/* Activity & Rank Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Campus Rank</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {stats.rank ? `#${stats.rank}` : '—'}
              </p>
              <p className="text-[11px] text-slate-500">of {stats.totalStudents} students</p>
            </div>
            <Trophy className="h-7 w-7 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tasks Completed</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {stats.tasksCompleted}
              </p>
              <p className="text-[11px] text-slate-500">To-Do score</p>
            </div>
            <ListTodo className="h-7 w-7 text-emerald-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">My Complaints</p>
              <p className="text-2xl font-bold mt-0.5">{stats.complaintsTotal}</p>
              <p className="text-[11px] text-slate-500">{stats.complaintsResolved} resolved</p>
            </div>
            <FileText className="h-7 w-7 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Movement & Gift</p>
              <p className="text-lg font-bold mt-0.5">{stats.movementsTotal} Passes</p>
              <p className="text-[11px] text-slate-500">
                {stats.giftUnlocked ? 'Daily Gift Unlocked' : 'Finish tasks for Gift'}
              </p>
            </div>
            <Gift className="h-7 w-7 text-rose-500" />
          </CardContent>
        </Card>
      </div>

      {/* Preferences & Quick Actions */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={toggleDark} className="gap-2">
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {dark ? 'Light Mode' : 'Dark Mode'}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleEnableNotifs} className="gap-2">
              {notifPerm === 'granted' ? <BellRing className="h-4 w-4 text-emerald-500" /> : <Bell className="h-4 w-4" />}
              {notifPerm === 'granted' ? 'Device Reminders On' : 'Enable Device Reminders'}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/student/todos">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <ListTodo className="h-4 w-4" /> To-Do & Rank
              </Button>
            </Link>
            <Link to="/student/movement">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <ArrowRightLeft className="h-4 w-4" /> Movement Pass
              </Button>
            </Link>
            <Link to="/student/complaints">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <FileText className="h-4 w-4" /> My Complaints
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              {user.avatar_url && (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
                />
              )}
              <div>
                <CardTitle>Your details</CardTitle>
                <p className="text-sm text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                  <span>{user.email}</span>
                  {user.is_email_verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Verified {user.auth_provider === 'google' ? 'Google' : 'Email'}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label>Full Name</Label>
                <Input {...register('full_name')} className="mt-1" />
                {errors.full_name && <p className="text-sm text-destructive mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <Label>Student ID (optional)</Label>
                <Input {...register('student_id')} className="mt-1" />
              </div>
              <div>
                <Label>Course (optional)</Label>
                <Input {...register('course')} className="mt-1" />
              </div>
              <div>
                <Label>Year (optional)</Label>
                <Input {...register('year')} className="mt-1" />
              </div>
              <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save Profile'}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{hasPassword ? 'Change Password' : 'Set a Local Password'}</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {hasPassword
                ? 'Keep your account secure with a strong password'
                : 'You signed in via Google. Optionally set a password for email login too.'}
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePwSubmit(onChangePassword)} className="space-y-4">
              {hasPassword && (
                <div>
                  <Label>Current Password</Label>
                  <Input type="password" {...regPw('old_password')} className="mt-1" />
                  {pwErrors.old_password && <p className="text-sm text-destructive mt-1">{pwErrors.old_password.message}</p>}
                </div>
              )}
              <div>
                <Label>New Password</Label>
                <Input type="password" {...regPw('new_password')} className="mt-1" />
                {pwErrors.new_password && <p className="text-sm text-destructive mt-1">{pwErrors.new_password.message}</p>}
              </div>
              <div>
                <Label>Confirm New Password</Label>
                <Input type="password" {...regPw('confirm_password')} className="mt-1" />
                {pwErrors.confirm_password && <p className="text-sm text-destructive mt-1">{pwErrors.confirm_password.message}</p>}
              </div>
              <Button type="submit" variant="outline" disabled={pwLoading}>
                {pwLoading ? 'Updating...' : hasPassword ? 'Update Password' : 'Set Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>

      <Card className="border-rose-200 dark:border-rose-900/60">
        <CardHeader>
          <CardTitle className="text-rose-600 flex items-center gap-2 text-lg">
            <Trash2 className="h-5 w-5" /> Danger Zone — Delete Account
          </CardTitle>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Permanently deletes your account and all complaints you submitted. This action cannot be undone.
          </p>
        </CardHeader>
        <CardContent>
          {!delConfirmOpen ? (
            <Button type="button" variant="destructive" onClick={() => setDelConfirmOpen(true)} className="gap-2">
              <Trash2 className="h-4 w-4" /> Delete My Account
            </Button>
          ) : (
            <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md">
              <div>
                <Label>
                  {hasPassword
                    ? 'Enter your current password to confirm'
                    : 'Type DELETE to confirm permanent deletion'}
                </Label>
                <Input
                  type={hasPassword ? 'password' : 'text'}
                  value={delInput}
                  onChange={(e) => setDelInput(e.target.value)}
                  placeholder={hasPassword ? 'Current password' : 'DELETE'}
                  className="mt-1"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="destructive" disabled={deleting}>
                  {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
                </Button>
                <Button type="button" variant="outline" onClick={() => { setDelConfirmOpen(false); setDelInput(''); }}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
