'use client';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-4">
      <Alert tone="danger" title="Dashboard error">
        An unexpected error occurred while rendering this section.
      </Alert>
      <Button variant="secondary" size="sm" onClick={() => reset()}>
        Reload section
      </Button>
    </div>
  );
}
