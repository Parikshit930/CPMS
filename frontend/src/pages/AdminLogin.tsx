import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Building2, Moon, Sun } from 'lucide-react';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';
import api, { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../components/Toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import GoogleSignInButton from '../components/GoogleSignInButton';
import WhatsAppOtpLogin from '../components/WhatsAppOtpLogin';

const passwordSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password required'),
});

type PasswordFormData = z.infer<typeof passwordSchema>;

export default function AdminLogin() {
  const navigate = useNavigate();
  const { user, setUser, loading: authLoading } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    authApi.warmup();
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === 'student') navigate('/student', { replace: true });
      else navigate('/admin', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: PasswordFormData) => {
    setLoading(true);
    try {
      const { data: res } = await api.post('/auth/login/', { ...data, portal: 'admin' });
      if (res.role === 'student') {
        addToast('This is the Department Portal. Please sign in through the Student Portal.', 'error');
        return;
      }
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast('Login successful', 'success');
      navigate('/admin');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Login failed';
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F3F0] dark:bg-[#131412]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#805600] dark:border-[#F7BC62] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 px-4">
      <AmbientBackdrop />
      <button
        type="button"
        onClick={toggleDark}
        aria-label="Toggle color theme"
        className="absolute top-4 right-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/75 backdrop-blur-md text-[#1B1C1A] shadow-sm hover:bg-white dark:border-white/10 dark:bg-[#1F201E]/75 dark:text-[#E4E2DF] dark:hover:bg-[#2A2A28] transition-all"
      >
        {dark ? <Sun className="h-4 w-4 text-[#F7BC62]" /> : <Moon className="h-4 w-4" />}
      </button>
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: easeSmooth }}
        className="w-full max-w-md"
      >
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#4A2B2F] via-[#8C2345] to-[#E5A952]" />
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-14 h-14 rounded-lg bg-[#FFEEDB] text-[#442C00] border border-[#805600]/30 dark:bg-[#875A00]/40 dark:text-[#FFDBA9] dark:border-[#F7BC62]/30 flex items-center justify-center mb-3 shadow-sm">
              <Building2 className="h-8 w-8" />
            </div>
            <CardTitle className="font-headline text-2xl text-[#1B1C1A] dark:text-[#E4E2DF]">Department Portal</CardTitle>
            <p className="text-sm text-[#44474D] dark:text-[#C4C6CE]">Sign in to manage complaints &amp; reports</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} className="mt-1" placeholder="admin@nexora.app" />
                {errors.email && <p className="text-sm text-rose-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...register('password')} className="mt-1" />
                {errors.password && <p className="text-sm text-rose-600 mt-1">{errors.password.message}</p>}
              </div>
              <div className="flex justify-end">
                <Link to="/forgot-password" className="text-sm text-[#805600] dark:text-[#F7BC62] hover:underline font-medium">Forgot password?</Link>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in to Department Portal'}
              </Button>
            </form>
            <div className="mt-4 space-y-2.5">
              <GoogleSignInButton portal="admin" />
              <WhatsAppOtpLogin portal="admin" />
            </div>
            <p className="mt-4 text-center text-sm text-[#44474D] dark:text-[#C4C6CE]">
              New? <Link to="/signup/admin" className="text-[#805600] dark:text-[#F7BC62] font-semibold hover:underline">Register</Link>
              {' · '}
              Students: <Link to="/login/student" className="text-[#0B1F3A] dark:text-[#B5C7EA] font-semibold hover:underline">Student Portal</Link>
            </p>
            <p className="mt-2 text-center">
              <Link to="/" className="text-xs text-[#44474D] dark:text-[#C4C6CE] hover:text-[#0B1F3A] dark:hover:text-[#B5C7EA]">← Back to Portal Selection</Link>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
