import type { ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(variant: ButtonVariant = "primary", size: "md" | "sm" = "md"): string {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition duration-200 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-40";
  const sizing = size === "sm" ? "px-4 py-2 text-[13px]" : "px-5 py-3 text-sm sm:py-2.5";

  if (variant === "secondary") {
    return `${base} ${sizing} border border-line-strong bg-white/[0.03] text-ink hover:border-lamp/50 hover:bg-white/[0.06]`;
  }
  if (variant === "ghost") {
    return `${base} ${sizing} text-ink-soft hover:bg-white/[0.06] hover:text-ink`;
  }
  if (variant === "danger") {
    return `${base} ${sizing} bg-ember text-[#1a0f0b] hover:bg-ember/85 disabled:bg-white/[0.08] disabled:text-ink-faint disabled:shadow-none`;
  }
  return `${base} ${sizing} bg-lamp text-[#1a1206] shadow-[0_10px_30px_-12px_rgba(226,168,105,0.65)] hover:bg-[#efb778] disabled:bg-white/[0.08] disabled:text-ink-faint disabled:shadow-none`;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`vitrine rounded-[var(--radius-card)] border border-line ${className}`}>{children}</div>
  );
}

export function SectionLabel({ children, tone = "lamp" }: { children: ReactNode; tone?: "lamp" | "muted" }) {
  return (
    <p className={`label-mono ${tone === "lamp" ? "text-lamp/85" : "text-ink-faint"}`}>{children}</p>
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
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="max-w-2xl">
        {eyebrow ? <SectionLabel>{eyebrow}</SectionLabel> : null}
        <h1 className={eyebrow ? "mt-3" : ""}>{title}</h1>
        {description ? (
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Spinner({ label = "読み込み中" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-faint">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-line border-t-lamp"
      />
      {label}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-ember/35 bg-ember/10 px-4 py-3 text-sm text-ink"
    >
      {message}
    </p>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="vitrine grain relative overflow-hidden rounded-[var(--radius-card)] border border-line px-8 py-14 text-center">
      <div className="relative mx-auto flex max-w-sm flex-col items-center">
        <LampGlyph />
        <p className="mt-5 font-display text-xl">{title}</p>
        {description ? <p className="mt-2 text-sm text-ink-soft">{description}</p> : null}
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}

function LampGlyph() {
  return (
    <svg viewBox="0 0 72 72" aria-hidden="true" className="size-14 text-lamp/70">
      <defs>
        <radialGradient id="lamp-glow" cx="50%" cy="30%" r="60%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="36" cy="24" r="22" fill="url(#lamp-glow)" />
      <path
        d="M36 14v10M36 48v10M14 36h10M48 36h10"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="36" cy="36" r="9" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <circle cx="36" cy="36" r="3" fill="currentColor" />
    </svg>
  );
}

/** 写真のない記録のための、カテゴリ別の線画。 */
export function CategoryMotif({
  categoryKey,
  className = "",
}: {
  categoryKey: string;
  className?: string;
}) {
  const paths: Record<string, ReactNode> = {
    drawing: (
      <>
        <path d="M22 78c14-26 24-40 34-46 6-4 12 0 10 7-3 11-18 20-24 33-4 9 4 12 10 8" />
        <path d="M96 34c10 4 16 14 14 24-2 12-14 20-26 18" opacity="0.7" />
        <path d="M34 96c8-6 18-8 28-6 10 2 14 6 24 4" opacity="0.45" />
        <circle cx="112" cy="86" r="4" opacity="0.6" />
      </>
    ),
    craft: (
      <>
        <path d="M30 92 58 34l28 58Z" />
        <path d="M58 34v58" opacity="0.5" />
        <path d="M92 60c12 2 22 10 26 22" opacity="0.7" />
        <path d="M104 46v38M92 60h34" opacity="0.35" />
        <circle cx="34" cy="52" r="3" opacity="0.6" />
      </>
    ),
    nature: (
      <>
        <path d="M52 100c0-26 6-44 22-56 10-7 20-8 30-6-2 14-10 24-22 30" />
        <path d="M74 44c-2 14 2 26 12 34" opacity="0.6" />
        <path d="M28 98c8-10 10-22 8-34M36 98c4-8 8-14 16-18" opacity="0.5" />
        <circle cx="112" cy="78" r="3" opacity="0.7" />
        <circle cx="24" cy="56" r="2.5" opacity="0.5" />
      </>
    ),
    memory: (
      <>
        <rect x="26" y="46" width="78" height="52" rx="8" />
        <circle cx="65" cy="72" r="15" />
        <path d="M48 46l6-10h22l6 10" opacity="0.7" />
        <path d="M118 60c8 0 8 16 0 16" opacity="0.45" />
        <circle cx="88" cy="60" r="2.5" opacity="0.6" />
      </>
    ),
    words: (
      <>
        <path d="M24 44h62a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H48l-16 12V86h-8a8 8 0 0 1-8-8V52a8 8 0 0 1 8-8Z" />
        <path d="M40 62h38M40 74h26" opacity="0.6" />
        <path d="M104 30h34a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-6v10l-10-10h-18a6 6 0 0 1-6-6" opacity="0.45" />
      </>
    ),
    audio: (
      <>
        <path d="M28 64v22M40 52v46M52 60v30M64 40v62M76 54v42M88 62v26M100 48v54M112 66v18" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 152 120"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="152" height="120" fill="transparent" />
      {paths[categoryKey] ?? paths.memory}
    </svg>
  );
}

const CATEGORY_TINT: Record<string, string> = {
  drawing: "from-[#2a2030] via-[#1d1a26] to-[#12131b] text-[#d8a1a8]",
  craft: "from-[#2b2418] via-[#1f1c15] to-[#12131b] text-[#e0b87a]",
  nature: "from-[#1b2a22] via-[#18231e] to-[#12131b] text-[#9dba9a]",
  memory: "from-[#1c2434] via-[#181e2a] to-[#12131b] text-[#a8b6cf]",
  words: "from-[#2a2226] via-[#201b1f] to-[#12131b] text-[#d4a9a0]",
  audio: "from-[#1f2a2c] via-[#171f22] to-[#12131b] text-[#96b8bb]",
};

/** 記録のサムネイル。写真がなければカテゴリの線画を敷く。 */
export function RecordThumb({
  thumbUrl,
  categoryKey,
  categoryName,
  className = "",
}: {
  thumbUrl?: string | null;
  categoryKey: string;
  categoryName?: string;
  className?: string;
}) {
  if (thumbUrl) {
    return <img src={thumbUrl} alt="" loading="lazy" className={`size-full object-cover ${className}`} />;
  }

  return (
    <div
      className={`relative size-full overflow-hidden bg-gradient-to-br ${
        CATEGORY_TINT[categoryKey] ?? CATEGORY_TINT.memory
      } ${className}`}
    >
      <CategoryMotif
        categoryKey={categoryKey}
        className="absolute inset-0 size-full opacity-[0.55]"
      />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
      {categoryName ? (
        <span className="category-label absolute bottom-2.5 left-3 text-[10.5px] font-medium text-white/50">
          {categoryName}
        </span>
      ) : null}
    </div>
  );
}
export function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3.5 py-1.5 text-[13px] transition ${
        active
          ? "border-lamp/45 bg-lamp/[0.12] text-lamp"
          : "border-line text-ink-soft hover:border-line-strong hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
