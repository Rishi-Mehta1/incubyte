import { Ticket } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ eyebrow, title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <section className="mx-auto w-full max-w-md py-2 sm:py-6">
      <div className="overflow-hidden rounded-[var(--radius-lg)] border border-edge bg-surface shadow-stub">
        <div className="border-b border-dashed border-edge-strong bg-surface-alt/75 px-5 py-5 sm:px-7">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-accent uppercase">
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
        </div>

        <div className="p-5 sm:p-7">
          {children}

          <div className="mt-6 border-t border-edge pt-4 text-center text-sm text-ink-muted">
            {footer}
          </div>
        </div>
      </div>
    </section>
  );
}
