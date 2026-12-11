import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Mail, MessageCircle, Send, Sparkles } from 'lucide-react';
import { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { cn } from '../lib/utils';

type Phase = 'idle' | 'collecting' | 'shuffling' | 'boom';

const BOOM_PARTICLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 72 + (i % 3) * 26;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    color: ['#10B981', '#F59E0B', '#EC4899', '#38BDF8', '#F2C6D2'][i % 5],
  };
});

export default function WhatsAppOtpLogin({
  portal,
  onSuccess,
}: {
  portal: 'student' | 'admin';
  onSuccess?: () => void;
}) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();

  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [fullName, setFullName] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [phase, setPhase] = useState<Phase>('idle');
  const [sending, setSending] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const target = channel === 'whatsapp' ? phone.trim() : emailInput.trim();
    if (!target) return;
    setSending(true);
    try {
      const { data } =
        channel === 'whatsapp'
          ? await authApi.whatsappSendOtp({ phone_number: target, portal })
          : await authApi.emailSendOtp({ email: target, portal });
      addToast(data.detail || 'OTP sent!', 'success');
      setStep('otp');
      setDigits(['', '', '', '', '', '']);
      setPhase('idle');
      setTimeout(() => inputRefs.current[0]?.focus(), 120);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      addToast(msg || 'Failed to send OTP', 'error');
    } finally {
      setSending(false);
    }
  };

  const verifyCode = async (otpString: string) => {
    setPhase('collecting');
    await new Promise((r) => setTimeout(r, 380));
    try {
      const { data } =
        channel === 'whatsapp'
          ? await authApi.whatsappVerifyOtp({
              phone_number: phone.trim(),
              otp: otpString,
              portal,
              ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
            })
          : await authApi.emailVerifyOtp({
              email: emailInput.trim(),
              otp: otpString,
              portal,
              ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
            });
      setPhase('boom');
      await new Promise((r) => setTimeout(r, 900));
      localStorage.setItem('access', data.access);
      localStorage.setItem('refresh', data.refresh);
      setUser(data.user);
      addToast('OTP Verified!', 'success');
      onSuccess?.();
      navigate(data.role === 'student' ? '/student' : '/admin', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setPhase('shuffling');
      addToast(msg || 'Incorrect OTP — cards shuffled!', 'error');
      await new Promise((r) => setTimeout(r, 700));
      setPhase('idle');
      setDigits(['', '', '', '', '', '']);
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      const spread = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      spread.forEach((ch, i) => {
        next[i] = ch;
      });
      setDigits(next);
      if (spread.length === 6) {
        void verifyCode(next.join(''));
      } else {
        inputRefs.current[Math.min(5, spread.length)]?.focus();
      }
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    } else if (next.every((d) => d !== '')) {
      void verifyCode(next.join(''));
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full gap-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20"
      >
        <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        Continue with WhatsApp / Gmail OTP
      </Button>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-xl bg-white/60 dark:bg-white/10 p-0.5 border border-white/40">
          <button
            type="button"
            onClick={() => {
              setChannel('whatsapp');
              setStep('phone');
            }}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all',
              channel === 'whatsapp' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
            )}
          >
            <MessageCircle className="h-3 w-3" /> WhatsApp
          </button>
          <button
            type="button"
            onClick={() => {
              setChannel('email');
              setStep('phone');
            }}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all',
              channel === 'email' ? 'bg-[#5C162E] text-white shadow' : 'text-slate-600 dark:text-slate-300'
            )}
          >
            <Mail className="h-3 w-3" /> Gmail / Email
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setStep('phone');
          }}
          className="text-[11px] text-slate-500 hover:underline"
        >
          Close
        </button>
      </div>

      {step === 'phone' ? (
        <form onSubmit={handleSendOtp} className="space-y-2.5">
          {channel === 'whatsapp' ? (
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="WhatsApp number (e.g. 9897762440)"
              required
            />
          ) : (
            <Input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Gmail / Email (e.g. name@gmail.com)"
              required
            />
          )}
          {portal === 'student' && (
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your Name (optional for new students)"
            />
          )}
          <Button
            type="submit"
            disabled={sending}
            className={cn(
              'w-full gap-1.5 text-white',
              channel === 'whatsapp' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#5C162E] hover:bg-[#751C3A]'
            )}
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending OTP...' : channel === 'whatsapp' ? 'Send WhatsApp OTP' : 'Send Gmail / Email OTP'}
          </Button>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-center text-slate-600 dark:text-slate-300">
            Enter 6-digit OTP sent to <strong>{channel === 'whatsapp' ? phone : emailInput}</strong>
          </p>

          {/* Animated 6-Card OTP Deck */}
          <div className="relative flex items-center justify-center gap-1.5 py-3 min-h-[76px]">
            {digits.map((d, idx) => {
              const centerOffset = (2.5 - idx) * 28;
              const animateProps =
                phase === 'collecting'
                  ? { x: centerOffset, y: 0, rotate: (idx - 2.5) * 4, scale: 0.92, opacity: 1 }
                  : phase === 'shuffling'
                  ? {
                      x: [0, (idx % 2 === 0 ? 1 : -1) * 26, (idx % 2 === 0 ? -1 : 1) * 22, 0],
                      y: [0, -10, 8, 0],
                      rotate: [0, (idx - 2.5) * 14, -(idx - 2.5) * 12, 0],
                      scale: [1, 1.06, 0.95, 1],
                      opacity: 1,
                    }
                  : phase === 'boom'
                  ? {
                      x: (idx - 2.5) * 75,
                      y: idx % 2 === 0 ? -65 : 65,
                      rotate: (idx - 2.5) * 35,
                      scale: [1, 1.3, 0],
                      opacity: 0,
                    }
                  : {
                      x: 0,
                      y: d ? -3 : 0,
                      rotate: d ? (idx - 2.5) * 1.2 : 0,
                      scale: d ? 1.03 : 1,
                      opacity: 1,
                    };

              return (
                <motion.div
                  key={idx}
                  initial={{ y: 14, opacity: 0, scale: 0.85 }}
                  animate={animateProps}
                  transition={{
                    type: phase === 'shuffling' ? 'tween' : 'spring',
                    duration: phase === 'shuffling' ? 0.55 : phase === 'boom' ? 0.5 : 0.35,
                    stiffness: 360,
                    damping: 22,
                  }}
                  className={cn(
                    'relative w-10 h-13 rounded-xl border-2 shadow-md flex items-center justify-center transition-colors',
                    phase === 'shuffling'
                      ? 'border-rose-500 bg-rose-500/20'
                      : d
                      ? 'border-emerald-500 bg-white/90 dark:bg-[#2B1418]'
                      : 'border-white/50 bg-white/55 dark:bg-white/10'
                  )}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={d}
                    disabled={phase !== 'idle'}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="w-full h-12 text-center text-lg font-bold bg-transparent outline-none text-[#1F1A1C] dark:text-white"
                    aria-label={`OTP digit ${idx + 1}`}
                  />
                </motion.div>
              );
            })}

            {/* BOOM Confetti & Verified Burst */}
            <AnimatePresence>
              {phase === 'boom' && (
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {BOOM_PARTICLES.map((p) => (
                    <motion.span
                      key={p.id}
                      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                      animate={{ x: p.x, y: p.y, scale: 0, opacity: 0 }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      style={{ backgroundColor: p.color }}
                      className="absolute h-2.5 w-2.5 rounded-full"
                    />
                  ))}
                  <motion.div
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.15, 1], opacity: 1 }}
                    className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-1.5 text-sm font-bold text-white shadow-xl"
                  >
                    <CheckCircle2 className="h-4 w-4" /> BOOM! Verified
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="text-[11px] text-slate-500 hover:underline"
            >
              Change number
            </button>
            <Button
              type="button"
              size="sm"
              disabled={phase !== 'idle' || digits.some((d) => !d)}
              onClick={() => verifyCode(digits.join(''))}
              className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Sparkles className="h-3 w-3" /> Verify Cards
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
