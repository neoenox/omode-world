import { NavLink, useLocation } from "react-router";

const ITEMS = [
  { to: "/", label: "トップ", icon: "M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" },
  { to: "/timeline", label: "年表", icon: "M7 3v3M17 3v3M4 8h16M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M8 12h3M8 16h6" },
  { to: "/exhibits/new", label: "登録", primary: true, icon: "M12 5v14M5 12h14" },
  { to: "/world", label: "世界", icon: "M4 21V8l8-5 8 5v13M9 21v-6h6v6M4 21h16" },
  { to: "/settings", label: "設定", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 14a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 7a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" },
];

/** 集中したい画面ではナビを出さない（レイアウトの余白も同じ判定を使う）。 */
export function shouldHideNav(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/museum") ||
    pathname === "/exhibits/new" ||
    pathname === "/world" ||
    /^\/exhibits\/[^/]+\/edit$/.test(pathname)
  );
}

export function BottomNav() {
  const location = useLocation();
  if (shouldHideNav(location.pathname)) return null;

  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-glass pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {ITEMS.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[10px] transition ${
                  isActive ? "text-lamp" : "text-ink-faint"
                }`
              }
            >
              {item.primary ? (
                <span className="-mt-4 grid size-11 place-items-center rounded-full bg-lamp text-[#1a1206] shadow-[0_10px_30px_-10px_rgba(226,168,105,0.7)]">
                  <Icon path={item.icon} className="size-5" />
                </span>
              ) : (
                <Icon path={item.icon} className="size-5" />
              )}
              <span className={item.primary ? "-mt-1" : ""}>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={path} />
    </svg>
  );
}