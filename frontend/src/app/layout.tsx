import type { Metadata } from 'next';
import './globals.css';
import { TelegramProvider } from '@/components/TelegramProvider';
import { AudioPlayer } from '@/components/AudioPlayer';
import { BottomNav } from '@/components/BottomNav';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppLoader } from '@/components/AppLoader';

export const metadata: Metadata = {
  title: 'Smart Quran',
  description: 'Explore the Holy Quran with search, audio, tafseer and insights',
  manifest: '/manifest.json',
  themeColor: '#020b18',
  appleWebApp: { capable: true, title: 'Smart Quran', statusBarStyle: 'black-translucent' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="X-Frame-Options" content="DENY" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-slate-950 text-slate-100 min-h-screen antialiased">
        <ErrorBoundary>
          <TelegramProvider>
            <AppLoader>
              {children}
              <AudioPlayer />
              <BottomNav />
            </AppLoader>
          </TelegramProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
