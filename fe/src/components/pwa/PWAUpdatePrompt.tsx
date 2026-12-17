'use client';

import { Button } from '@/components/atoms/button';
import { usePWAUpdate } from '@/hooks/usePWAUpdate';
import { Loader2, RefreshCw, X } from 'lucide-react';
import { useEffect } from 'react';

export function PWAUpdatePrompt() {
  const { status, updateAvailable, isDismissed, updateMessage, updateApp, skipUpdate } =
    usePWAUpdate();

  const isUpdating = status === 'updating';
  const isVisible = (updateAvailable && !isDismissed) || isUpdating;

  useEffect(() => {
    if (!isVisible || isUpdating) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        skipUpdate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible, isUpdating, skipUpdate]);

  if (!isVisible) return null;

  return (
    <aside
      aria-live="polite"
      aria-label="Notifikasi pembaruan aplikasi SIMAD"
      className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 md:inset-x-auto md:bottom-5 md:right-5 md:w-full md:max-w-sm"
    >
      <div className="relative flex flex-col gap-3 rounded-xl border border-primary/25 bg-card p-4 shadow-lg ring-1 ring-border/60">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <RefreshCw className={`size-5 ${isUpdating ? 'animate-spin' : ''}`} />
          </div>

          <div className="min-w-0 flex-1 pr-6">
            <h3 className="text-sm font-semibold leading-snug text-foreground">
              Pembaruan SIMAD Tersedia
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {updateMessage ||
                'Versi terbaru aplikasi dan ikon sistem telah siap. Muat ulang untuk menerapkan pembaruan.'}
            </p>
          </div>

          <button
            type="button"
            onClick={skipUpdate}
            disabled={isUpdating}
            aria-label="Tutup pemberitahuan pembaruan"
            className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUpdating}
            onClick={skipUpdate}
            className="min-h-10 pointer-coarse:min-h-11 text-xs cursor-pointer"
          >
            Nanti
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isUpdating}
            onClick={() => void updateApp()}
            className="min-h-10 pointer-coarse:min-h-11 gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 text-xs cursor-pointer"
          >
            {isUpdating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Memperbarui...</span>
              </>
            ) : (
              <>
                <RefreshCw className="size-3.5" />
                <span>Perbarui Sekarang</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}
