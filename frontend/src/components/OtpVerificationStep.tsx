import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, RefreshCw } from 'lucide-react';
import { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export default function OtpVerificationStep({
  email,
  purpose,
  portal,
  onBack,
}: {
  email: string;
  purpose: 'signup' | 'login_2fa';
  portal?: 'student' | 'admin';
  onBack?: () => void;
}) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(45);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otp.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      addToast('Enter the 6-digit OTP sent to your email.', 'error');
      return;
    }
    setVerifying(true);
    try {
      const { data: res } = await authApi.verifyOtp({
        email,
        otp: cleaned,
        purpose,
        ...(portal ? { portal } : {}),
      });
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast('Email verified! Welcome.', 'success');
      navigate(res.role === 'student' ? '/student' : '/admin', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Invalid or expired OTP.';
      addToast(String(msg), 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const { data } = await authApi.resendOtp({ email, purpose });
      addToast(data.detail || 'New OTP sent to your email.', 'success');
      setCooldown(45);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Could not resend OTP.';
      addToast(String(msg), 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-sm">
        <p className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4" />
          {purpose === 'signup' ? 'Verify Your Email Address' : 'Two-Factor Verification'}
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Enter the 6-digit OTP sent to <strong>{email}</strong>
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <Label htmlFor="otp">6-Digit OTP Code</Label>
          <Input
            id="otp"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="mt-1 text-center text-lg tracking-[0.4em] font-mono"
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={verifying}>
          {verifying ? 'Verifying...' : 'Verify OTP & Sign In'}
        </Button>
      </form>

      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          disabled={cooldown > 0 || resending}
          onClick={handleResend}
          className="inline-flex items-center gap-1 text-emerald-600 hover:underline disabled:opacity-50 disabled:no-underline"
        >
          <RefreshCw className={`h-3 w-3 ${resending ? 'animate-spin' : ''}`} />
          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
        </button>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
          >
            ← Back
          </button>
        )}
      </div>
    </div>
  );
}
