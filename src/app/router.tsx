import { createBrowserRouter, Link, Outlet, useLocation } from "react-router";
import { BottomNav, shouldHideNav } from "@/components/common/BottomNav";
import { AppShell } from "@/components/layout/AppShell";
import { useWorldAutomation } from "@/hooks/useWorldAutomation";
import { RequireAuth } from "@/features/auth/guards";
import { LoginPage } from "@/pages/LoginPage";
import { HomePage } from "@/pages/HomePage";
import { lazy, Suspense } from "react";
import { Spinner } from "@/components/common/ui";

const MuseumPage = lazy(() =>
  import("@/pages/MuseumPage").then((module) => ({ default: module.MuseumPage })),
);

const WorldPage = lazy(() =>
  import("@/pages/WorldPage").then((module) => ({ default: module.WorldPage })),
);
import { SetupPage } from "@/pages/SetupPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ExhibitNewPage } from "@/pages/ExhibitNewPage";
import { ExhibitsPage } from "@/pages/ExhibitsPage";
import { EditExhibitPage } from "@/pages/EditExhibitPage";
import { TrashPage } from "@/pages/TrashPage";
import { TimelinePage } from "@/pages/TimelinePage";
import { RoomsPage } from "@/pages/RoomsPage";
import { buttonClass, Card } from "@/components/common/ui";

function RootLayout() {
  useWorldAutomation();
  const location = useLocation();
  const hideNav = shouldHideNav(location.pathname);
  const immersive =
    location.pathname === "/login" ||
    location.pathname.startsWith("/museum") ||
    location.pathname === "/world";

  return (
    <div
      className={
        hideNav ? "min-h-dvh" : "min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0"
      }
    >
      {immersive ? (
        <Outlet />
      ) : (
        <AppShell>
          <Outlet />
        </AppShell>
      )}
      <BottomNav />
    </div>
  );
}

function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <Card className="p-8">
        <h1 className="text-2xl">ページが見つかりません</h1>
        <Link to="/" className={`${buttonClass("primary")} mt-6`}>
          トップへ戻る
        </Link>
      </Card>
    </main>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: (
          <RequireAuth>
            <HomePage />
          </RequireAuth>
        ),
      },
      { path: "login", element: <LoginPage /> },
      {
        path: "world",
        element: (
          <RequireAuth>
            <Suspense
              fallback={
                <div className="grid h-dvh place-items-center bg-paper">
                  <Spinner label="世界を開いています" />
                </div>
              }
            >
              <WorldPage />
            </Suspense>
          </RequireAuth>
        ),
      },
      {
        path: "museum",
        element: (
          <RequireAuth>
            <Suspense
              fallback={
                <div className="grid h-dvh place-items-center bg-[#151210] text-paper">
                  <Spinner label="3Dを読み込んでいます" />
                </div>
              }
            >
              <MuseumPage />
            </Suspense>
          </RequireAuth>
        ),
      },
      {
        path: "setup",
        element: (
          <RequireAuth>
            <SetupPage />
          </RequireAuth>
        ),
      },
      {
        path: "settings",
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      {
        path: "timeline",
        element: (
          <RequireAuth>
            <TimelinePage />
          </RequireAuth>
        ),
      },
      {
        path: "rooms",
        element: (
          <RequireAuth>
            <RoomsPage />
          </RequireAuth>
        ),
      },
      {
        path: "exhibits",
        element: (
          <RequireAuth>
            <ExhibitsPage />
          </RequireAuth>
        ),
      },
      {
        path: "exhibits/trash",
        element: (
          <RequireAuth>
            <TrashPage />
          </RequireAuth>
        ),
      },
      {
        path: "exhibits/:id/edit",
        element: (
          <RequireAuth>
            <EditExhibitPage />
          </RequireAuth>
        ),
      },
      {
        path: "exhibits/new",
        element: (
          <RequireAuth>
            <ExhibitNewPage />
          </RequireAuth>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);