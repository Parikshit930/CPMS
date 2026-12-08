import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import jsQR from 'jsqr';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AudioWaveform,
  Camera,
  CheckCircle2,
  Fingerprint,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { campusApi } from '../lib/api';
import { getMediaUrl } from '../lib/utils';
import { SonicBeaconBroadcaster, detectSonicBeacon } from '../lib/sonicLock';
import { getDeviceLockHash, verifyBiometricPass } from '../lib/deviceLock';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

type CheckInRow = {
  id: number;
  student_id: string;
  full_name: string;
  avatar_url: string;
  sonic_verified: boolean;
  biometric_verified: boolean;
  checked_in_at: string;
};

type LiveSessionData = {
  id: number;
  course_code: string;
  course_name: string;
  room_number: string;
  sonic_enabled: boolean;
  is_active: boolean;
  qr_payload: string;
  challenge_emoji: string;
  sonic_freq_hz: number;
  seconds_left: number;
  checkins_count: number;
  checkins: CheckInRow[];
};

const EMOJI_OPTIONS = ['🦁', '🚀', '⚡', '🔥'];

export function FacultyLiveQRSection({ onSessionClosed }: { onSessionClosed: () => void }) {
  const { addToast } = useToast();
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [sonicEnabled, setSonicEnabled] = useState(true);
  const [starting, setStarting] = useState(false);
  const [live, setLive] = useState<LiveSessionData | null>(null);
  const beaconRef = useRef<SonicBeaconBroadcaster | null>(null);

  useEffect(() => {
    if (!live || !live.is_active) {
      beaconRef.current?.stop();
      beaconRef.current = null;
      return;
    }

    if (live.sonic_enabled) {
      if (!beaconRef.current) {
        beaconRef.current = new SonicBeaconBroadcaster();
        beaconRef.current.start(live.sonic_freq_hz);
      } else {
        beaconRef.current.updateFrequency(live.sonic_freq_hz);
      }
    } else {
      beaconRef.current?.stop();
      beaconRef.current = null;
    }
  }, [live]);

  useEffect(() => {
    if (!live?.id || !live.is_active) return;
    const poll = window.setInterval(() => {
      campusApi
        .sessionLive(live.id)
        .then(({ data }) => setLive(data))
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(poll);
  }, [live?.id, live?.is_active]);

  useEffect(() => {
    return () => {
      beaconRef.current?.stop();
    };
  }, []);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim()) return;
    setStarting(true);
    try {
      const { data } = await campusApi.sessionStart({
        course_code: courseCode.trim().toUpperCase(),
        course_name: courseName.trim() || courseCode.trim().toUpperCase(),
        room_number: roomNumber.trim(),
        sonic_enabled: sonicEnabled,
      });
      setLive(data);
      addToast('Zero-Proxy Live QR Session started!', 'success');
    } catch {
      addToast('Could not start live session', 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleClose = async () => {
    if (!live) return;
    beaconRef.current?.stop();
    try {
      await campusApi.sessionClose(live.id);
      addToast('Session closed & absences synced automatically!', 'success');
      setLive(null);
      onSessionClosed();
    } catch {
      addToast('Failed to close session', 'error');
    }
  };

  const handleRevoke = async (checkinId: number) => {
    if (!live) return;
    try {
      const { data } = await campusApi.sessionRevoke(live.id, checkinId);
      setLive(data);
      addToast('Check-in revoked.', 'info');
    } catch {
      addToast('Failed to revoke check-in', 'error');
    }
  };

  return (
    <Card className="glass-box overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[#5C162E] dark:text-[#F2C6D2]" />
          Live Zero-Proxy QR + SonicLock Session
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!live ? (
          <form onSubmit={handleStart} className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <Label>Course Code</Label>
              <Input value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder="CSE-301" required />
            </div>
            <div>
              <Label>Course Name</Label>
              <Input value={courseName} onChange={(e) => setCourseName(e.target.value)} placeholder="Algorithms" />
            </div>
            <div>
              <Label>Room</Label>
              <Input value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} placeholder="A-101" />
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setSonicEnabled((s) => !s)}
                className="glass-subtle px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {sonicEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-500" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
                SonicLock: {sonicEnabled ? 'ON (Inaudible Tone)' : 'OFF (Projector Only)'}
              </button>
              <Button type="submit" disabled={starting} className="w-full gap-1.5">
                <Sparkles className="h-4 w-4" />
                {starting ? 'Starting...' : 'Start Live QR'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            {/* Projector QR + Challenge Box */}
            <div className="lg:col-span-5 flex flex-col items-center text-center p-5 rounded-3xl bg-white/80 dark:bg-black/30 border border-white/60 space-y-4">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  ● LIVE ({live.seconds_left}s refresh)
                </span>
                {live.sonic_enabled && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 flex items-center gap-1">
                    <AudioWaveform className="h-3.5 w-3.5" /> {live.sonic_freq_hz / 1000} kHz
                  </span>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-white shadow-lg border border-slate-200">
                <QRCodeSVG value={live.qr_payload} size={210} level="M" fgColor="#5C162E" bgColor="#FFFFFF" />
              </div>

              <div className="w-full rounded-2xl bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white p-3">
                <p className="text-[11px] uppercase tracking-wider opacity-85">Live Projector Symbol</p>
                <p className="text-4xl mt-1">{live.challenge_emoji}</p>
              </div>

              <Button type="button" variant="destructive" onClick={handleClose} className="w-full">
                Close Session &amp; Sync Absences
              </Button>
            </div>

            {/* Live Student Photo Grid */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">
                  {live.course_code} {live.room_number ? `(${live.room_number})` : ''} —{' '}
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    {live.checkins_count} Present
                  </span>
                </h3>
              </div>

              {live.checkins.length === 0 ? (
                <div className="rounded-2xl glass-subtle p-8 text-center text-xs text-slate-500">
                  Waiting for students to scan the rotating QR...
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {live.checkins.map((ci) => (
                    <div key={ci.id} className="glass-subtle p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {ci.avatar_url ? (
                          <img
                            src={getMediaUrl(ci.avatar_url)}
                            alt={ci.full_name}
                            className="h-9 w-9 rounded-xl object-cover shrink-0 border border-white/50"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-xl bg-[#5C162E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {ci.full_name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{ci.full_name}</p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {ci.student_id} {ci.sonic_verified ? '🔊' : ''} {ci.biometric_verified ? '🔒' : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevoke(ci.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                        title="Revoke check-in"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StudentQRScannerModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [step, setStep] = useState<'scan' | 'sonic' | 'challenge' | 'done'>('scan');
  const [scanned, setScanned] = useState<{ sid: number; tok: string; son: boolean } | null>(null);
  const [sonicOk, setSonicOk] = useState(false);
  const [sonicStatus, setSonicStatus] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [manualJson, setManualJson] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || step !== 'scan') return;
    let active = true;
    let stream: MediaStream | null = null;
    let raf = 0;

    const startCam = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const tick = () => {
          if (!active) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code?.data) {
                try {
                  const parsed = JSON.parse(code.data);
                  if (parsed?.sid && parsed?.tok) {
                    handleQrDetected(parsed);
                    return;
                  }
                } catch {
                  // ignore non-CPMS QR
                }
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setCameraError('Camera unavailable or permission denied. You can paste the session code below.');
      }
    };

    const handleQrDetected = (parsed: { sid: number; tok: string; son?: boolean }) => {
      setScanned({ sid: Number(parsed.sid), tok: String(parsed.tok), son: Boolean(parsed.son) });
      if (parsed.son) {
        setStep('sonic');
      } else {
        setSonicOk(true);
        setStep('challenge');
      }
    };

    void startCam();
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, step]);

  // Run SonicLock listener automatically when step === 'sonic'
  useEffect(() => {
    if (!open || step !== 'sonic') return;
    let active = true;
    setSonicStatus('Listening for classroom SonicLock audio beacon (18.5–19.2 kHz)...');
    detectSonicBeacon(2200).then((res) => {
      if (!active) return;
      if (res.detected) {
        setSonicOk(true);
        setSonicStatus('Room audio verified!');
        setStep('challenge');
      } else {
        setSonicOk(false);
        setSonicStatus(res.reason || 'SonicLock not heard. Move closer to classroom speaker and retry.');
      }
    });
    return () => {
      active = false;
    };
  }, [open, step]);

  const handleManualParse = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(manualJson.trim());
      if (parsed?.sid && parsed?.tok) {
        setScanned({ sid: Number(parsed.sid), tok: String(parsed.tok), son: Boolean(parsed.son) });
        if (parsed.son) {
          setStep('sonic');
        } else {
          setSonicOk(true);
          setStep('challenge');
        }
      }
    } catch {
      addToast('Invalid QR code payload', 'error');
    }
  };

  const handleSubmitEmoji = async (emoji: string) => {
    if (!scanned) return;
    setSubmitting(true);
    try {
      const deviceHash = await getDeviceLockHash();
      const bio = await verifyBiometricPass(user?.email || '');
      const { data } = await campusApi.sessionCheckIn({
        session_id: scanned.sid,
        token: scanned.tok,
        challenge_emoji: emoji,
        device_hash: deviceHash,
        sonic_verified: sonicOk,
        biometric_verified: bio.verified,
      });
      addToast(data.detail || 'Attendance Marked Present!', 'success');
      setStep('done');
      onSuccess();
      setTimeout(() => {
        setStep('scan');
        setScanned(null);
        onClose();
      }, 1200);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      addToast(msg || 'Verification failed. Try scanning again.', 'error');
      setStep('scan');
      setScanned(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ scale: 0.92, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, y: 16 }}
            className="w-full max-w-md rounded-3xl border border-white/25 bg-gradient-to-br from-[#2B1018] via-[#1B0C12] to-[#12080C] text-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <h3 className="font-bold text-base">Zero-Proxy Attendance Scan</h3>
              </div>
              <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            {step === 'scan' && (
              <div className="space-y-3">
                {!cameraError ? (
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-square border border-white/20">
                    <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="pointer-events-none absolute inset-8 border-2 border-emerald-400/70 rounded-2xl" />
                    <p className="absolute bottom-2 inset-x-0 text-center text-xs bg-black/50 py-1">
                      <Camera className="inline h-3.5 w-3.5 mr-1" /> Point camera at classroom QR
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-amber-300 bg-amber-500/15 p-3 rounded-xl">{cameraError}</p>
                )}

                <form onSubmit={handleManualParse} className="flex gap-2">
                  <Input
                    value={manualJson}
                    onChange={(e) => setManualJson(e.target.value)}
                    placeholder="Or paste QR payload..."
                    className="bg-white/10 border-white/20 text-white text-xs"
                  />
                  <Button type="submit" size="sm">Verify</Button>
                </form>
              </div>
            )}

            {step === 'sonic' && (
              <div className="py-6 text-center space-y-4">
                <div className="mx-auto h-16 w-16 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center animate-pulse">
                  <AudioWaveform className="h-8 w-8" />
                </div>
                <p className="text-sm font-medium">{sonicStatus}</p>
                {!sonicOk && (
                  <div className="flex justify-center gap-2">
                    <Button type="button" size="sm" onClick={() => setStep('scan')}>
                      Rescan QR
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setStep('sonic')} className="border-white/25 text-white">
                      Retry Mic
                    </Button>
                  </div>
                )}
              </div>
            )}

            {step === 'challenge' && (
              <div className="py-4 text-center space-y-4">
                <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-300">
                  <Fingerprint className="h-4 w-4" />
                  Step 3: Tap the symbol glowing on the classroom projector
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {EMOJI_OPTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmitEmoji(em)}
                      className="h-16 rounded-2xl border border-white/25 bg-white/10 hover:bg-white/20 text-3xl flex items-center justify-center transition-transform active:scale-95"
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-300">
                  {submitting ? 'Confirming biometric & device lock...' : 'Your phone will verify device lock & biometrics.'}
                </p>
              </div>
            )}

            {step === 'done' && (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="h-14 w-14 text-emerald-400 mx-auto" />
                <p className="text-lg font-bold">Marked Present!</p>
                <p className="text-xs text-slate-300">Your 75% Safe Margin has been updated.</p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
