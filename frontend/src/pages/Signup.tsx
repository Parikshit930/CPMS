import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';
import { authApi, departmentsApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select } from '../components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import GoogleSignInButton from '../components/GoogleSignInButton';

const schema = z.object({
  email: z.string().email('Invalid email'),
  full_name: z.string().min(2, 'Name required'),
  password: z.string().min(8, 'At least 8 characters'),
  password_confirm: z.string(),
  student_id: z.string().optional(),
  course: z.string().optional(),
  year: z.string().optional(),
  department: z.union([z.string(), z.number()]).optional(),
}).refine((d) => d.password === d.password_confirm, {
  message: 'Passwords do not match',
  path: ['password_confirm'],
});

type FormData = z.infer<typeof schema>;

export default function Signup() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [depts, setDepts] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    departmentsApi.list()
      .then(({ data }) => setDepts(Array.isArray(data) ? data : (data?.results ?? [])))
      .catch(() => setDepts([]));
  }, []);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        email: data.email,
        full_name: data.full_name,
        password: data.password,
        password_confirm: data.password_confirm,
        student_id: data.student_id || '',
        course: data.course || '',
        year: data.year || '',
      };
      const deptId = data.department ? Number(data.department) : 0;
      if (deptId > 0) payload.department = deptId;
      const { data: res } = await authApi.register(payload);
      if (res.access && res.refresh && res.user) {
        localStorage.setItem('access', res.access);
        localStorage.setItem('refresh', res.refresh);
        setUser(res.user);
        addToast('Account created! Welcome.', 'success');
        navigate('/student', { replace: true });
      } else {
        addToast(res.message || 'Account created! Please sign in.', 'success');
        navigate('/login/student', { replace: true });
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> }; message?: string };
      let msg = 'Registration failed';
      if (e?.response?.data) {
        const d = e.response.data as Record<string, unknown>;
        if (typeof d.detail === 'string') msg = d.detail;
        else msg = Object.entries(d)
          .map(([, v]) => (Array.isArray(v) ? v.join(', ') : String(v)))
          .join(' ');
      } else if (e?.message) msg = e.message;
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-b from-[#F5F3F0]/80 via-[#FBF9F6]/70 to-[#F5F3F0]/80 dark:from-[#131412]/90 dark:via-[#1B1C1A]/85 dark:to-[#131412]/90 px-4 py-8">
      <AmbientBackdrop />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: easeSmooth }}
        className="w-full max-w-md"
      >
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#0B1F3A] to-[#1F314D] dark:from-[#B5C7EA] dark:to-[#4D5F7D]" />
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Student Sign Up</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Create your account to raise complaints
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} className="mt-1" />
                {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" {...register('full_name')} className="mt-1" />
                {errors.full_name && <p className="text-sm text-destructive mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...register('password')} className="mt-1" />
                {errors.password && <p className="text-sm text-destructive mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <Label htmlFor="password_confirm">Confirm Password</Label>
                <Input id="password_confirm" type="password" {...register('password_confirm')} className="mt-1" />
                {errors.password_confirm && <p className="text-sm text-destructive mt-1">{errors.password_confirm.message}</p>}
              </div>
              <div>
                <Label htmlFor="student_id">Student ID (optional)</Label>
                <Input id="student_id" {...register('student_id')} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="course">Course (optional)</Label>
                <Input id="course" {...register('course')} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="year">Year (optional)</Label>
                <Input id="year" {...register('year')} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="department">Department (optional)</Label>
                <Select id="department" {...register('department')} className="mt-1">
                  <option value="">Select</option>
                  {depts.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                {loading ? 'Creating account...' : 'Sign Up'}
              </Button>
            </form>
            <div className="mt-4">
              <GoogleSignInButton portal="student" />
            </div>
            <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
              Already have an account? <Link to="/login/student" className="text-emerald-600 font-semibold hover:underline">Sign In</Link>
            </p>
            <p className="mt-2 text-center">
              <Link to="/" className="text-xs text-slate-500 hover:text-slate-700">← Back to Home</Link>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
