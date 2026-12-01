import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { authApi } from '../lib/api';
import { useToast } from '../components/Toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

const emailSchema = z.object({ email: z.string().email('Invalid email') });
type EmailFormData = z.infer<typeof emailSchema>;

const resetSchema = z.object({
  otp: z.string().length(6, 'Enter the 6-digit OTP'),
  new_password: z.string().min(8, 'At least 8 characters'),
  confirm: z.string(),
}).refine((d) => d.new_password === d.confirm, {
  message: 'Passwords do not match',
  path: ['confirm'],
});
type ResetFormData = z.infer<typeof resetSchema>;

export default function ForgotPassword() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'email' | 'otp' | 'done'>('email');
  const [targetEmail, setTargetEmail] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<EmailFormData>({
    resolver: zodResolver(emailSchema),
  });

  const {
    register: regReset,
    handleSubmit: handleResetSubmit,
    formState: { errors: resetErrors },
  } = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema),
  });

  const onSendOtp = async (data: EmailFormData) => {
    setLoading(true);
    try {
      const { data: res } = await authApi.forgotPassword(data.email);
      setTargetEmail(data.email.trim().toLowerCase());
      setStep('otp');
      addToast(res.detail || '6-digit reset OTP sent to your email.', 'success');
    } catch {
      addToast('Could not send OTP right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onResetPassword = async (data: ResetFormData) => {
    setLoading(true);
    try {
      await authApi.resetPassword({
        email: targetEmail,
        otp: data.otp.trim(),
        new_password: data.new_password,
      });
      addToast('Password has been reset. You can sign in now.', 'success');
      setStep('done');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; new_password?: string[] } } })?.response?.data?.detail ||
        (err as { response?: { data?: { new_password?: string[] } } })?.response?.data?.new_password?.[0] ||
        'Invalid or expired OTP.';
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900 px-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Forgot Password</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {step === 'email' && 'Enter your email to receive a 6-digit reset OTP'}
              {step === 'otp' && `Enter the 6-digit OTP sent to ${targetEmail}`}
              {step === 'done' && 'Your password has been updated'}
            </p>
          </CardHeader>
          <CardContent>
            {step === 'email' && (
              <form onSubmit={handleSubmit(onSendOtp)} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" {...register('email')} className="mt-1" />
                  {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Sending OTP...' : 'Send 6-Digit Reset OTP'}
                </Button>
                <p className="text-center text-xs text-slate-500">
                  <Link to="/login/student" className="hover:underline">← Back to Login</Link>
                </p>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleResetSubmit(onResetPassword)} className="space-y-4">
                <div>
                  <Label htmlFor="otp">6-Digit OTP</Label>
                  <Input
                    id="otp"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    {...regReset('otp')}
                    className="mt-1 text-center text-lg tracking-[0.4em] font-mono"
                  />
                  {resetErrors.otp && <p className="text-sm text-destructive mt-1">{resetErrors.otp.message}</p>}
                </div>
                <div>
                  <Label htmlFor="new_password">New Password</Label>
                  <Input id="new_password" type="password" {...regReset('new_password')} className="mt-1" />
                  {resetErrors.new_password && <p className="text-sm text-destructive mt-1">{resetErrors.new_password.message}</p>}
                </div>
                <div>
                  <Label htmlFor="confirm">Confirm New Password</Label>
                  <Input id="confirm" type="password" {...regReset('confirm')} className="mt-1" />
                  {resetErrors.confirm && <p className="text-sm text-destructive mt-1">{resetErrors.confirm.message}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Resetting...' : 'Verify OTP & Reset Password'}
                </Button>
                <div className="flex justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => authApi.resendOtp({ email: targetEmail, purpose: 'password_reset' })
                      .then(() => addToast('New OTP sent.', 'success'))
                      .catch((e) => addToast(e?.response?.data?.detail || 'Wait before resending.', 'error'))}
                    className="text-emerald-600 hover:underline"
                  >
                    Resend OTP
                  </button>
                  <button type="button" onClick={() => setStep('email')} className="text-slate-500 hover:underline">
                    Change email
                  </button>
                </div>
              </form>
            )}

            {step === 'done' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Password reset successful. Sign in with your new password below.
                </p>
                <div className="flex gap-2">
                  <Link to="/login/student" className="flex-1"><Button variant="outline" className="w-full">Student Login</Button></Link>
                  <Link to="/login/admin" className="flex-1"><Button variant="outline" className="w-full">Department Login</Button></Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
