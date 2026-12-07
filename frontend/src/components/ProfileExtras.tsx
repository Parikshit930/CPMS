import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Camera, Check, Copy, QrCode, Share2, Smartphone, Globe } from 'lucide-react';
import { authApi } from '../lib/api';
import { getMediaUrl } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';

const APK_DOWNLOAD_URL = 'https://github.com/Parikshit930/CPMS/releases/download/latest/krmu-cpms.apk';
const WEB_APP_URL = 'https://krmu-cpms-web.onrender.com';

export function ProfileAvatarBanner() {
  const { user, refreshUser, setUser } = useAuth();
  const { addToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!user) return null;

  const initials = (user.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const { data } = await authApi.uploadAvatar(fd);
      setUser(data);
      await refreshUser();
      addToast('Profile picture updated!', 'success');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      addToast(msg || 'Failed to upload profile picture', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <Card className="glass-box overflow-hidden">
      <CardContent className="p-5 flex flex-col sm:flex-row items-center gap-4">
        <div className="relative group shrink-0">
          {user.avatar_url ? (
            <img
              src={getMediaUrl(user.avatar_url)}
              alt={user.full_name}
              className="h-20 w-20 rounded-2xl object-cover border-2 border-white/70 shadow-lg"
            />
          ) : (
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-[#5C162E] to-[#8C2345] text-white flex items-center justify-center text-2xl font-bold shadow-lg border-2 border-white/40">
              {initials}
            </div>
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-xl bg-primary text-white shadow-md flex items-center justify-center hover:scale-105 transition-transform disabled:opacity-60"
            title="Upload Profile Picture"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
        <div className="flex-1 text-center sm:text-left min-w-0">
          <h2 className="font-heading text-xl font-bold truncate">{user.full_name}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 truncate">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
            {user.student_id && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:bg-white/10 dark:text-white font-medium">
                ID: {user.student_id}
              </span>
            )}
            {user.course && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium">
                {user.course} {user.year ? `• ${user.year}` : ''}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="h-7 text-xs gap-1.5"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Change Photo'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function ShareAppQRCard() {
  const { addToast } = useToast();
  const [mode, setMode] = useState<'apk' | 'web'>('apk');
  const [copied, setCopied] = useState(false);

  const targetUrl = mode === 'apk' ? APK_DOWNLOAD_URL : WEB_APP_URL;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      addToast('Link copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast('Could not copy link', 'error');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KRMU Smart Campus App',
          text: 'Download KRMU CPMS Android App or open the Smart Campus Hub:',
          url: targetUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <Card className="glass-box overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <QrCode className="h-5 w-5 text-[#5C162E] dark:text-[#F2C6D2]" />
            Share KRMU Campus App QR
          </CardTitle>
          <div className="flex rounded-xl bg-white/50 dark:bg-white/10 p-1 border border-white/40">
            <button
              type="button"
              onClick={() => setMode('apk')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-all ${
                mode === 'apk'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Android APK
            </button>
            <button
              type="button"
              onClick={() => setMode('web')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-all ${
                mode === 'web'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> Web App
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col sm:flex-row items-center gap-5">
        <div className="p-3 rounded-2xl bg-white shadow-md border border-slate-200 shrink-0">
          <QRCodeSVG
            value={targetUrl}
            size={140}
            level="M"
            fgColor="#5C162E"
            bgColor="#FFFFFF"
          />
        </div>
        <div className="space-y-3 text-center sm:text-left flex-1 min-w-0">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {mode === 'apk'
              ? 'Scan with any Android phone camera to directly download & install the KRMU Smart Campus APK.'
              : 'Scan to open the KRMU Smart Campus web portal on any device.'}
          </p>
          <p className="text-xs font-mono bg-white/60 dark:bg-black/25 px-3 py-1.5 rounded-xl truncate border border-white/40">
            {targetUrl}
          </p>
          <div className="flex flex-wrap justify-center sm:justify-start gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handleCopy} className="gap-1.5">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </Button>
            <Button type="button" size="sm" onClick={handleShare} className="gap-1.5">
              <Share2 className="h-3.5 w-3.5" />
              Share App
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
