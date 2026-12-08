import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Bell,
  BellRing,
  Brain,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  FileText,
  Fingerprint,
  HelpCircle,
  LogOut,
  Mic,
  Moon,
  PlusCircle,
  QrCode,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sun,
  Tags,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { authApi } from '../lib/api';
import { getDeviceLockHash } from '../lib/deviceLock';
import {
  type AppNotifPermission,
  type NotifPrefs,
  NOTIF_PREFS_KEY,
  getAppNotificationPermission,
  readNotifPrefs,
  requestAppNotificationPermission,
  sendAppNotification,
} from '../lib/notifications';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { cn, getMediaUrl } from '../lib/utils';

const PERF_TIER_KEY = 'cpms_perf_tier';

export default function AppSettings() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();

  const isStudent = user?.role === 'student';
  const isSuperAdmin = user?.role === 'super_admin';

  const [perfLite, setPerfLite] = useState(() => {
    try {
      return localStorage.getItem(PERF_TIER_KEY) === 'lite';
    } catch {
      return false;
    }
  });
  const [notifPerm, setNotifPerm] = useState<AppNotifPermission>('default');
  const [prefs, setPrefs] = useState<NotifPrefs>(() => readNotifPrefs());
  const [deviceId, setDeviceId] = useState('...');
  const [hwStatus, setHwStatus] = useState<{ cam?: string; mic?: string; bio?: string }>({});
  const [checkingHw, setCheckingHw] = useState(false);
  const [health, setHealth] = useState<{ status: string; ml_ready: boolean } | null>(null);

  useEffect(() => {
    getAppNotificationPermission().then(setNotifPerm);
    getDeviceLockHash().then((h) => setDeviceId(h.slice(0, 12).toUpperCase()));
    if (!isStudent) {
      import('../lib/api').then(({ default: api }) => {
        api.get('/health/').then(({ data }) => setHealth(data)).catch(() => {});
      });
    }
  }, [isStudent]);

  const togglePerfTier = () => {
    const next = !perfLite;
    setPerfLite(next);
    try {
      if (next) {
        localStorage.setItem(PERF_TIER_KEY, 'lite');
        document.documentElement.setAttribute('data-perf-tier', 'lite');
      } else {
        localStorage.removeItem(PERF_TIER_KEY);
        document.documentElement.removeAttribute('data-perf-tier');
      }
    } catch {
      // ignore storage errors
    }
    addToast(next ? 'Lite Performance Mode enabled (blur disabled).' : 'Full Glass UI Blur enabled.', 'success');
  };

  const togglePref = (key: keyof NotifPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleEnableOrTestNotifs = async () => {
    const perm = notifPerm === 'granted' ? 'granted' : await requestAppNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      await sendAppNotification({
        title: 'KRMU CPMS Alerts Ready',
        body: 'Class alerts, task reminders, and campus updates are active.',
        tag: 'cpms-settings-test',
      });
      addToast('Test notification sent!', 'success');
    } else {
      addToast('Notification permission denied in browser/device settings.', 'error');
    }
  };

  const handleHardwareCheck = async () => {
    setCheckingHw(true);
    let cam = 'Unavailable';
    let mic = 'Unavailable';
    let bio = 'Device Lock Only';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      cam = 'Ready';
      mic = 'Ready';
      s.getTracks().forEach((t) => t.stop());
    } catch {
      cam = 'Permission needed';
      mic = 'Permission needed';
    }
    try {
      if (window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) {
        bio = 'Fingerprint / FaceID Ready';
      }
    } catch {
      // keep fallback
    }
    setHwStatus({ cam, mic, bio });
    setCheckingHw(false);
    addToast('Hardware readiness check completed!', 'info');
  };

  const handleRefreshAppCache = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      }
      addToast('App cache cleared. Reloading latest version...', 'success');
      setTimeout(() => window.location.reload(), 600);
    } catch {
      window.location.reload();
    }
  };

  const handleLogout = async () => {
    try {
      const refresh = localStorage.getItem('refresh');
      await authApi.logout(refresh);
    } catch {
      // ignore
    }
    logout();
    navigate(isStudent ? '/login/student' : '/login/admin', { replace: true });
  };

  const moreTools = isStudent
    ? [
        { to: '/student/profile', label: 'Profile, Photo & Share QR', icon: QrCode },
        { to: '/student/movement', label: 'Student Movement Pass', icon: ArrowRightLeft },
        { to: '/student/complaints', label: 'Campus Problems & Tickets', icon: FileText },
        { to: '/student/raise', label: 'Raise a Campus Issue', icon: PlusCircle },
        { to: '/student/notifications', label: 'Notifications Inbox', icon: Bell },
      ]
    : [
        { to: '/admin/profile', label: 'Profile, Photo & Share QR', icon: QrCode },
        { to: '/admin/movements', label: 'Student Movement Passes', icon: ArrowRightLeft },
        { to: '/admin/analytics', label: 'Analytics & Insights', icon: BarChart3 },
        { to: '/admin/ml-studio', label: 'ML & AI Studio', icon: Brain },
        { to: '/admin/reports', label: 'Reports & Export', icon: ClipboardList },
        ...(isSuperAdmin
          ? [
              { to: '/admin/departments', label: 'Departments & SLA', icon: Building2 },
              { to: '/admin/categories', label: 'Problem Categories', icon: Tags },
              { to: '/admin/users', label: 'Users & Roles', icon: Users },
            ]
          : []),
      ];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <SlidersHorizontal className="h-6 w-6 text-[#5C162E] dark:text-[#F2C6D2]" />
            Settings &amp; Campus Tools
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Preferences, alerts, zero-proxy device lock, and secondary campus utilities.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleLogout} className="gap-1.5">
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
      </div>

      {/* Account Quick Card */}
      <Link to={isStudent ? '/student/profile' : '/admin/profile'} className="glass-box-hover p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {user?.avatar_url ? (
            <img src={getMediaUrl(user.avatar_url)} alt={user.full_name} className="h-12 w-12 rounded-2xl object-cover border border-white/60 shrink-0" />
          ) : (
            <div className="h-12 w-12 rounded-2xl bg-[#5C162E] text-white flex items-center justify-center font-bold text-lg shrink-0">
              {(user?.full_name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="font-semibold text-sm sm:text-base truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email} • Profile, Avatar &amp; Share QR</p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 opacity-60" />
      </Link>

      {/* Secondary Campus Features & Admin Tools */}
      <Card className="glass-box">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" />
            {isStudent ? 'More Campus Tools & Account' : 'Admin & Department Utilities'}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {moreTools.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="glass-subtle p-3 flex items-center justify-between gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
                  <Icon className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2] shrink-0" />
                  {item.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 opacity-50" />
              </Link>
            );
          })}
        </CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Appearance & Performance */}
        <Card className="glass-box">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" /> Appearance &amp; Speed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between glass-subtle p-3">
              <div>
                <p className="text-sm font-semibold">Color Theme</p>
                <p className="text-xs text-slate-500">{dark ? 'Dark Maroon Glass' : 'Light Rose-Gold Glass'}</p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={toggleDark} className="gap-1.5">
                {dark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
                {dark ? 'Light' : 'Dark'}
              </Button>
            </div>

            <div className="flex items-center justify-between glass-subtle p-3">
              <div>
                <p className="text-sm font-semibold">Lite Performance Mode</p>
                <p className="text-xs text-slate-500">Disable blur for faster rendering on older phones</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={perfLite ? 'default' : 'outline'}
                onClick={togglePerfTier}
              >
                {perfLite ? 'Lite ON' : 'Full Glass'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Notifications & Lecture Alerts */}
        <Card className="glass-box">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BellRing className="h-4 w-4 text-emerald-500" /> Notifications &amp; Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center justify-between glass-subtle p-3">
              <div>
                <p className="text-sm font-semibold">Device Push Alerts</p>
                <p className="text-xs text-slate-500">Status: {notifPerm}</p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={handleEnableOrTestNotifs}>
                {notifPerm === 'granted' ? 'Send Test' : 'Enable'}
              </Button>
            </div>

            {[
              { k: 'class10m' as const, label: '10-Min Lecture Room Alerts' },
              { k: 'todoReminders' as const, label: 'To-Do & Streak Reminders' },
              { k: 'movementAlerts' as const, label: 'Movement Pass Timeout Alerts' },
            ].map((row) => (
              <button
                key={row.k}
                type="button"
                onClick={() => togglePref(row.k)}
                className="w-full flex items-center justify-between glass-subtle px-3 py-2.5 text-left"
              >
                <span className="text-xs sm:text-sm font-medium">{row.label}</span>
                <span
                  className={cn(
                    'text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                    prefs[row.k]
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                  )}
                >
                  {prefs[row.k] ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Zero-Proxy Hardware Check */}
        <Card className="glass-box">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Zero-Proxy Device Lock
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="glass-subtle p-3 flex items-center justify-between">
              <span className="text-xs text-slate-500">Device Lock ID</span>
              <span className="font-mono text-xs font-bold">{deviceId}</span>
            </div>

            {hwStatus.cam && (
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="glass-subtle p-2">
                  <Camera className="h-3.5 w-3.5 mx-auto mb-1 text-emerald-500" />
                  <p className="font-semibold">{hwStatus.cam}</p>
                </div>
                <div className="glass-subtle p-2">
                  <Mic className="h-3.5 w-3.5 mx-auto mb-1 text-cyan-500" />
                  <p className="font-semibold">{hwStatus.mic}</p>
                </div>
                <div className="glass-subtle p-2">
                  <Fingerprint className="h-3.5 w-3.5 mx-auto mb-1 text-amber-500" />
                  <p className="font-semibold truncate">{hwStatus.bio}</p>
                </div>
              </div>
            )}

            <Button type="button" size="sm" variant="outline" onClick={handleHardwareCheck} disabled={checkingHw} className="w-full">
              {checkingHw ? 'Testing Camera, Mic & Biometrics...' : 'Test Camera, Mic & Biometrics'}
            </Button>
          </CardContent>
        </Card>

        {/* App Info, PWA Cache & Links */}
        <Card className="glass-box">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-cyan-500" /> App &amp; System Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="glass-subtle p-3 flex items-center justify-between text-xs">
              <span>Build Version</span>
              <span className="font-mono font-bold">{__APP_VERSION__}</span>
            </div>

            {!isStudent && health && (
              <div className="glass-subtle p-3 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-emerald-500" /> API &amp; ML Engine
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {health.status.toUpperCase()} {health.ml_ready ? '• ML Ready' : ''}
                </span>
              </div>
            )}

            <Button type="button" size="sm" variant="outline" onClick={handleRefreshAppCache} className="w-full gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh PWA Cache &amp; Check Updates
            </Button>

            <div className="flex flex-wrap justify-between gap-2 pt-1 text-xs text-slate-500">
              <Link to="/help" className="hover:underline flex items-center gap-1">
                <HelpCircle className="h-3.5 w-3.5" /> Help
              </Link>
              <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
              <Link to="/terms" className="hover:underline">Terms</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
