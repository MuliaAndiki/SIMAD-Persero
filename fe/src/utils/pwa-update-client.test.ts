import { describe, expect, it } from 'bun:test';
import { PWA_ICON_PATHS, withAssetVersion } from '@/configs/pwa.config';
import {
  clearAllPwaCaches,
  isNewerServerVersion,
  refreshBrowserFaviconLinks,
} from './pwa-update-client';

describe('pwa.config & pwa-update-client helpers', () => {
  it('appends and replaces ?v= asset version query parameters cleanly', () => {
    expect(withAssetVersion(PWA_ICON_PATHS.ico, '20261217-abc12345')).toBe(
      '/favicon/favicon.ico?v=20261217-abc12345',
    );
    expect(withAssetVersion('/images/logo.png?size=lg&v=old#brand', 'new-v2')).toBe(
      '/images/logo.png?size=lg&v=new-v2#brand',
    );
    expect(withAssetVersion('https://cdn.example.com/icon.png', 'new-v2')).toBe(
      'https://cdn.example.com/icon.png',
    );
  });

  it('compares buildId and assetVersion safely across dev and prod modes', () => {
    expect(
      isNewerServerVersion('build-1', 'asset-1', {
        buildId: 'build-1',
        assetVersion: 'asset-1',
      }),
    ).toEqual({
      hasBuildUpdate: false,
      hasAssetUpdate: false,
      hasUpdate: false,
    });

    expect(
      isNewerServerVersion('build-1', 'asset-1', {
        buildId: 'build-2',
        assetVersion: 'asset-1',
      }),
    ).toEqual({
      hasBuildUpdate: true,
      hasAssetUpdate: false,
      hasUpdate: true,
    });

    // Tidak false positive saat client 'dev' bertemu BUILD_ID lokal jika assetVersion sama dan baseline tetap
    expect(
      isNewerServerVersion(
        'dev',
        'asset-1',
        { buildId: 'stale-local-build', assetVersion: 'asset-1' },
        { buildId: 'stale-local-build', assetVersion: 'asset-1' },
      ),
    ).toEqual({
      hasBuildUpdate: false,
      hasAssetUpdate: false,
      hasUpdate: false,
    });

    // Deteksi perubahan favicon/logo meskipun buildId belum berbeda
    expect(
      isNewerServerVersion('dev', 'asset-1', {
        buildId: 'dev',
        assetVersion: 'asset-2',
      }),
    ).toEqual({
      hasBuildUpdate: false,
      hasAssetUpdate: true,
      hasUpdate: true,
    });
  });

  it('clears only SIMAD-prefixed runtime caches from CacheStorage', async () => {
    const deleted: string[] = [];
    const mockStorage = {
      keys: async () => [
        'simad-v2-pages',
        'html-cache-v2',
        'image-cache-v2',
        'unrelated-external-cache',
      ],
      delete: async (key: string) => {
        deleted.push(key);
        return true;
      },
    } as unknown as CacheStorage;

    const removedCount = await clearAllPwaCaches(mockStorage);
    expect(removedCount).toBe(3);
    expect(deleted).toEqual(['simad-v2-pages', 'html-cache-v2', 'image-cache-v2']);
  });

  it('updates live DOM icon links with the newest asset version query parameter', () => {
    const makeLink = (href: string) => {
      let currentHref = href;
      const cloned = {
        setAttribute: (_k: string, val: string) => {
          currentHref = val;
        },
        get href() {
          return currentHref;
        },
      };
      const node = {
        getAttribute: (k: string) => (k === 'href' ? currentHref : null),
        cloneNode: () => cloned,
        parentNode: {
          replacedWith: null as unknown,
          replaceChild: (next: unknown) => {
            node.parentNode.replacedWith = next;
          },
        },
      };
      return { node, getNextHref: () => cloned.href };
    };

    const ico = makeLink('/favicon/favicon.ico?v=old');
    const apple = makeLink('/favicon/apple-touch-icon.png');
    const mockDoc = {
      location: { origin: 'https://simad.pln.co.id' },
      querySelectorAll: () => [ico.node, apple.node],
    } as unknown as Document;

    const count = refreshBrowserFaviconLinks('20261217-ff00aa11', mockDoc);
    expect(count).toBe(2);
    expect(ico.getNextHref()).toBe('/favicon/favicon.ico?v=20261217-ff00aa11');
    expect(apple.getNextHref()).toBe('/favicon/apple-touch-icon.png?v=20261217-ff00aa11');
  });
});
