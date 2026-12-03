import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useSession } from "@/features/auth/useSession";
import { Spinner } from "@/components/common/ui";

export function RequireAuth({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="博物館を開いています" />
      </div>
    );
  }

  if (!session.data?.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}