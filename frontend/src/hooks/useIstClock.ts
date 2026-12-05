import { useEffect, useState } from 'react';
import { getIstSnapshot, type IstSnapshot } from '../data/dailyThoughts';

/**
 * Live India Standard Time (Asia/Kolkata) digital clock + greeting hook.
 * Updates every second and flips dayOfYear / dateKey precisely at 12:00 AM IST.
 */
export function useIstClock(): IstSnapshot {
  const [snapshot, setSnapshot] = useState<IstSnapshot>(() => getIstSnapshot());

  useEffect(() => {
    const tick = () => setSnapshot(getIstSnapshot(new Date()));
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return snapshot;
}
