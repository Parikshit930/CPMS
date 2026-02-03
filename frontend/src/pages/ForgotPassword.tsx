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

const schema = z.object({ email: z.string().email('Invalid email') });
type FormData = z.infer<typeof schema>;

export default function ForgotPassword() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [resetLink, setResetLink] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const { data: res } = await authApi.forgotPassword(data.email);
      setDone(true);
      if ((res as { reset_link?: string }).reset_link) setResetLink((res as { reset_link: string }).reset_link);
      addToast(res.detail || 'Check your email for reset link.', 'success');
    } catch {
      addToast('If an account exists, you will receive a reset link.', 'info');
      setDone(true);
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
            <p className="text-sm text-slate-600 dark:text-slate-400">Enter your email to get a reset link</p>
          </CardHeader>
          <CardContent>
            {!done ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" {...register('email')} className="mt-1" />
                  {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Button>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  If an account exists with that email, you will receive a reset link. For localhost demo, the link is shown below.
                </p>
                {resetLink && (
                  <p className="text-xs break-all bg-slate-100 dark:bg-slate-800 p-2 rounded">{resetLink}</p>
                )}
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
