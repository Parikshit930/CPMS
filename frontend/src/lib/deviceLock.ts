const DEVICE_SECRET_KEY = 'cpms_device_lock_v1';

export async function getDeviceLockHash(): Promise<string> {
  let token = '';
  try {
    token = localStorage.getItem(DEVICE_SECRET_KEY) || '';
    if (!token) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(DEVICE_SECRET_KEY, token);
    }
  } catch {
    token = 'fallback-device';
  }

  const raw = `${token}|${navigator.userAgent}|${window.screen.width}x${window.screen.height}`;
  try {
    const encoded = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return token;
  }
}

export async function verifyBiometricPass(userEmail: string): Promise<{ verified: boolean; method: string }> {
  if (!window.PublicKeyCredential || !navigator.credentials?.create) {
    return { verified: false, method: 'device_lock_only' };
  }

  try {
    const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!available) {
      return { verified: false, method: 'device_lock_only' };
    }

    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userBytes = new TextEncoder().encode(userEmail || 'student@krmu.edu.in');

    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'KRMU CPMS Attendance' },
        user: {
          id: userBytes.slice(0, 32),
          name: userEmail || 'student@krmu.edu.in',
          displayName: userEmail || 'Student',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 25000,
      },
    });
    return { verified: Boolean(cred), method: 'webauthn_biometric' };
  } catch {
    return { verified: false, method: 'device_lock_only' };
  }
}
