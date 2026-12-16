import type { Metadata, Viewport } from 'next';
import { Arimo, Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const arimo = Arimo({
  subsets: ['latin'],
  variable: '--font-arimo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'PaySplit — salary, split on purpose',
    template: '%s · PaySplit',
  },
  description:
    'PaySplit routes your confirmed salary into savings wallets and beneficiaries automatically, with a clear ledger-backed record of every movement.',
  applicationName: 'PaySplit',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#fbfdff',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${arimo.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
