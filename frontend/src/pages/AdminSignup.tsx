import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Building2 } from 'lucide-react';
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

const schema = z.object({
  email: z.string().email('Invalid email'),
  full_name: z.string().min(2, 'Name required'),
  password: z.string().min(8, 'At least 8 characters'),
  password_confirm: z.string(),
  department: z.coerce.number().min(1, 'Select your department'),
  registration_code: z.string().optional(),
}).refine((d) => d.password === d.password_confirm, {
  message: 'Passwords do not match',
  path: ['password_confirm'],
});

type FormData = z.infer<typeof schema>;

export default function AdminSignup() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingDepts, setLoadingDepts] = useState(true);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    departmentsApi.list()
      .then(({ data }) => setDepartments(Array.isArray(data) ? data : (data?.results ?? [])))
      .catch(() => setDepartments([]))
      .finally(() => setLoadingDepts(false));
  }, []);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as any,
    defaultValues: { department: 0, registration_code: '' },
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const { data: res } = await authApi.registerAdmin({
        email: data.email,
        full_name: data.full_name,
        password: data.password,
        password_confirm: data.password_confirm,
        department: data.department,
        registration_code: data.registration_code || '',
      });
      if (res.access && res.refresh && res.user) {
        localStorage.setItem('access', res.access);
        localStorage.setItem('refresh', res.refresh);
        setUser(res.user);
        addToast('Staff account created! Welcome.', 'success');
        navigate('/admin', { replace: true });
      } else {
        addToast(res.message || 'Staff account created! Please sign in.', 'success');
        navigate('/login/admin', { replace: true });
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> }; message?: string };
      let msg = 'Registration failed';
      if (e?.response?.data) {
        const d = e.response.data as Record<string, unknown>;
        if (typeof d.detail === 'string') msg = d.detail;
        else if (d.registration_code) msg = (d.registration_code as string[])?.[0] || String(d.registration_code);
        else if (d.email) msg = (d.email as string[])?.[0] || String(d.email);
        else if (d.password) msg = (d.password as string[])?.[0] || String(d.password);
        else if (d.department) msg = (d.department as string[])?.[0] || String(d.department);
        else msg = Object.entries(d)
          .map(([, v]) => (Array.isArray(v) ? v.join(', ') : String(v)))
          .join(' ');
      } else if (e?.message) msg = e.message;
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loadingDepts) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
      </div>
    );
  }

  if (departments.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 px-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6">
            <p className="text-slate-600 dark:text-slate-400 text-center">
              No departments configured yet. Please contact the administrator to set up the system.
            </p>
            <div className="mt-4 text-center">
              <Link to="/login/admin" className="text-amber-600 font-medium hover:underline">Back to Sign In</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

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
          <div className="h-1.5 bg-gradient-to-r from-[#805600] to-[#0B1F3A] dark:from-[#F7BC62] dark:to-[#B5C7EA]" />
          <CardHeader>
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-3">
              <Building2 className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
            <CardTitle className="font-heading text-2xl text-center">Department Staff Registration</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400 text-center">
              Create your account to manage department complaints
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} className="mt-1" placeholder="your.name@krmu.edu" />
                {errors.email && <p className="text-sm text-rose-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" {...register('full_name')} className="mt-1" placeholder="Your full name" />
                {errors.full_name && <p className="text-sm text-rose-600 mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <Label htmlFor="department">Department</Label>
                <Select id="department" {...register('department')} className="mt-1">
                  <option value="0">Select your department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
                {errors.department && <p className="text-sm text-rose-600 mt-1">{errors.department.message}</p>}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...register('password')} className="mt-1" />
                {errors.password && <p className="text-sm text-rose-600 mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <Label htmlFor="password_confirm">Confirm Password</Label>
                <Input id="password_confirm" type="password" {...register('password_confirm')} className="mt-1" />
                {errors.password_confirm && <p className="text-sm text-rose-600 mt-1">{errors.password_confirm.message}</p>}
              </div>
              <div>
                <Label htmlFor="registration_code">Registration Code</Label>
                <Input id="registration_code" {...register('registration_code')} className="mt-1" placeholder="Admin-issued registration code" />
              </div>
              <Button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white" disabled={loading}>
                {loading ? 'Creating account...' : 'Register'}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
              Already have an account? <Link to="/login/admin" className="text-amber-600 font-semibold hover:underline">Sign In</Link>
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
