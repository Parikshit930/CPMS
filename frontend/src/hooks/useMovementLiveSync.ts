import { useEffect, useRef } from 'react';
import { movementsApi } from '../lib/api';

const MOVEMENT_SYNC_CHANNEL = 'cpms-movement-sync';

export function notifyMovementSync() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(MOVEMENT_SYNC_CHANNEL);
      ch.postMessage({ type: 'refresh', ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function useMovementLiveSync(onSync: () => void, intervalMs = 4000) {
  const onSyncRef = useRef(onSync);
  const lastVersionRef = useRef<string | null>(null);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    let active = true;

    const check = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try {
        const { data } = await movementsApi.syncState();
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
        // Ignore transient background errors
      }
    };

    check();
    const timer = window.setInterval(check, intervalMs);
    const onVis = () => {
      if (document.visibilityState === 'visible') check();
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(MOVEMENT_SYNC_CHANNEL);
        channel.onmessage = () => {
          onSyncRef.current();
          check();
        };
      }
    } catch {
      channel = null;
    }

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      if (channel) channel.close();
    };
  }, [intervalMs]);
}
