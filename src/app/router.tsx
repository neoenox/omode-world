import { createBrowserRouter, Link, Outlet } from "react-router";
import { RequireAuth } from "@/features/auth/guards";
import { LoginPage } from "@/pages/LoginPage";
import { MuseumTopPage } from "@/pages/MuseumTopPage";
import { lazy, Suspense } from "react";
import { Spinner } from "@/components/common/ui";

const MuseumPage = lazy(() =>
  import("@/pages/MuseumPage").then((module) => ({ default: module.MuseumPage })),
);
import { SetupPage } from "@/pages/SetupPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ExhibitNewPage } from "@/pages/ExhibitNewPage";
import { ExhibitsPage } from "@/pages/ExhibitsPage";
import { TimelinePage } from "@/pages/TimelinePage";
import { RoomsPage } from "@/pages/RoomsPage";
import { buttonClass, Card } from "@/components/common/ui";

function RootLayout() {
  return (
    <div className="min-h-dvh">
      <Outlet />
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
            <MuseumTopPage />
          </RequireAuth>
        ),
      },
      { path: "login", element: <LoginPage /> },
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