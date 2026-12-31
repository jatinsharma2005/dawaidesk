import '@fontsource-variable/public-sans';
import '@fontsource-variable/newsreader';
import './globals.css';
import type { Metadata } from 'next';
import { AuthProvider } from '@/hooks/useAuth';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Aarogya Medical Store — Pharmacy Information & Medicine Availability',
    template: '%s | Aarogya Medical Store',
  },
  description:
    'Public pharmacy information directory: licensed premises details, registered pharmacist credentials, and regularly updated medicine availability.',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'DawaiDesk Pharmacy Directory',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
