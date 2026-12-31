import { PublicFooter } from '@/components/public/PublicFooter';
import { PublicHeader } from '@/components/public/PublicHeader';
import { fetchPublicSiteData } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const data = await fetchPublicSiteData();
  const pharmacy = data?.pharmacy ?? null;

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to main content
      </a>
      <PublicHeader pharmacy={pharmacy} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter pharmacy={pharmacy} />
    </div>
  );
}
