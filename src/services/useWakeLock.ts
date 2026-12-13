import { useEffect, useState } from 'react';

interface WakeLockLike {
  release: () => Promise<void>;
}

/**
 * Requests a browser Screen Wake Lock while mounted and re-acquires on tab visibility return.
 */
export function useWakeLock(): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockLike> };
    };
    let sentinel: WakeLockLike | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        if (!nav.wakeLock) return;
        const lock = await nav.wakeLock.request('screen');
        if (cancelled) {
          await lock.release();
          return;
        }
        sentinel = lock;
        setActive(true);
      } catch {
        setActive(false);
      }
    };

    void acquire();
    const onVisChange = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisChange);
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, []);

  return active;
}
