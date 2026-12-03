import type { ReactNode } from "react";

export function buttonClass(variant: "primary" | "secondary" | "ghost" = "primary"): string {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 sm:py-2.5";

  if (variant === "secondary") {
    return `${base} border border-line bg-paper-raised text-ink hover:border-ink-faint`;
  }
  if (variant === "ghost") {
    return `${base} text-ink-soft hover:bg-clay-soft hover:text-ink`;
  }
  return `${base} bg-ink text-paper hover:bg-ink-soft`;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[var(--radius-card)] border border-line bg-paper-raised ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="mb-2 text-xs font-medium tracking-[0.18em] text-clay uppercase">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-xl text-sm text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Spinner({ label = "読み込み中" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-faint">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-line border-t-clay"
      />
      {label}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-clay/40 bg-clay-soft px-4 py-3 text-sm text-ink">
      {message}
    </p>
  );
}