import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";

const NAV = [
  { to: "/exhibits", label: "記録", end: false },
  { to: "/timeline", label: "年表", end: false },
  { to: "/world", label: "世界", end: false },
  { to: "/settings", label: "設定", end: false },
];

/** 夜のギャラリーの額縁: すべての画面に共通のバー。 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-glass backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:px-8">
          <Link to="/" className="group flex items-center gap-2.5">
            <BrandMark />
            <span className="font-display text-[15px] tracking-tight text-ink">
              おもいで<span className="text-lamp">ミュージアム</span>
            </span>
          </Link>

          <nav aria-label="主要ナビゲーション" className="ml-auto hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative rounded-full px-3.5 py-2 text-[13px] transition ${
                    isActive
                      ? "text-ink"
                      : "text-ink-faint hover:bg-white/[0.05] hover:text-ink-soft"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    <span
                      className={`absolute inset-x-3.5 -bottom-px h-px bg-lamp transition-opacity ${
                        isActive ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <Link
            to="/exhibits/new"
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-lamp px-4 py-2 text-[13px] font-medium text-[#1a1206] transition hover:bg-[#efb778] md:ml-3"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
            記録を追加
          </Link>
        </div>
      </header>

      {children}
    </div>
  );
}

function BrandMark() {
  return (
    <span className="relative grid size-8 place-items-center rounded-[10px] border border-lamp/25 bg-gradient-to-b from-lamp/20 to-transparent">
      <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 text-lamp" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 16V9l7-5 7 5v7" />
        <path d="M7.5 16v-4.5h5V16" />
        <path d="M2 16h16" />
      </svg>
      <span className="pointer-events-none absolute inset-0 rounded-[10px] shadow-[0_0_18px_rgba(226,168,105,0.35)]" />
    </span>
  );
}