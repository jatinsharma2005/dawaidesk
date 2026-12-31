import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">404</p>
      <h1 className="heading-editorial mt-2 text-3xl font-normal">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">
        The page you requested does not exist on this pharmacy directory.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">Go to Home</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/inventory">Medicine Inventory</Link>
        </Button>
      </div>
    </div>
  );
}
