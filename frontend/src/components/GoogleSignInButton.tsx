import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';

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
}: {
  portal: 'student' | 'admin';
}) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { addToast } = useToast();
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
  );
  const [checkingConfig, setCheckingConfig] = useState(!clientId);
  const [busy, setBusy] = useState(false);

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
          setClientId(String(data.client_id).trim());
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
    if (!clientId || !btnRef.current) return;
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
            setBusy(true);
            try {
              const { data: res } = await authApi.googleLogin({
                credential: response.credential,
                portal,
              });
              localStorage.setItem('access', res.access);
              localStorage.setItem('refresh', res.refresh);
              setUser(res.user);
              addToast(
                res.is_new_user
                  ? 'Google account linked & student profile saved!'
                  : 'Signed in with Google!',
                'success'
              );
              navigate(res.role === 'student' ? '/student' : '/admin', { replace: true });
            } catch (err: unknown) {
              const e = err as {
                response?: { status?: number; data?: { detail?: string } };
                message?: string;
              };
              const detail = e?.response?.data?.detail;
              const fallback = e?.response?.status
                ? `Google sign-in failed (HTTP ${e.response.status}).`
                : `Cannot reach backend (${e?.message || 'CORS or VITE_API_BASE_URL misconfigured'}).`;
              addToast(String(detail || fallback), 'error');
            } finally {
              setBusy(false);
            }
          },
        });
        const width = Math.min(360, btnRef.current.parentElement?.clientWidth || 320);
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width,
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [clientId, portal, navigate, setUser, addToast]);

  if (checkingConfig) return null;

  return (
    <div className="space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
        <span className="mx-3 shrink text-xs uppercase tracking-wider text-slate-400">
          or continue with Gmail
        </span>
        <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
      </div>

      {clientId ? (
        <div className="flex flex-col items-center">
          <div ref={btnRef} className={busy ? 'opacity-60 pointer-events-none' : ''} />
          {busy && (
            <p className="mt-2 text-xs text-slate-500">Verifying Google account...</p>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2.5 text-center">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Google Gmail Sign-In Ready
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Set <code className="bg-slate-200/70 dark:bg-slate-800 px-1 rounded">GOOGLE_CLIENT_ID</code> in backend <code className="bg-slate-200/70 dark:bg-slate-800 px-1 rounded">.env</code> to activate the Google button.
          </p>
        </div>
      )}

      {portal === 'admin' && (
        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
          Department Google sign-in works for pre-approved staff emails only.
        </p>
      )}
    </div>
  );
}
