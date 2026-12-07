import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Brain,
  CheckCircle2,
  FileText,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { authApi, dashboardApi, movementsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { useToast } from '../../components/Toast';
import { ProfileAvatarBanner, ShareAppQRCard } from '../../components/ProfileExtras';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

const schema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters'),
});

type FormData = z.infer<typeof schema>;

export default function AdminProfile() {
  const navigate = useNavigate();
  const { user, refreshUser, setUser, logout } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [delConfirmOpen, setDelConfirmOpen] = useState(false);
  const [delInput, setDelInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [ops, setOps] = useState({
    complaintsTotal: 0,
    complaintsPending: 0,
    movementsActive: 0,
    movementsOverdue: 0,
  });

  useEffect(() => {
    let active = true;
    Promise.allSettled([dashboardApi.stats(), movementsApi.analytics()]).then(([cRes, mRes]) => {
      if (!active) return;
      setOps({
        complaintsTotal: cRes.status === 'fulfilled' ? cRes.value.data?.total ?? 0 : 0,
        complaintsPending: cRes.status === 'fulfilled' ? cRes.value.data?.by_status?.pending ?? 0 : 0,
        movementsActive: mRes.status === 'fulfilled' ? mRes.value.data?.active_out ?? 0 : 0,
        movementsOverdue: mRes.status === 'fulfilled' ? mRes.value.data?.overdue ?? 0 : 0,
      });
    });
    return () => {
      active = false;
    };
  }, []);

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

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    values: user ? { full_name: user.full_name } : undefined,
  });

  const {
    register: regPw,
    handleSubmit: handlePwSubmit,
    reset: resetPw,
    formState: { errors: pwErrors },
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: FormData) => {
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
      addToast('Password updated successfully.', 'success');
      resetPw();
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> } };
      const d = e?.response?.data;
      const msg = d ? Object.values(d).flat().join(' ') : 'Failed to change password.';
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
          <h1 className="font-heading text-2xl font-bold">Staff Profile & Command Controls</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage your faculty/admin identity, operational shortcuts, theme, and account security.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            logout();
            navigate('/login/admin', { replace: true });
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

      {/* Admin Operations Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Role Access</p>
              <p className="text-base font-bold capitalize mt-1">{user.role.replace('_', ' ')}</p>
              <p className="text-[11px] text-slate-500 truncate">{user.department_name || 'All Departments'}</p>
            </div>
            <ShieldCheck className="h-7 w-7 text-emerald-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Scoped Complaints</p>
              <p className="text-2xl font-bold mt-0.5">{ops.complaintsTotal}</p>
              <p className="text-[11px] text-slate-500">{ops.complaintsPending} pending</p>
            </div>
            <FileText className="h-7 w-7 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Active Out-of-Class</p>
              <p className="text-2xl font-bold mt-0.5">{ops.movementsActive}</p>
              <p className="text-[11px] text-slate-500">{ops.movementsOverdue} overdue</p>
            </div>
            <ArrowRightLeft className="h-7 w-7 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">ML & AI Studio</p>
              <p className="text-sm font-bold mt-1">Active</p>
              <p className="text-[11px] text-slate-500">Triage & analytics</p>
            </div>
            <Brain className="h-7 w-7 text-indigo-500" />
          </CardContent>
        </Card>
      </div>

      {/* Preferences & Quick Actions */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" onClick={toggleDark} className="gap-2">
            {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            {dark ? 'Light Mode' : 'Dark Mode'}
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/movements">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <ArrowRightLeft className="h-4 w-4" /> Movement Queue
              </Button>
            </Link>
            <Link to="/admin/complaints">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <FileText className="h-4 w-4" /> Complaints
              </Button>
            </Link>
            <Link to="/admin/ml-studio">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <Brain className="h-4 w-4" /> ML & AI Studio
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
                  <span>{user.email} · Role: {user.role.replace('_', ' ')}</span>
                  {user.department_name ? <span>· {user.department_name}</span> : null}
                  {user.is_email_verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Verified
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
              <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save Profile'}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{hasPassword ? 'Change Password' : 'Set a Local Password'}</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">Update your administrator password</p>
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
                {pwLoading ? 'Updating...' : 'Update Password'}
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
            Permanently remove your staff account. (Blocked if you are the last active Super Admin.)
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
