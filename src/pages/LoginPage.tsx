import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { useState } from "react";
import { useSession } from "@/features/auth/useSession";
import { api, postJson } from "@/services/api/client";
import { buttonClass, Card, ErrorNote } from "@/components/common/ui";

interface HealthResponse {
  ok: boolean;
  environment: string;
  oauthConfigured?: boolean;
}

export function LoginPage() {
  const session = useSession();
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api<HealthResponse>("/api/health"),
    staleTime: Infinity,
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (session.data?.user) {
    return <Navigate to="/" replace />;
  }

  const devLoginEnabled = health.data?.environment === "development";
  const oauthConfigured = health.data?.oauthConfigured ?? false;

  async function handleDevLogin() {
    setPending(true);
    setError(null);
    try {
      await postJson("/api/auth/dev-login", {});
      await queryClient.invalidateQueries();
      navigate("/", { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ログインに失敗しました");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <p className="mb-3 text-xs font-medium tracking-[0.22em] text-clay uppercase">
          Family Museum
        </p>
        <h1 className="text-3xl leading-tight">
          家族の記録が、
          <br />
          世界になる。
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          絵、工作、写真、ふとした発見。記録を追加するたびに、家と庭のある小さな世界が
          少しずつ広がっていきます。
        </p>

        <Card className="mt-8 p-6">
          {oauthConfigured ? (
            <a href="/api/auth/login" className={`${buttonClass("primary")} w-full`}>
              Google でログイン
            </a>
          ) : (
            <div className="rounded-lg border border-line bg-paper px-4 py-3 text-xs leading-relaxed text-ink-soft">
              Google ログインは未設定です。`.dev.vars` に
              <code className="mx-1 rounded bg-clay-soft px-1">GOOGLE_CLIENT_ID</code>
              と
              <code className="mx-1 rounded bg-clay-soft px-1">GOOGLE_CLIENT_SECRET</code>
              を設定してください（手順は docs/setup-oauth.md）。
            </div>
          )}

          {devLoginEnabled ? (
            <div className="mt-4 border-t border-line pt-4">
              <p className="mb-3 text-xs text-ink-faint">
                開発環境では Google の設定なしで試せます。
              </p>
              <button
                type="button"
                onClick={handleDevLogin}
                disabled={pending}
                className={`${buttonClass("secondary")} w-full`}
              >
                {pending ? "準備中…" : "開発用ログイン"}
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="mt-4">
              <ErrorNote message={error} />
            </div>
          ) : null}
        </Card>

        <p className="mt-6 text-center text-xs text-ink-faint">
          写真と音声は家族だけが閲覧できます。
        </p>
      </div>
    </main>
  );
}