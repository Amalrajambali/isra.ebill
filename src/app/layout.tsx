
import type { Metadata, Viewport } from 'next';
import { Figtree, Playfair_Display } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { PwaRegister } from '@/components/pwa-register';
import { AuthProvider } from '@/components/auth-provider';
import { festiveThemeScript } from '@/lib/promotions';
import { Snowfall } from '@/components/snowfall';

// Self-hosted at build time, so the installed app keeps its fonts offline.
const bodyFont = Figtree({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const headlineFont = Playfair_Display({ subsets: ['latin'], variable: '--font-headline', display: 'swap' });

export const metadata: Metadata = {
  title: 'ISRA EthniConnect | Boutique Billing',
  description: 'Premium Billing and Inventory System for ISRA Ethnics',
  manifest: '/manifest.json',
  applicationName: 'ISRA EthniConnect',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ISRA',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Draw behind the notch and home indicator; the shell pads with safe-area insets.
  viewportFit: 'cover',
  themeColor: '#f8f6f2',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${headlineFont.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: festiveThemeScript }} />
      </head>
      <body className="font-body antialiased bg-background">
        <AuthProvider>
          <PwaRegister />
          <Snowfall />
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
