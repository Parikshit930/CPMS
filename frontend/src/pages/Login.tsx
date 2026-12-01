import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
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

export default function Login() {
  const navigate = useNavigate();
  const { user, setUser, loading: authLoading } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{ email: string; purpose: 'signup' | 'login_2fa' } | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(user.role === 'student' ? '/student' : '/admin', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const { data: res } = await api.post('/auth/login/', data);
      if (res.requires_otp) {
        setOtpChallenge({ email: res.email, purpose: res.purpose || 'login_2fa' });
        addToast(res.detail || 'Enter the 6-digit OTP sent to your email.', 'info');
        return;
      }
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast('Login successful', 'success');
      if (res.role === 'student') navigate('/student');
      else navigate('/admin');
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
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900 px-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Student / Admin Login</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">Use your email and password</p>
          </CardHeader>
          <CardContent>
            {otpChallenge ? (
              <OtpVerificationStep
                email={otpChallenge.email}
                purpose={otpChallenge.purpose}
                onBack={() => setOtpChallenge(null)}
              />
            ) : (
              <>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" {...register('email')} className="mt-1" />
                    {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" {...register('password')} className="mt-1" />
                    {errors.password && <p className="text-sm text-destructive mt-1">{errors.password.message}</p>}
                  </div>
                  <div className="flex justify-end">
                    <Link to="/forgot-password" className="text-sm text-accent hover:underline">Forgot password?</Link>
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? 'Logging in...' : 'Login'}
                  </Button>
                </form>
                <div className="mt-4">
                  <GoogleSignInButton portal="student" />
                </div>
                <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
                  New student? <Link to="/signup" className="text-accent font-medium hover:underline">Sign up</Link>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
