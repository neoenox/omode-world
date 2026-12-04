import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { useState } from "react";
import { useSession } from "@/features/auth/useSession";
import { api, postJson } from "@/services/api/client";
import { buttonClass, ErrorNote, SectionLabel } from "@/components/common/ui";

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
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-12">
      {/* 灯りと暗がり */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_36rem_at_50%_8%,rgba(226,168,105,0.16),transparent_65%)]" />
      <div className="grain pointer-events-none absolute inset-0" />

      <div className="relative w-full max-w-lg">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[11px] border border-lamp/25 bg-gradient-to-b from-lamp/20 to-transparent">
            <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 text-lamp" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 16V9l7-5 7 5v7" />
              <path d="M7.5 16v-4.5h5V16" />
              <path d="M2 16h16" />
            </svg>
          </span>
          <span className="font-display text-sm tracking-tight text-ink">
            おもいで<span className="text-lamp">ミュージアム</span>
          </span>
        </div>

        <SectionLabel>
          <span className="mt-8 block">Family museum</span>
        </SectionLabel>
        <h1 className="mt-4 text-[clamp(2.4rem,1.8rem+2.4vw,3.6rem)] leading-[1.08] tracking-[-0.03em]">
          家族の記録が、
          <br />
          <span className="text-lamp">世界</span>になる。
        </h1>
        <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-soft">
          絵、工作、写真、ふとした発見。記録を追加するたびに、家と庭のある小さな世界が
          少しずつ広がっていきます。
        </p>

        <div className="mt-10 border-t border-line pt-8">
          {oauthConfigured ? (
            <a href="/api/auth/login" className={`${buttonClass("primary")} w-full`}>
              Google でログイン
            </a>
          ) : (
            <div className="rounded-xl border border-line bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-ink-soft">
              Google ログインは未設定です。`.dev.vars` に
              <code className="mx-1 rounded bg-white/[0.07] px-1.5 py-0.5 text-ink">GOOGLE_CLIENT_ID</code>
              と
              <code className="mx-1 rounded bg-white/[0.07] px-1.5 py-0.5 text-ink">GOOGLE_CLIENT_SECRET</code>
              を設定してください（手順は docs/setup-oauth.md）。
            </div>
          )}

          {devLoginEnabled ? (
            <div className="mt-4">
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
        </div>

        <p className="mt-8 text-xs text-ink-faint">
          写真と音声は家族だけが閲覧できます。世界はあなたの記録だけでできています。
        </p>
      </div>
    </main>
  );
}