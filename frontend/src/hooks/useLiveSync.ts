import { useEffect, useRef } from 'react';
import { complaintsApi } from '../lib/api';

const SYNC_CHANNEL = 'cpms-live-sync';

/**
 * Notify other tabs/listeners on the same device immediately after a complaint mutation.
 * Cross-device listeners will also pick up the change within a few seconds via syncState.
 */
export function notifyLiveSync() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: 'refresh', ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors on restricted webviews
  }
}

/**
 * Subscribes a view to real-time cross-device complaint updates without full-page refreshes.
 * Polls a lightweight version fingerprint while the tab/app is active and invokes `onSync`
 * silently whenever any scoped complaint or timeline entry changes.
 */
export function useLiveSync(
  onSync: () => void,
  options?: { intervalMs?: number; enabled?: boolean }
) {
  const intervalMs = options?.intervalMs ?? 4000;
  const enabled = options?.enabled ?? true;
  const onSyncRef = useRef(onSync);
  const lastVersionRef = useRef<string | null>(null);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;

    const checkSync = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try {
        const { data } = await complaintsApi.syncState();
        if (!active || !data?.version) return;
        if (lastVersionRef.current === null) {
          lastVersionRef.current = data.version;
          return;
        }
        if (lastVersionRef.current !== data.version) {
          lastVersionRef.current = data.version;
          onSyncRef.current();
        }
      } catch {
        // Ignore transient network errors during background sync
      }
    };

    // Seed initial version right away
    checkSync();

    const timer = window.setInterval(checkSync, intervalMs);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(SYNC_CHANNEL);
        channel.onmessage = () => {
          onSyncRef.current();
          checkSync();
        };
      }
    } catch {
      channel = null;
    }

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      if (channel) channel.close();
    };
  }, [intervalMs, enabled]);
}
