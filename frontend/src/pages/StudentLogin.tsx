import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { GraduationCap } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import GoogleSignInButton from '../components/GoogleSignInButton';
import OtpVerificationStep from '../components/OtpVerificationStep';

const schema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password required'),
});

type FormData = z.infer<typeof schema>;

export default function StudentLogin() {
  const navigate = useNavigate();
  const { user, setUser, loading: authLoading } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{ email: string; purpose: 'signup' | 'login_2fa' } | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === 'student') navigate('/student', { replace: true });
      else navigate('/admin', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const { data: res } = await api.post('/auth/login/', { ...data, portal: 'student' });
      if (res.requires_otp) {
        setOtpChallenge({ email: res.email, purpose: res.purpose || 'login_2fa' });
        addToast(res.detail || 'Enter the 6-digit OTP sent to your email.', 'info');
        return;
      }
      if (res.role !== 'student') {
        addToast('This is the Student Portal. Please sign in through the Department Portal.', 'error');
        return;
      }
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast('Login successful', 'success');
      navigate('/student');
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { detail?: string; requires_otp?: boolean; purpose?: 'signup' | 'login_2fa'; email?: string } };
      };
      const d = e?.response?.data;
      if (d?.requires_otp && d.email) {
        setOtpChallenge({ email: d.email, purpose: d.purpose || 'signup' });
        addToast(d.detail || 'Verify your email with the OTP sent to your inbox.', 'info');
        return;
      }
      const msg = d?.detail || 'Login failed';
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur overflow-hidden">
          <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-3">
              <GraduationCap className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <CardTitle className="font-heading text-2xl text-slate-800 dark:text-white">Student Portal</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">Sign in to raise & track complaints</p>
          </CardHeader>
          <CardContent>
            {otpChallenge ? (
              <OtpVerificationStep
                email={otpChallenge.email}
                purpose={otpChallenge.purpose}
                portal="student"
                onBack={() => setOtpChallenge(null)}
              />
            ) : (
              <>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" {...register('email')} className="mt-1" placeholder="your.email@gmail.com" />
                    {errors.email && <p className="text-sm text-rose-600 mt-1">{errors.email.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" {...register('password')} className="mt-1" />
                    {errors.password && <p className="text-sm text-rose-600 mt-1">{errors.password.message}</p>}
                  </div>
                  <div className="flex justify-end">
                    <Link to="/forgot-password" className="text-sm text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline">Forgot password?</Link>
                  </div>
                  <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" disabled={loading}>
                    {loading ? 'Signing in...' : 'Sign In'}
                  </Button>
                </form>
                <div className="mt-4">
                  <GoogleSignInButton portal="student" />
                </div>
                <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
                  New student? <Link to="/signup" className="text-emerald-600 font-semibold hover:underline dark:text-emerald-400">Sign up</Link>
                </p>
                <p className="mt-2 text-center">
                  <Link to="/" className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400">← Back to Home</Link>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
