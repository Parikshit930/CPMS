import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';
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
  const [sent, setSent] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const { data: res } = await authApi.forgotPassword(data.email);
      setSent(true);
      addToast(res.detail || 'If an account exists, a reset link has been sent.', 'success');
    } catch {
      addToast('Could not process request right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-b from-[#F5F3F0]/80 via-[#FBF9F6]/70 to-[#F5F3F0]/80 dark:from-[#131412]/90 dark:via-[#1B1C1A]/85 dark:to-[#131412]/90 px-4">
      <AmbientBackdrop />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: easeSmooth }}
        className="w-full max-w-md"
      >
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#0B1F3A] to-[#805600] dark:from-[#B5C7EA] dark:to-[#F7BC62]" />
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Forgot Password</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {sent ? 'Check your email for the reset link' : 'Enter your email to receive a password reset link'}
            </p>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  If an active account exists with that email, a password reset link has been dispatched.
                </p>
                <div className="flex gap-2">
                  <Link to="/login/student" className="flex-1"><Button variant="outline" className="w-full">Student Login</Button></Link>
                  <Link to="/login/admin" className="flex-1"><Button variant="outline" className="w-full">Department Login</Button></Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" {...register('email')} className="mt-1" />
                  {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Button>
                <p className="text-center text-xs text-slate-500">
                  <Link to="/login/student" className="hover:underline">← Back to Login</Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
