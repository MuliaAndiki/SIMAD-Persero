import '@aejkatappaja/phantom-ui/ssr.css';
import '@/styles/globals.css';
import { Parkinsans } from 'next/font/google';
import { metadata, siteConfig } from './metadata';
import { AppProviders } from './providers';

const parkinsans = Parkinsans({
  subsets: ['latin'],
  weight: 'variable',
  style: 'normal',
  display: 'swap',
  adjustFontFallback: false,
  fallback: [
    '-apple-system',
    'BlinkMacSystemFont',
    'Segoe UI',
    'Roboto',
    'Helvetica Neue',
    'Arial',
    'sans-serif',
  ],
  variable: '--font-parkinsans',
});

export { metadata };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang={siteConfig.locale} className={parkinsans.variable} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
