import { Suspense, lazy, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, postJson } from "@/services/api/client";
import type { ExhibitDetail, MuseumScene } from "@shared/types/api";
import { useExplorationStore } from "@/stores/explorationStore";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { buttonClass, Spinner } from "@/components/common/ui";
import type { ViewMode } from "@/three/MuseumCanvas";

const MuseumCanvas = lazy(() =>
  import("@/three/MuseumCanvas").then((module) => ({ default: module.MuseumCanvas })),
);

interface HealthResponse {
  environment: string;
}

function DetailSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery({
    queryKey: ["exhibit", id],
    queryFn: () => api<ExhibitDetail>(`/api/exhibits/${id}`),
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <div className="relative z-10 max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-paper-raised p-6 shadow-2xl sm:rounded-3xl sm:p-8">
        {query.isPending ? (
          <Spinner label="展示物を読み込んでいます" />
        ) : query.isError ? (
          <p className="text-sm text-ink-soft">展示物を読み込めませんでした。</p>
        ) : (
          <article>
            <p className="text-xs font-medium tracking-[0.18em] text-clay uppercase">
              {query.data.categoryName}
            </p>
            <h2 className="mt-2 text-2xl leading-snug">{query.data.title}</h2>
            <p className="mt-2 text-sm text-ink-faint">
              {query.data.eventDate}
              {query.data.ageLabel ? ` ・ ${query.data.ageLabel}` : ""}
            </p>

            {query.data.description ? (
              <p className="mt-5 text-sm leading-relaxed text-ink-soft">{query.data.description}</p>
            ) : null}

            {query.data.childComment ? (
              <blockquote className="mt-5 border-l-2 border-clay pl-4 text-sm leading-relaxed">
                {query.data.childComment}
                <footer className="mt-1 text-xs text-ink-faint">子どものことば</footer>
              </blockquote>
            ) : null}

            {query.data.parentComment ? (
              <p className="mt-4 rounded-xl bg-clay-soft px-4 py-3 text-sm leading-relaxed">
                {query.data.parentComment}
              </p>
            ) : null}

            <button type="button" onClick={onClose} className={`${buttonClass("secondary")} mt-6`}>
              閉じる
            </button>
          </article>
        )}
      </div>
    </div>
  );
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
  const mode: ViewMode = requested === "gallery" || profile.isTouch ? "orbit" : "walk";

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
              scene={sceneQuery.data}
              mode={mode}
              focusedId={focusedId}
              onSelect={mode === "orbit" ? openDetail : undefined}
              shadows={profile.shadows}
              maxDpr={profile.maxDpr}
            />
          </Suspense>
        )}
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6">
        <div className="pointer-events-auto rounded-full bg-black/35 px-4 py-1.5 text-xs tracking-[0.15em] text-paper/80 uppercase backdrop-blur">
          {mode === "walk" ? "一人称探索" : "鑑賞モード"}
        </div>
        <Link
          to="/"
          className="pointer-events-auto rounded-full bg-black/35 px-4 py-1.5 text-xs text-paper/80 backdrop-blur transition hover:bg-black/50 hover:text-paper"
        >
          退出する
        </Link>
      </header>

      {mode === "walk" && !locked && !detailId ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="pointer-events-auto rounded-2xl border border-white/10 bg-black/45 px-6 py-5 text-center text-paper backdrop-blur">
            <p className="font-display text-lg">クリックして歩く</p>
            <p className="mt-2 text-xs text-paper/65">
              WASD 移動 / マウス 視点 / E で見る / ESC で解除
            </p>
          </div>
        </div>
      ) : null}

      {mode === "walk" && locked ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="size-1.5 rounded-full bg-paper/70" />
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

      {detailId ? <DetailSheet id={detailId} onClose={closeDetail} /> : null}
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
        <span className="mr-2 rounded border border-white/30 px-1.5 py-0.5 text-[10px] tracking-widest">E</span>
        {title.data ?? "見る"}
      </div>
    </div>
  );
}