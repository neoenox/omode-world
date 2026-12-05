import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { useState } from "react";
import { api, patchJson } from "@/services/api/client";
import { exportBackup, importBackup } from "@/services/backup";
import { useSession } from "@/features/auth/useSession";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";
import type { Child, MuseumSummary } from "@shared/types/api";
import type { WorldSummary } from "@shared/types/world";
import { ageParts, formatAge, toDateString } from "@shared/domain/age";
import { useWorldPrefs } from "@/stores/worldPrefs";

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
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [editingChild, setEditingChild] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editBirth, setEditBirth] = useState("");
  const [deletingChild, setDeletingChild] = useState<string | null>(null);
  const sound = useWorldPrefs((state) => state.sound);
  const setSound = useWorldPrefs((state) => state.setSound);
  const footsteps = useWorldPrefs((state) => state.footsteps);
  const setFootsteps = useWorldPrefs((state) => state.setFootsteps);
  const ambient = useWorldPrefs((state) => state.ambient);
  const setAmbient = useWorldPrefs((state) => state.setAmbient);
  const rainIntensity = useWorldPrefs((state) => state.rainIntensity);
  const setRainIntensity = useWorldPrefs((state) => state.setRainIntensity);
  const autoTime = useWorldPrefs((state) => state.autoTime);
  const setAutoTime = useWorldPrefs((state) => state.setAutoTime);
  const autoWeather = useWorldPrefs((state) => state.autoWeather);
  const setAutoWeather = useWorldPrefs((state) => state.setAutoWeather);
  const [backupBusy, setBackupBusy] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const worldName = name ?? world.data?.name ?? "";

  const storage = useQuery({
    queryKey: ["storage"],
    queryFn: () => api<StorageResponse>("/api/storage"),
  });

  const children = useQuery({
    queryKey: ["children"],
    queryFn: () => api<{ items: Child[] }>("/api/children"),
  });

  const saveChild = useMutation({
    mutationFn: (input: { id: string; displayName: string; birthDate: string }) =>
      api(`/api/children/${input.id}`, {
        method: "PATCH",
        body: JSON.stringify({ displayName: input.displayName, birthDate: input.birthDate }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setEditingChild(null);
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "保存に失敗しました"),
  });

  const deleteChild = useMutation({
    mutationFn: (id: string) => api(`/api/children/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setDeletingChild(null);
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "削除に失敗しました"),
  });

  const today = toDateString(new Date(), "Asia/Tokyo");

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

  async function handleExport() {
    setBackupBusy(true);
    setError(null);
    setBackupMessage(null);
    try {
      const result = await exportBackup((message) => setBackupMessage(message));
      setBackupMessage(`${result.memories}件の記録と${result.files}ファイルを書き出しました`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "書き出しに失敗しました");
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleImport(file: File) {
    setBackupBusy(true);
    setError(null);
    setBackupMessage(null);
    try {
      const result = await importBackup(file, (message) => setBackupMessage(message));
      await queryClient.invalidateQueries();
      setBackupMessage(
        `${result.memories}件の記録と${result.media}ファイルを取り込みました（既存の記録は残っています）`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "取り込みに失敗しました");
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setError(null);
    try {
      await api("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      window.localStorage.clear();
      window.sessionStorage.clear();
      await queryClient.invalidateQueries();
      navigate("/login", { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "削除に失敗しました");
    }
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
    <main className="mx-auto max-w-5xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
      <PageHeader
        eyebrow="Settings"
        title="設定"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            ホームへ
          </Link>
        }
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <div className="space-y-4">
      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">世界の名前</h2>
        <label htmlFor="museum-name" className="label-mono mt-4 block text-ink-faint">
          名前
        </label>
        <input
          id="museum-name"
          value={worldName}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          className="mt-2 w-full rounded-xl border border-line-strong bg-white/[0.06] px-4 py-2.5 text-base outline-none transition focus:border-lamp/60 focus:bg-white/[0.08] sm:text-sm"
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

      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">写真の保存</h2>

        <label className="mt-4 flex items-start gap-3">
          <input
            type="checkbox"
            checked={museum?.storeOriginals ?? false}
            onChange={(event) => save.mutate({ storeOriginals: event.target.checked })}
            className="mt-1 size-4 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white/[0.06] transition checked:border-lamp checked:bg-lamp checked:shadow-[0_0_10px_rgba(226,168,105,0.4)]"
          />
          <span className="text-sm leading-relaxed">
            <span className="font-medium">元の写真もクラウドに保存する</span>
            <br />
            <span className="text-xs text-ink-soft">
              オンの場合、軽くした表示用の写真に加えて、撮影したままの写真も保存します。
              容量を多く使いますが、あとから高画質で取り出せます。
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

          <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-lamp/60 to-lamp shadow-[0_0_12px_rgba(226,168,105,0.6)]"
              style={{ width: `${usedRatio}%` }}
            />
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

      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">子供</h2>
        <p className="mt-2 text-sm text-ink-soft">
          登録した子供は年齢の計算と年表に使います。記録は削除しても残ります。
        </p>

        <ul className="mt-4 divide-y divide-line">
          {(children.data?.items ?? []).map((child) => {
            const isEditing = editingChild === child.id;
            const isDeleting = deletingChild === child.id;

            if (isEditing) {
              return (
                <li key={child.id} className="py-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs text-ink-faint" htmlFor={`child-name-${child.id}`}>
                        呼び名
                      </label>
                      <input
                        id={`child-name-${child.id}`}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        maxLength={40}
                        className="mt-1 w-full rounded-lg border border-line bg-white/[0.04] px-3 py-2 text-base outline-none focus:border-lamp/60 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-ink-faint" htmlFor={`child-birth-${child.id}`}>
                        生年月日
                      </label>
                      <input
                        id={`child-birth-${child.id}`}
                        type="date"
                        value={editBirth}
                        onChange={(event) => setEditBirth(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-white/[0.04] px-3 py-2 text-base outline-none focus:border-lamp/60 sm:text-sm"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        saveChild.mutate({ id: child.id, displayName: editName.trim(), birthDate: editBirth })
                      }
                      disabled={saveChild.isPending || editName.trim().length === 0}
                      className={buttonClass("primary")}
                    >
                      {saveChild.isPending ? "保存中…" : "保存する"}
                    </button>
                    <button type="button" onClick={() => setEditingChild(null)} className={buttonClass("ghost")}>
                      やめる
                    </button>
                  </div>
                </li>
              );
            }

            return (
              <li key={child.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="text-sm font-medium">{child.displayName}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {child.birthDate} ・ {formatAge(ageParts(child.birthDate, today))}
                  </p>
                </div>

                {isDeleting ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => deleteChild.mutate(child.id)}
                      disabled={deleteChild.isPending}
                      className={buttonClass("danger")}
                    >
                      {deleteChild.isPending ? "削除中…" : "本当に削除"}
                    </button>
                    <button type="button" onClick={() => setDeletingChild(null)} className={buttonClass("ghost")}>
                      やめる
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingChild(child.id);
                        setEditName(child.displayName);
                        setEditBirth(child.birthDate);
                      }}
                      className={buttonClass("secondary")}
                    >
                      編集
                    </button>
                    <button type="button" onClick={() => setDeletingChild(child.id)} className={buttonClass("ghost")}>
                      削除
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <Link to="/setup" className={`${buttonClass("secondary")} mt-4`}>
          子供を追加する
        </Link>
      </Card>

      </div>
      <div className="space-y-4">
      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">世界の見た目</h2>
        <p className="mt-2 text-sm text-ink-soft">
          時間帯と天気を、端末の時刻や周期に合わせて自動で切り替えます。
        </p>

        <div className="mt-4 space-y-3">
          {[
            {
              label: "時間帯を端末の時刻に合わせる",
              value: autoTime,
              onChange: setAutoTime,
            },
            {
              label: "天気を2分ごとに変える",
              value: autoWeather,
              onChange: setAutoWeather,
            },
          ].map((item) => (
            <label key={item.label} className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={item.value}
                onChange={(event) => item.onChange(event.target.checked)}
                className="size-4 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white/[0.06] transition checked:border-lamp checked:bg-lamp checked:shadow-[0_0_10px_rgba(226,168,105,0.4)]"
              />
              <span className="text-sm text-ink-soft">{item.label}</span>
            </label>
          ))}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-baseline justify-between">
            <label htmlFor="rain-intensity" className="text-sm font-medium">
              雨脚
            </label>
            <span className="tnum text-xs text-ink-faint">
              {Math.round(rainIntensity * 100)}%
            </span>
          </div>
          <input
            id="rain-intensity"
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={rainIntensity}
            onChange={(event) => setRainIntensity(Number(event.target.value))}
            className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/[0.1] accent-[var(--color-lamp)]"
          />
          <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
            雨音の音量と、水たまりの波紋・地面の跳ね返りの強さが変わります。
          </p>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">サウンド</h2>
        <p className="mt-2 text-sm text-ink-soft">
          世界の中の音です。足音と環境音は個別に切り替えられます。
        </p>

        <div className="mt-4 space-y-3">
          {[
            { label: "音を出す", value: sound, onChange: setSound },
            { label: "足音", value: footsteps, onChange: setFootsteps },
            { label: "環境音（風・鳥・虫・水）", value: ambient, onChange: setAmbient },
          ].map((item) => (
            <label key={item.label} className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={item.value}
                onChange={(event) => item.onChange(event.target.checked)}
                className="size-4 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white/[0.06] transition checked:border-lamp checked:bg-lamp checked:shadow-[0_0_10px_rgba(226,168,105,0.4)]"
              />
              <span className="text-sm text-ink-soft">{item.label}</span>
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">バックアップ</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          記録と写真をZIPにまとめて保存できます。復元は「今の博物館に追加」します。
          既存の記録が消えることはありません。
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            disabled={backupBusy}
            className={buttonClass("primary")}
          >
            {backupBusy ? "処理中…" : "バックアップを書き出す"}
          </button>

          <label className={`${buttonClass("secondary")} cursor-pointer`}>
            バックアップから復元
            <input
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              disabled={backupBusy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void handleImport(file);
              }}
            />
          </label>
        </div>

        {backupMessage ? <p className="mt-3 text-xs text-ink-soft">{backupMessage}</p> : null}
      </Card>

      <Card className="mt-4 border-clay/30 p-6">
        <h2 className="text-[17px] tracking-tight">アカウント削除</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          削除すると即座にログアウトし、30日後に記録と写真がすべて消えます。
          30日以内ならログインし直すことで元に戻せます。
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="confirm-delete" className="text-xs text-ink-faint">
              確認のため「削除」と入力してください
            </label>
            <input
              id="confirm-delete"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              className="mt-1 w-40 rounded-lg border border-line bg-white/[0.04] px-3 py-2 text-base outline-none focus:border-lamp/60 sm:text-sm"
            />
          </div>
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={confirmText !== "削除"}
            className={buttonClass("danger")}
          >
            アカウントを削除
          </button>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-[17px] tracking-tight">端末とデータ</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={clearDeviceData} className={buttonClass("secondary")}>
            この端末のデータを消去
          </button>
          <button type="button" onClick={handleLogout} className={buttonClass("ghost")}>
            ログアウト
          </button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-faint">
          ログアウトしても記録は残ります。家族の記録は無料で取り出せる方針です。
        </p>
      </Card>
      </div>
      </div>
    </main>
  );
}