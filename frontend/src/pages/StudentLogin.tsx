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

const passwordSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password required'),
});

type PasswordFormData = z.infer<typeof passwordSchema>;

export default function StudentLogin() {
  const navigate = useNavigate();
  const { user, setUser, loading: authLoading } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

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
      const { data: res } = await api.post('/auth/login/', { ...data, portal: 'student' });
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
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Login failed';
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-krmu-surface-low">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-krmu-navy border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-krmu-surface-low via-krmu-surface to-krmu-surface-low px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <Card className="border border-krmu-outline-variant shadow-xl bg-white overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-krmu-navy to-krmu-navy-light" />
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-14 h-14 rounded-lg bg-krmu-navy text-white flex items-center justify-center mb-3 shadow-sm">
              <GraduationCap className="h-8 w-8" />
            </div>
            <CardTitle className="font-headline text-2xl text-krmu-ink">Student Portal</CardTitle>
            <p className="text-sm text-krmu-muted">Sign in to raise &amp; track complaints</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} className="mt-1" placeholder="student@krmu.edu" />
                {errors.email && <p className="text-sm text-rose-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...register('password')} className="mt-1" />
                {errors.password && <p className="text-sm text-rose-600 mt-1">{errors.password.message}</p>}
              </div>
              <div className="flex justify-end">
                <Link to="/forgot-password" className="text-sm text-krmu-gold hover:underline font-medium">Forgot password?</Link>
              </div>
              <Button type="submit" className="w-full bg-krmu-navy hover:bg-krmu-navy-light text-white" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in to Student Portal'}
              </Button>
            </form>
            <div className="mt-4">
              <GoogleSignInButton portal="student" />
            </div>
            <p className="mt-4 text-center text-sm text-krmu-muted">
              New student? <Link to="/signup" className="text-krmu-navy font-semibold hover:underline">Sign up</Link>
            </p>
            <p className="mt-2 text-center">
              <Link to="/" className="text-xs text-krmu-muted hover:text-krmu-navy">← Back to Portal Selection</Link>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
