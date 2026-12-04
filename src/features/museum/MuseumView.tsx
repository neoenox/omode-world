import { Suspense, lazy, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, postJson } from "@/services/api/client";
import type { ExhibitDetail, MuseumScene } from "@shared/types/api";
import { useExplorationStore } from "@/stores/explorationStore";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { buttonClass, Spinner } from "@/components/common/ui";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";
import type { ViewMode } from "@/three/MuseumCanvas";

const MuseumCanvas = lazy(() =>
  import("@/three/MuseumCanvas").then((module) => ({ default: module.MuseumCanvas })),
);

interface HealthResponse {
  environment: string;
}

export function MuseumView() {
  const [searchParams] = useSearchParams();
  const profile = useDeviceProfile();
  const sceneQuery = useQuery({
    queryKey: ["scene"],
    queryFn: () => api<MuseumScene>("/api/museum/scene"),
  });
  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: () => api<HealthResponse>("/api/health"),
    staleTime: Infinity,
  });
  const queryClient = useQueryClient();

  const focusedId = useExplorationStore((state) => state.focusedId);
  const detailId = useExplorationStore((state) => state.detailId);
  const locked = useExplorationStore((state) => state.locked);
  const openDetail = useExplorationStore((state) => state.openDetail);
  const closeDetail = useExplorationStore((state) => state.closeDetail);
  const setFocused = useExplorationStore((state) => state.setFocused);

  const requested = searchParams.get("mode");
  const [modeOverride, setModeOverride] = useState<ViewMode | null>(null);
  const [lockFailed, setLockFailed] = useState(false);
  const mode: ViewMode = profile.isTouch
    ? "orbit"
    : modeOverride ?? (requested === "gallery" ? "orbit" : "walk");

  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  useEffect(() => {
    setFocused(null);
    return () => setFocused(null);
  }, [setFocused]);

  async function seed() {
    setSeeding(true);
    setSeedError(null);
    try {
      await postJson("/api/dev/seed-exhibits", {});
      await queryClient.invalidateQueries({ queryKey: ["scene"] });
      await queryClient.invalidateQueries({ queryKey: ["museum"] });
      await queryClient.invalidateQueries({ queryKey: ["unlocks"] });
    } catch (cause) {
      setSeedError(cause instanceof Error ? cause.message : "配置に失敗しました");
    } finally {
      setSeeding(false);
    }
  }

  const isDevelopment = healthQuery.data?.environment === "development";
  const isEmpty =
    sceneQuery.data?.rooms.every((room) => room.slots.every((slot) => !slot.exhibit)) ?? false;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#151210]">
      <div className="absolute inset-0">
        {sceneQuery.isPending ? (
          <div className="grid h-full place-items-center text-paper">
            <Spinner label="博物館を建てています" />
          </div>
        ) : sceneQuery.isError ? (
          <div className="grid h-full place-items-center px-6 text-center text-paper">
            <div>
              <p className="font-display text-xl">3D空間を読み込めませんでした</p>
              <p className="mt-2 text-sm text-paper/60">{sceneQuery.error.message}</p>
              <Link to="/" className={`${buttonClass("secondary")} mt-6`}>
                トップへ戻る
              </Link>
            </div>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="grid h-full place-items-center text-paper">
                <Spinner label="3Dを準備しています" />
              </div>
            }
          >
            <MuseumCanvas
              key={mode}
              scene={sceneQuery.data}
              mode={mode}
              focusedId={focusedId}
              onSelect={mode === "orbit" ? openDetail : undefined}
              shadows={profile.shadows}
              maxDpr={profile.maxDpr}
              fallback={lockFailed}
              onLockFailed={() => setLockFailed(true)}
            />
          </Suspense>
        )}
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:p-6">
        <div className="pointer-events-auto flex items-center gap-2">
          <span className="rounded-full bg-black/35 px-4 py-2 text-xs tracking-[0.15em] text-paper/80 uppercase backdrop-blur">
            {mode === "walk" ? "一人称探索" : "鑑賞モード"}
          </span>

          {!profile.isTouch ? (
            <div className="flex overflow-hidden rounded-full bg-black/35 p-0.5 backdrop-blur">
              {(["walk", "orbit"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setModeOverride(value)}
                  className={`rounded-full px-3 py-1.5 text-xs transition ${
                    mode === value ? "bg-lamp font-medium text-[#1a1206]" : "text-paper/70 hover:text-paper"
                  }`}
                >
                  {value === "walk" ? "歩く" : "見渡す"}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <Link
          to="/"
          className="pointer-events-auto rounded-full bg-black/35 px-4 py-2 text-xs text-paper/80 backdrop-blur transition hover:bg-black/50 hover:text-paper"
        >
          退出する
        </Link>
      </header>

      {mode === "walk" && !locked && !detailId && !lockFailed ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="pointer-events-auto rounded-2xl border border-white/10 bg-black/45 px-6 py-5 text-center text-paper backdrop-blur">
            <p className="font-display text-lg">クリックして歩く</p>
            <p className="mt-2 text-xs text-paper/65">
              WASD 移動 / マウス 視点 / E またはクリックで見る / ESC で解除
            </p>
          </div>
        </div>
      ) : null}

      {mode === "walk" && locked ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="size-1.5 rounded-full bg-paper/70" />
        </div>
      ) : null}

      {mode === "walk" && lockFailed && !detailId ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">
          <div className="rounded-full bg-black/45 px-5 py-2 text-xs text-white/85 backdrop-blur">
            ドラッグで視点 / WASD で移動 / 中央の展示物をクリックで見る
          </div>
        </div>
      ) : null}

      {mode === "walk" && locked && focusedId ? (
        <FocusPrompt />
      ) : null}

      {isEmpty && !sceneQuery.isPending ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-5">
          <div className="pointer-events-auto max-w-sm rounded-2xl border border-white/10 bg-black/55 p-5 text-paper backdrop-blur">
            <p className="font-display text-lg">まだ作品が飾られていません</p>
            <p className="mt-1 text-xs leading-relaxed text-paper/65">
              展示物を登録すると、空いている額縁に自動で飾られます。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/exhibits/new" className={buttonClass("primary")}>
                作品を登録する
              </Link>
              {isDevelopment ? (
                <button
                  type="button"
                  onClick={seed}
                  disabled={seeding}
                  className="rounded-full border border-white/20 px-4 py-2 text-xs text-paper/80 transition hover:bg-white/10 disabled:opacity-50"
                >
                  {seeding ? "配置中…" : "サンプルを飾る（開発用）"}
                </button>
              ) : null}
            </div>
            {seedError ? <p className="mt-3 text-xs text-red-300">{seedError}</p> : null}
          </div>
        </div>
      ) : null}

      {detailId ? <ExhibitDetailSheet id={detailId} onClose={closeDetail} /> : null}
    </div>
  );
}

function FocusPrompt() {
  const focusedId = useExplorationStore((state) => state.focusedId);
  const title = useQuery({
    queryKey: ["scene", "title", focusedId],
    queryFn: async () => {
      if (!focusedId) return null;
      const detail = await api<ExhibitDetail>(`/api/exhibits/${focusedId}`);
      return detail.title;
    },
    enabled: Boolean(focusedId),
    staleTime: 60_000,
  });

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">
      <div className="rounded-full border border-white/15 bg-black/55 px-5 py-2 text-sm text-paper backdrop-blur">
        <span className="mr-2 rounded border border-white/30 px-1.5 py-0.5 text-[10px] tracking-widest">E / クリック</span>
        {title.data ?? "見る"}
      </div>
    </div>
  );
}