import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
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
  const [showDetails, setShowDetails] = useState(false);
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
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 px-4 py-8">
      <AmbientBackdrop />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: easeSmooth }}
        className="w-full max-w-md"
      >
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#5C162E] via-[#8C2345] to-[#B8526B]" />
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Student Sign Up</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Create your account to raise complaints
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <GoogleSignInButton portal="student" mode="signup" hideDivider />
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/40 dark:border-white/15" />
              <span className="mx-3 flex-shrink text-xs uppercase tracking-wider text-[#6E6266] dark:text-[#C4B2B8]">
                or register with email
              </span>
              <div className="flex-grow border-t border-white/40 dark:border-white/15" />
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" placeholder="Your full name" {...register('full_name')} className="mt-1" />
                {errors.full_name && <p className="text-sm text-destructive mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="you@krmu.edu.in" {...register('email')} className="mt-1" />
                {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="At least 8 characters" {...register('password')} className="mt-1" />
                {errors.password && <p className="text-sm text-destructive mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <Label htmlFor="password_confirm">Confirm Password</Label>
                <Input id="password_confirm" type="password" placeholder="Re-enter password" {...register('password_confirm')} className="mt-1" />
                {errors.password_confirm && <p className="text-sm text-destructive mt-1">{errors.password_confirm.message}</p>}
              </div>

              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-white/45 dark:border-white/15 bg-white/30 dark:bg-white/5 px-3.5 py-2.5 text-xs font-medium text-[#1F1A1C] dark:text-[#F7F2F0] transition hover:bg-white/45 dark:hover:bg-white/10"
              >
                <span>Add college details (optional)</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence initial={false}>
                {showDetails && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: easeSmooth }}
                    className="space-y-3 overflow-hidden"
                  >
                    <div>
                      <Label htmlFor="student_id">Student ID</Label>
                      <Input id="student_id" {...register('student_id')} className="mt-1" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="course">Course</Label>
                        <Input id="course" {...register('course')} className="mt-1" />
                      </div>
                      <div>
                        <Label htmlFor="year">Year</Label>
                        <Input id="year" {...register('year')} className="mt-1" />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="department">Department</Label>
                      <Select id="department" {...register('department')} className="mt-1">
                        <option value="">Select</option>
                        {depts.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </Select>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button type="submit" className="w-full bg-[#5C162E] hover:bg-[#8C2345] text-white" disabled={loading}>
                {loading ? 'Creating account...' : 'Sign Up'}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-[#6E6266] dark:text-[#C4B2B8]">
              Already have an account? <Link to="/login/student" className="text-[#5C162E] dark:text-[#DFC1B7] font-semibold hover:underline">Sign In</Link>
            </p>
            <p className="mt-2 text-center">
              <Link to="/" className="text-xs text-[#6E6266] dark:text-[#C4B2B8] hover:underline">← Back to Home</Link>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
