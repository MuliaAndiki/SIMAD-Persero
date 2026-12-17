'use client';

import { PWAUpdatePrompt } from '@/components/pwa/PWAUpdatePrompt';
import { env } from '@/configs/env.config';
import { AuthProvider } from '@/core/providers/auth.provider';
import { HealthPingProvider } from '@/core/providers/health-ping.provider';
import { LenisProvider } from '@/core/providers/lenis.provinder';
import { PWAUpdateProvider } from '@/core/providers/pwa-update.provider';
import { ThemeProvider } from '@/core/providers/theme.provider';
import { AlertProvinder } from '@/hooks/useAlert/costum-alert';
import { ReactQueryClientProvider } from '@/pkg/react-query/query-client.pkg';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import NextTopLoader from 'nextjs-toploader';
import { composeProviders } from './composeProvinders';
import { StyledComponentsRegistry } from './styled-registry';

const Providers = composeProviders([
  StyledComponentsRegistry,
  ({ children }) => (
    <GoogleOAuthProvider clientId={env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}>
      {children}
    </GoogleOAuthProvider>
  ),
  AuthProvider,
  ThemeProvider,
  AlertProvinder,
  LenisProvider,
  ReactQueryClientProvider,
]);

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <PWAUpdateProvider>
        <HealthPingProvider>
          <PWAUpdatePrompt />
          <NextTopLoader
            color="#0077b6"
            initialPosition={0.08}
            crawlSpeed={200}
            height={3}
            crawl={true}
            showSpinner={false}
            easing="ease"
            speed={200}
            zIndex={99999}
          />
          {children}
          <ReactQueryDevtools initialIsOpen={false} />
        </HealthPingProvider>
      </PWAUpdateProvider>
    </Providers>
  );
}
