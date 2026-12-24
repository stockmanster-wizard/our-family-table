import { useCallback, useEffect, useRef, useState } from 'react';
import { setAssetVersions, type CookbookPayload } from '../types/cookbook';

const LIVE_POLL_INTERVAL_MS = 3000;

export async function fetchCookbook(): Promise<CookbookPayload> {
  const res = await fetch('/api/cookbook', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to load cookbook (${res.status})`);
  }
  const payload = (await res.json()) as CookbookPayload;
  setAssetVersions(payload.assetVersions);
  return payload;
}

function getPayloadSignature(payload: CookbookPayload): string {
  return JSON.stringify({
    overview: payload.overview,
    recipes: payload.recipes,
    tips: payload.tips,
    assets: payload.assets,
    scrapbook: payload.scrapbook,
  });
}

export function useCookbook() {
  const [data, setData] = useState<CookbookPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const signatureRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  const loadCookbook = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      if (!silent) {
        setError(null);
      }
      const payload = await fetchCookbook();
      if (!mountedRef.current) return;

      const nextSignature = getPayloadSignature(payload);
      if (signatureRef.current !== nextSignature) {
        signatureRef.current = nextSignature;
        setData(payload);
      }
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to load the cookbook');
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const reload = useCallback(() => loadCookbook(false), [loadCookbook]);

  useEffect(() => {
    mountedRef.current = true;
    void loadCookbook(false);

    const handleFocus = () => {
      void loadCookbook(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadCookbook(true);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadCookbook(true);
      }
    }, LIVE_POLL_INTERVAL_MS);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [loadCookbook]);

  return {
    data,
    loading,
    error,
    reload,
  };
}
