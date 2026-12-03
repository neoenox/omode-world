import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { useState } from "react";
import { api, patchJson } from "@/services/api/client";
import { useSession } from "@/features/auth/useSession";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";
import type { MuseumSummary } from "@shared/types/api";
import type { WorldSummary } from "@shared/types/world";

interface StorageResponse {
  bytes: number;
  objects: number;
  limits: { bytes: number; objects: number };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function SettingsPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const museum = session.data?.museum;
  const world = useQuery({
    queryKey: ["world"],
    queryFn: () => api<WorldSummary>("/api/world"),
  });
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const worldName = name ?? world.data?.name ?? "";

  const storage = useQuery({
    queryKey: ["storage"],
    queryFn: () => api<StorageResponse>("/api/storage"),
  });

  const save = useMutation({
    mutationFn: async (body: { name?: string; storeOriginals?: boolean }): Promise<unknown> =>
      body.name === undefined
        ? patchJson<MuseumSummary>("/api/museum", { storeOriginals: body.storeOriginals })
        : api<WorldSummary>("/api/world", {
            method: "PATCH",
            body: JSON.stringify({ name: body.name }),
          }),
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

  const usedRatio =
    storage.data && storage.data.limits.bytes > 0
      ? Math.min((storage.data.bytes / storage.data.limits.bytes) * 100, 100)
      : 0;

  return (
    <main className="mx-auto max-w-2xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Settings"
        title="設定"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            ホームへ
          </Link>
        }
      />

      <Card className="mt-8 p-6">
        <h2 className="text-lg">世界の名前</h2>
        <label htmlFor="museum-name" className="mt-4 block text-sm font-medium">
          名前
        </label>
        <input
          id="museum-name"
          value={worldName}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          className="field mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-base outline-none focus:border-clay sm:text-sm"
        />
        <button
          type="button"
          onClick={() => save.mutate({ name: worldName.trim() })}
          disabled={save.isPending || worldName.trim().length === 0}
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
        <h2 className="text-lg">写真の保存</h2>

        <label className="mt-4 flex items-start gap-3">
          <input
            type="checkbox"
            checked={museum?.storeOriginals ?? false}
            onChange={(event) => save.mutate({ storeOriginals: event.target.checked })}
            className="mt-1 size-4 accent-[var(--color-clay)]"
          />
          <span className="text-sm leading-relaxed">
            <span className="font-medium">元の写真もクラウドに保存する</span>
            <br />
            <span className="text-xs text-ink-soft">
              オンの場合、軽くした表示用の写真に加えて、撮影したままの写真も保存します。
              容量を多く使いますが、あとから高画質で取り出せます。動画は記録ごとに
              「クラウドに保存する」を選んだものだけを保存します（既定はオフ）。
            </span>
          </span>
        </label>

        <div className="mt-6 border-t border-line pt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-medium">ストレージ使用量</p>
            <p className="text-xs text-ink-faint">
              {storage.data ? `${storage.data.objects} / ${storage.data.limits.objects.toLocaleString()} ファイル` : "—"}
            </p>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-clay-soft">
            <div className="h-full rounded-full bg-clay" style={{ width: `${usedRatio}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink-faint">
            {storage.data
              ? `${formatBytes(storage.data.bytes)} / ${formatBytes(storage.data.limits.bytes)}`
              : "読み込み中…"}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-faint">
            写真は端末で軽くしてから保存します。元の写真を残さない設定なら、位置情報などの
            メタデータも保存されません。
          </p>
        </div>
      </Card>

      <Card className="mt-4 p-6">
        <h2 className="text-lg">子供</h2>
        <p className="mt-2 text-sm text-ink-soft">
          登録した子供は年齢の計算と年表に使います。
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
          バックアップとアカウント削除は準備中です。家族の記録は無料で取り出せる方針です。
        </p>
      </Card>
    </main>
  );
}