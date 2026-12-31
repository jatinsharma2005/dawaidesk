import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium leading-tight',
  {
    variants: {
      tone: {
        neutral: 'border-line bg-subtle text-ink-secondary',
        ok: 'border-status-ok-border bg-status-ok-bg text-status-ok',
        warn: 'border-status-warn-border bg-status-warn-bg text-status-warn',
        danger: 'border-status-danger-border bg-status-danger-bg text-status-danger',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, tone, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot ? (
        <span
          aria-hidden="true"
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            tone === 'ok' && 'bg-status-ok',
            tone === 'warn' && 'bg-status-warn',
            tone === 'danger' && 'bg-status-danger',
            (!tone || tone === 'neutral') && 'bg-ink-muted',
          )}
        />
      ) : null}
      {children}
    </span>
  );
}
