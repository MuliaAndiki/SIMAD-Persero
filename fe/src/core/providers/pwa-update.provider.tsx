'use client';

import {
  PWA_SW_PATH,
  PWA_VERSION_ENDPOINT,
  getClientAssetVersion,
  getClientBuildId,
} from '@/configs/pwa.config';
import {
  type AppVersionPayload,
  clearAllPwaCaches,
  isNewerServerVersion,
  refreshBrowserFaviconLinks,
  stripPwaUpdateQueryParam,
} from '@/utils/pwa-update-client';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type PWAUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'updating'
  | 'up_to_date'
  | 'error';

export type PWAUpdateReason = 'sw' | 'version' | 'push' | null;

export interface PWAUpdateContextValue {
  status: PWAUpdateStatus;
  updateAvailable: boolean;
  isDismissed: boolean;
  updateReason: PWAUpdateReason;
  updateMessage: string | null;
  currentVersion: string;
  latestVersion: string;
  assetVersion: string;
  lastCheckedAt: string | null;
  checkForUpdate: (manual?: boolean) => Promise<boolean>;
  updateApp: () => Promise<void>;
  forceRefreshApp: () => Promise<void>;
  skipUpdate: () => void;
}

const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 30 * 1000;

const PWAUpdateContext = createContext<PWAUpdateContextValue | null>(null);

function postMessageWithAck(
  worker: ServiceWorker | null | undefined,
  message: Record<string, unknown>,
  timeoutMs = 1500,
): Promise<void> {
  if (!worker) return Promise.resolve();

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => {
      resolve();
    }, timeoutMs);

    channel.port1.onmessage = () => {
      window.clearTimeout(timer);
      resolve();
    };

    try {
      worker.postMessage(message, [channel.port2]);
    } catch {
      window.clearTimeout(timer);
      resolve();
    }
  });
}

export function PWAUpdateProvider({ children }: { children: ReactNode }) {
  const initialBuildId = useMemo(() => getClientBuildId(), []);
  const initialAssetVersion = useMemo(() => getClientAssetVersion(), []);

  const [status, setStatus] = useState<PWAUpdateStatus>('idle');
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [updateReason, setUpdateReason] = useState<PWAUpdateReason>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [latestVersion, setLatestVersion] = useState(
    initialBuildId !== 'dev' ? initialBuildId : initialAssetVersion,
  );
  const [assetVersion, setAssetVersion] = useState(initialAssetVersion);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const sessionBaselineRef = useRef<AppVersionPayload | null>(null);
  const latestAssetVersionRef = useRef(initialAssetVersion);
  const reloadingRef = useRef(false);
  const checkingPromiseRef = useRef<Promise<boolean> | null>(null);
  const lastCheckMsRef = useRef(0);

  const triggerReload = useCallback(() => {
    if (reloadingRef.current || typeof window === 'undefined') return;
    reloadingRef.current = true;
    stripPwaUpdateQueryParam();
    window.location.reload();
  }, []);

  const markUpdateAvailable = useCallback(
    (reason: Exclude<PWAUpdateReason, null>, message?: string | null, undismiss = false) => {
      setUpdateAvailable(true);
      setStatus((prev) => (prev === 'updating' ? prev : 'available'));
      setUpdateReason((prev) => prev || reason);
      if (message) {
        setUpdateMessage(message);
      }
      if (undismiss) {
        setIsDismissed(false);
      }
    },
    [],
  );

  const checkForUpdate = useCallback(
    async (manual = false): Promise<boolean> => {
      if (typeof window === 'undefined') return false;
      if (checkingPromiseRef.current) {
        return checkingPromiseRef.current;
      }

      const task = (async () => {
        if (manual) {
          setStatus((prev) => (prev === 'updating' ? prev : 'checking'));
        }

        try {
          if (registrationRef.current) {
            await registrationRef.current.update().catch(() => {});
            if (registrationRef.current.waiting) {
              waitingWorkerRef.current = registrationRef.current.waiting;
              markUpdateAvailable('sw', undefined, manual);
            }
          }

          const response = await fetch(PWA_VERSION_ENDPOINT, {
            method: 'GET',
            cache: 'no-store',
            headers: {
              Accept: 'application/json',
            },
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const payload = (await response.json()) as AppVersionPayload;
          if (!sessionBaselineRef.current) {
            sessionBaselineRef.current = payload;
          }

          setLastCheckedAt(payload.checkedAt || new Date().toISOString());
          lastCheckMsRef.current = Date.now();

          if (payload.assetVersion && payload.assetVersion !== latestAssetVersionRef.current) {
            latestAssetVersionRef.current = payload.assetVersion;
            setAssetVersion(payload.assetVersion);
            refreshBrowserFaviconLinks(payload.assetVersion);
          }

          const serverVersionLabel =
            payload.buildId && payload.buildId !== 'dev'
              ? payload.buildId
              : payload.assetVersion || initialAssetVersion;
          setLatestVersion(serverVersionLabel);

          const comparison = isNewerServerVersion(
            initialBuildId,
            initialAssetVersion,
            payload,
            sessionBaselineRef.current,
          );

          const hasWaitingSw = Boolean(
            waitingWorkerRef.current || registrationRef.current?.waiting,
          );
          if (hasWaitingSw || comparison.hasUpdate) {
            markUpdateAvailable(
              hasWaitingSw ? 'sw' : 'version',
              comparison.hasAssetUpdate
                ? 'Versi terbaru aplikasi dan ikon SIMAD telah tersedia. Perbarui untuk menerapkan tampilan terbaru.'
                : undefined,
              manual,
            );
            return true;
          }

          setStatus((prev) => {
            if (prev === 'updating') return prev;
            if (manual) return 'up_to_date';
            return updateAvailable ? 'available' : 'idle';
          });
          return false;
        } catch {
          if (manual) {
            setStatus((prev) => (prev === 'updating' ? prev : 'error'));
          }
          return false;
        } finally {
          checkingPromiseRef.current = null;
        }
      })();

      checkingPromiseRef.current = task;
      return task;
    },
    [initialAssetVersion, initialBuildId, markUpdateAvailable, updateAvailable],
  );

  const updateApp = useCallback(async () => {
    if (typeof window === 'undefined' || reloadingRef.current) return;
    setStatus('updating');

    const waiting = waitingWorkerRef.current || registrationRef.current?.waiting;

    if (waiting) {
      const safetyTimer = window.setTimeout(() => {
        triggerReload();
      }, 2000);

      navigator.serviceWorker?.addEventListener(
        'controllerchange',
        () => {
          window.clearTimeout(safetyTimer);
          triggerReload();
        },
        { once: true },
      );

      await Promise.all([
        postMessageWithAck(waiting, { type: 'SKIP_WAITING_AND_PURGE' }),
        clearAllPwaCaches(),
      ]);
      refreshBrowserFaviconLinks(latestAssetVersionRef.current);
      return;
    }

    await Promise.all([
      postMessageWithAck(navigator.serviceWorker?.controller, { type: 'PURGE_PWA_CACHES' }),
      clearAllPwaCaches(),
    ]);
    refreshBrowserFaviconLinks(latestAssetVersionRef.current);
    triggerReload();
  }, [triggerReload]);

  const forceRefreshApp = useCallback(async () => {
    if (typeof window === 'undefined' || reloadingRef.current) return;
    setStatus('updating');

    await Promise.all([
      postMessageWithAck(navigator.serviceWorker?.controller, { type: 'PURGE_PWA_CACHES' }),
      clearAllPwaCaches(),
    ]);
    refreshBrowserFaviconLinks(latestAssetVersionRef.current);
    triggerReload();
  }, [triggerReload]);

  const skipUpdate = useCallback(() => {
    setIsDismissed(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('pwaUpdate') === '1') {
      markUpdateAvailable(
        'push',
        'Admin menandai rilis pembaruan aplikasi SIMAD. Muat ulang sekarang untuk memakai versi dan ikon terbaru.',
        true,
      );
      stripPwaUpdateQueryParam();
    }

    const isDev = process.env.NODE_ENV === 'development';

    if (isDev) {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.unregister().catch(() => {});
          }
        });
      }
    } else if ('serviceWorker' in navigator) {
      const registerServiceWorker = async () => {
        try {
          const registration = await navigator.serviceWorker.register(PWA_SW_PATH, {
            scope: '/',
            updateViaCache: 'none',
          });
          registrationRef.current = registration;

          if (registration.waiting) {
            waitingWorkerRef.current = registration.waiting;
            markUpdateAvailable('sw', undefined, true);
          }

          registration.addEventListener('updatefound', () => {
            const installingWorker = registration.installing;
            if (!installingWorker) return;

            installingWorker.addEventListener('statechange', () => {
              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorkerRef.current = registration.waiting || installingWorker;
                markUpdateAvailable('sw', undefined, true);
              }
            });
          });
        } catch (error) {
          console.error('[PWA] Service Worker registration failed:', error);
        }
      };

      void registerServiceWorker();

      const handleControllerChange = () => {
        refreshBrowserFaviconLinks(latestAssetVersionRef.current);
        triggerReload();
      };

      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

      const handleServiceWorkerMessage = (event: MessageEvent) => {
        if (event.data?.type === 'PWA_UPDATE_PUSH') {
          const incomingMessage =
            typeof event.data?.payload?.message === 'string'
              ? event.data.payload.message
              : 'Pembaruan aplikasi SIMAD telah dirilis. Klik Perbarui Sekarang untuk memuat versi dan ikon terbaru.';
          markUpdateAvailable('push', incomingMessage, true);
          void checkForUpdate(false);
        }
      };

      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);

      const initialTimer = window.setTimeout(() => {
        void checkForUpdate(false);
      }, 1500);

      const intervalId = window.setInterval(() => {
        void checkForUpdate(false);
      }, UPDATE_CHECK_INTERVAL_MS);

      const handleVisibilityChange = () => {
        if (
          document.visibilityState === 'visible' &&
          Date.now() - lastCheckMsRef.current > VISIBILITY_THROTTLE_MS
        ) {
          void checkForUpdate(false);
        }
      };

      const handleOnline = () => {
        void checkForUpdate(false);
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('online', handleOnline);

      return () => {
        window.clearTimeout(initialTimer);
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('online', handleOnline);
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      };
    }

    const devTimer = window.setTimeout(() => {
      void checkForUpdate(false);
    }, 1500);

    const devIntervalId = window.setInterval(() => {
      void checkForUpdate(false);
    }, UPDATE_CHECK_INTERVAL_MS);

    return () => {
      window.clearTimeout(devTimer);
      window.clearInterval(devIntervalId);
    };
  }, [checkForUpdate, markUpdateAvailable, triggerReload]);

  const value = useMemo<PWAUpdateContextValue>(
    () => ({
      status,
      updateAvailable,
      isDismissed,
      updateReason,
      updateMessage,
      currentVersion: initialBuildId !== 'dev' ? initialBuildId : initialAssetVersion,
      latestVersion,
      assetVersion,
      lastCheckedAt,
      checkForUpdate,
      updateApp,
      forceRefreshApp,
      skipUpdate,
    }),
    [
      status,
      updateAvailable,
      isDismissed,
      updateReason,
      updateMessage,
      initialBuildId,
      initialAssetVersion,
      latestVersion,
      assetVersion,
      lastCheckedAt,
      checkForUpdate,
      updateApp,
      forceRefreshApp,
      skipUpdate,
    ],
  );

  return <PWAUpdateContext.Provider value={value}>{children}</PWAUpdateContext.Provider>;
}

export function usePWAUpdateContext(): PWAUpdateContextValue {
  const ctx = useContext(PWAUpdateContext);
  if (!ctx) {
    return {
      status: 'idle',
      updateAvailable: false,
      isDismissed: false,
      updateReason: null,
      updateMessage: null,
      currentVersion: getClientBuildId(),
      latestVersion: getClientAssetVersion(),
      assetVersion: getClientAssetVersion(),
      lastCheckedAt: null,
      checkForUpdate: async () => false,
      updateApp: async () => {},
      forceRefreshApp: async () => {},
      skipUpdate: () => {},
    };
  }
  return ctx;
}
