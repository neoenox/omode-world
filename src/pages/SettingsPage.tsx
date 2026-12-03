import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { useState } from "react";
import { api, patchJson } from "@/services/api/client";
import { useSession } from "@/features/auth/useSession";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";
import type { MuseumSummary } from "@shared/types/api";

export function SettingsPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const museum = session.data?.museum;
  const [name, setName] = useState(museum?.name ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => patchJson<MuseumSummary>("/api/museum", { name: name.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setError(null);
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "保存に失敗しました"),
  });

  async function handleLogout() {
    await api("/api/auth/logout", { method: "POST" });
    await queryClient.invalidateQueries();
    navigate("/login", { replace: true });
  }

  function clearDeviceData() {
    window.localStorage.clear();
    window.sessionStorage.clear();
    setError("この端末のキャッシュを消去しました。");
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Settings"
        title="設定"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            トップへ
          </Link>
        }
      />

      <Card className="mt-8 p-6">
        <h2 className="text-lg">博物館</h2>
        <label htmlFor="museum-name" className="mt-4 block text-sm font-medium">
          名前
        </label>
        <input
          id="museum-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          className="mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-base outline-none focus:border-clay sm:text-sm"
        />
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending || name.trim().length === 0}
          className={`${buttonClass("primary")} mt-4`}
        >
          {save.isPending ? "保存中…" : "保存する"}
        </button>
        {error ? (
          <div className="mt-4">
            <ErrorNote message={error} />
          </div>
        ) : null}
      </Card>

      <Card className="mt-4 p-6">
        <h2 className="text-lg">子供</h2>
        <p className="mt-2 text-sm text-ink-soft">
          {session.data?.museum ? "登録済みの子供は成長年表の切り替えに使います。" : "まだ登録されていません。"}
        </p>
        <Link to="/setup" className={`${buttonClass("secondary")} mt-4`}>
          子供を追加する
        </Link>
      </Card>

      <Card className="mt-4 p-6">
        <h2 className="text-lg">端末とデータ</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={clearDeviceData} className={buttonClass("secondary")}>
            この端末のデータを消去
          </button>
          <button type="button" onClick={handleLogout} className={buttonClass("ghost")}>
            ログアウト
          </button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-faint">
          バックアップとアカウント削除は Phase 6 で実装します。家族のデータは無料で取り出せる方針です。
        </p>
      </Card>
    </main>
  );
}