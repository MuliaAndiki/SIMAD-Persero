'use client';

import {
  type PWAUpdateContextValue,
  usePWAUpdateContext,
} from '@/core/providers/pwa-update.provider';

export function usePWAUpdate(): PWAUpdateContextValue {
  return usePWAUpdateContext();
}
