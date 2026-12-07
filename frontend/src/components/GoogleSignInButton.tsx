import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Lock } from 'lucide-react';
import { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
            }
          ) => void;
        };
      };
    };
  }
}

const GSI_SCRIPT_ID = 'google-identity-services-script';

function loadGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')));
      return;
    }
    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google script'));
    document.head.appendChild(script);
  });
}

export default function GoogleSignInButton({
  portal,
  mode = 'signin',
  hideDivider = false,
}: {
  portal: 'student' | 'admin';
  mode?: 'signin' | 'signup';
  hideDivider?: boolean;
}) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(() => {
    const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    if (envId) return envId;
    try {
      return (sessionStorage.getItem('krmu_google_client_id') || '').trim();
    } catch {
      return '';
    }
  });
  const [checkingConfig, setCheckingConfig] = useState(!clientId);
  const [busy, setBusy] = useState(false);
  const [pendingCredential, setPendingCredential] = useState<string | null>(null);
  const [linkEmail, setLinkEmail] = useState('');
  const [linkPassword, setLinkPassword] = useState('');

  const submitGoogleCredential = useCallback(async (credential: string, password?: string) => {
    setBusy(true);
    try {
      const { data: res } = await authApi.googleLogin({
        credential,
        portal,
        ...(password ? { password } : {}),
      });
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast(
        res.is_new_user ? 'Account created & signed in with Google!' : 'Signed in with Google!',
        'success'
      );
      const mobileRedirect = new URLSearchParams(window.location.search).get('mobile_redirect');
      if (mobileRedirect === 'krmucpms://auth' || mobileRedirect === 'com.krmu.cpms://auth') {
        window.location.href = `${mobileRedirect}?access=${encodeURIComponent(res.access)}&refresh=${encodeURIComponent(res.refresh)}&role=${encodeURIComponent(res.role || 'student')}`;
        return;
      }
      navigate(res.role === 'student' ? '/student' : '/admin', { replace: true });
    } catch (err: unknown) {
      const e = err as {
        response?: {
          status?: number;
          data?: { detail?: string; requires_password?: boolean; email?: string };
        };
        message?: string;
      };
      const data = e?.response?.data;
      if (data?.requires_password) {
        setPendingCredential(credential);
        setLinkEmail(data.email || '');
        addToast(String(data.detail || 'Enter your account password to link Google.'), 'info');
        return;
      }
      const detail = data?.detail;
      const fallback = e?.response?.status
        ? `Google sign-in failed (HTTP ${e.response.status}).`
        : `Cannot reach backend (${e?.message || 'CORS or VITE_API_BASE_URL misconfigured'}).`;
      addToast(String(detail || fallback), 'error');
    } finally {
      setBusy(false);
    }
  }, [addToast, navigate, portal, setUser]);

  useEffect(() => {
    if (clientId) {
      setCheckingConfig(false);
      return;
    }
    let mounted = true;
    authApi
      .googleConfig()
      .then(({ data }) => {
        if (mounted && data?.client_id) {
          const id = String(data.client_id).trim();
          setClientId(id);
          try {
            sessionStorage.setItem('krmu_google_client_id', id);
          } catch {
            // Ignore storage errors
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setCheckingConfig(false);
      });
    return () => {
      mounted = false;
    };
  }, [clientId]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    if (!clientId || !btnRef.current || pendingCredential) return;
    let cancelled = false;

    loadGsiScript()
      .then(() => {
        if (cancelled || !btnRef.current || !window.google?.accounts?.id) return;
        btnRef.current.innerHTML = '';
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: { credential?: string }) => {
            if (!response.credential) {
              addToast('Google sign-in did not return a credential.', 'error');
              return;
            }
            await submitGoogleCredential(response.credential);
          },
        });
        const width = Math.min(360, btnRef.current.parentElement?.clientWidth || 320);
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          width,
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [clientId, portal, mode, pendingCredential, addToast, submitGoogleCredential]);

  if (checkingConfig) return null;

  if (Capacitor.isNativePlatform()) {
    const webOrigin = (import.meta.env.VITE_APP_WEB_URL || 'https://krmu-cpms-web.onrender.com').replace(/\/+$/, '');
    return (
      <div className="my-2">
        <Button
          type="button"
          variant="outline"
          className="w-full flex items-center justify-center gap-2"
          onClick={() => {
            void Browser.open({
              url: `${webOrigin}/login/${portal}?mobile_redirect=${encodeURIComponent('com.krmu.cpms://auth')}`,
            });
          }}
        >
          <span>{mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}</span>
        </Button>
      </div>
    );
  }

  if (pendingCredential) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitGoogleCredential(pendingCredential, linkPassword);
        }}
        className="space-y-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-sm"
      >
        <p className="font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
          <Lock className="h-4 w-4" /> Password Verification Required
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          An email/password account exists for <strong>{linkEmail}</strong>. Enter its password once to securely link Google Sign-In.
        </p>
        <div>
          <Label htmlFor="link-pw">Account Password</Label>
          <Input
            id="link-pw"
            type="password"
            value={linkPassword}
            onChange={(e) => setLinkPassword(e.target.value)}
            className="mt-1"
            required
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? 'Linking...' : 'Verify & Link Google'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setPendingCredential(null);
              setLinkPassword('');
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {!hideDivider && (
        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#5C162E]/20 dark:border-white/20" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-[#4A3B40] dark:text-[#DFC1B7]">
            or continue with Gmail
          </span>
          <div className="flex-grow border-t border-[#5C162E]/20 dark:border-white/20" />
        </div>
      )}

      {clientId ? (
        <div className="flex flex-col items-center">
          <div ref={btnRef} className={busy ? 'opacity-60 pointer-events-none' : ''} />
          {busy && (
            <p className="mt-2 text-xs text-[#4A3B40] dark:text-[#E5D3CE]">
              Verifying Google account...
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/55 dark:border-white/20 bg-white/35 dark:bg-white/10 backdrop-blur-sm px-3 py-2.5 text-center">
          <p className="text-xs font-medium text-[#1F1A1C] dark:text-[#F7F2F0]">
            Google Gmail Sign-In Ready
          </p>
          <p className="text-[11px] text-[#4A3B40] dark:text-[#DFC1B7] mt-0.5">
            Set <code className="bg-black/10 dark:bg-white/15 px-1 rounded">GOOGLE_CLIENT_ID</code> in backend <code className="bg-black/10 dark:bg-white/15 px-1 rounded">.env</code> to activate the Google button.
          </p>
        </div>
      )}

      {portal === 'admin' && (
        <p className="text-center text-[11px] text-[#4A3B40] dark:text-[#DFC1B7]">
          Department Google sign-in works for pre-approved staff emails only.
        </p>
      )}
    </div>
  );
}
