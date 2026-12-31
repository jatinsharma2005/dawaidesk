'use client';

import { Button } from '@/components/ui/button';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="heading-editorial mt-2 text-2xl font-normal">This page could not be loaded</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Please try refreshing the page. If the problem continues, contact the pharmacy directly.
      </p>
      <Button className="mt-6" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}
