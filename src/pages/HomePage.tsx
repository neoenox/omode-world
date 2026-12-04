import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { api } from "@/services/api/client";
import type { WorldSummary } from "@shared/types/world";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";
import { OBJECT_LABELS, type ObjectType } from "@shared/domain/world";

const WorldPreview = lazy(() =>
  import("@/three/world/WorldPreview").then((module) => ({ default: module.WorldPreview })),
);

export function HomePage() {
  const location = useLocation();
  const profile = useDeviceProfile();
  const state = location.state as
    | { unlocked?: string[]; worldChanges?: Array<{ objectType: string }> }
    | null;
  const unlocked = (state?.unlocked ?? []).filter(Boolean);
  const worldChanges = state?.worldChanges ?? [];
  const [dismissed, setDismissed] = useState(false);
  const [changesDismissed, setChangesDismissed] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<string | null>(null);

  const worldQuery = useQuery({
    queryKey: ["world"],
    queryFn: () => api<WorldSummary>("/api/world"),
  });

  if (worldQuery.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="世界を準備しています" />
      </div>
    );
  }

  if (worldQuery.isError) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <Card className="p-8">
          <h1 className="text-xl">世界を開けませんでした</h1>
          <p className="mt-2 text-sm text-ink-soft">{worldQuery.error.message}</p>
        </Card>
      </main>
    );
  }

  const world = worldQuery.data;
  const unlockedAreas = world.areas.filter((area) => area.unlocked).length;
  const next = world.nextUnlock;
  const remaining = next ? Math.max(next.target - next.current, 0) : null;

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Our world"
        title={world.name}
        description="記録が増えると、世界が少しずつ広がっていきます。"
        actions={
          <nav className="hidden items-center gap-1 md:flex">
            <Link to="/exhibits" className={buttonClass("ghost")}>
              記録
            </Link>
            <Link to="/timeline" className={buttonClass("ghost")}>
              年表
            </Link>
            <Link to="/settings" className={buttonClass("ghost")}>
              設定
            </Link>
          </nav>
        }
      />

      {worldChanges.length > 0 && !changesDismissed ? (
        <div className="animate-rise mt-6 flex items-start justify-between gap-4 rounded-2xl border border-moss/30 bg-moss/10 px-5 py-4">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-moss uppercase">World changed</p>
            <p className="mt-1 text-sm text-ink">
              世界に
              <span className="font-medium">
                {Array.from(new Set(worldChanges.map((change) => OBJECT_LABELS[change.objectType as ObjectType] ?? "もの"))).join("と")}
              </span>
              が増えました。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setChangesDismissed(true)}
            aria-label="閉じる"
            className="rounded-full px-2 py-1 text-sm text-ink-soft hover:bg-black/5"
          >
            ×
          </button>
        </div>
      ) : null}

      <section className="mt-8">
        <Card className="relative overflow-hidden">
          <div className="h-56 w-full bg-gradient-to-b from-[#bcd6e6] to-[#d9e7d2] sm:h-72">
            <Suspense fallback={null}>
              <WorldPreview world={world} tier={profile.tier} />
            </Suspense>
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 sm:p-7">
            <div className="text-white">
              <p className="text-xs font-medium tracking-[0.18em] uppercase">World</p>
              <h2 className="mt-1.5 font-display text-2xl">世界に入る</h2>
              <p className="mt-1 text-xs text-white/75">
                {world.metrics.total} 件の記録から、{world.objects.length} のものが生まれました。
              </p>
            </div>
            <div className="flex gap-2">
              {profile.isTouch ? (
                <Link to="/world" className={buttonClass("primary")}>
                  世界を見る
                </Link>
              ) : (
                <>
                  <Link to="/world" className={buttonClass("primary")}>
                    歩く
                  </Link>
                  <Link to="/world?mode=gallery" className={buttonClass("secondary")}>
                    見渡す
                  </Link>
                </>
              )}
            </div>
          </div>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="px-4 py-4">
          <p className="text-xs text-ink-faint">記録</p>
          <p className="mt-1 font-display text-2xl">
            {world.metrics.total}
            <span className="ml-1 text-sm text-ink-soft">件</span>
          </p>
        </Card>
        <Card className="px-4 py-4">
          <p className="text-xs text-ink-faint">エリア</p>
          <p className="mt-1 font-display text-2xl">
            {unlockedAreas}
            <span className="ml-1 text-sm text-ink-soft">/ {world.areas.length}</span>
          </p>
        </Card>
        <Card className="px-4 py-4">
          <p className="text-xs text-ink-faint">世界のもの</p>
          <p className="mt-1 font-display text-2xl">
            {world.objects.length}
            <span className="ml-1 text-sm text-ink-soft">個</span>
          </p>
        </Card>
      </section>

      {next && remaining !== null ? (
        <section className="mt-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-medium tracking-[0.18em] text-clay uppercase">Next</p>
                <p className="mt-1 font-display text-lg">
                  {next.name}まで、あと{remaining}件
                </p>
              </div>
              <p className="text-xs text-ink-faint">
                {next.current} / {next.target}
              </p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-clay-soft">
              <div
                className="h-full rounded-full bg-clay transition-[width]"
                style={{ width: `${Math.min((next.current / next.target) * 100, 100)}%` }}
              />
            </div>
          </Card>
        </section>
      ) : null}

      <section className="mt-10">
        <div className="flex items-end justify-between">
          <h2 className="text-lg">最近の記録</h2>
          <Link to="/exhibits" className="text-sm text-ink-soft underline-offset-4 hover:underline">
            すべて見る
          </Link>
        </div>

        {world.recentMemories.length === 0 ? (
          <Card className="mt-4 p-8 text-center">
            <p className="font-display text-lg">まだ記録がありません</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
              最初の一枚を登録すると、世界に家と庭が生まれます。
            </p>
            <Link to="/exhibits/new" className={`${buttonClass("primary")} mt-5`}>
              記録を追加する
            </Link>
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {world.recentMemories.map((memory) => (
              <button
                key={memory.id}
                type="button"
                onClick={() => setSelectedMemory(memory.id)}
                className="text-left"
              >
              <Card className="h-full overflow-hidden transition hover:border-ink-faint">
                <div className="aspect-[4/3] bg-clay-soft">
                  {memory.thumbUrl ? (
                    <img src={memory.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center text-xs text-ink-faint">
                      {memory.categoryName}
                    </div>
                  )}
                </div>
                <div className="px-4 py-3">
                  <p className="truncate text-sm font-medium">{memory.title}</p>
                  <p className="mt-1 text-xs text-ink-faint">{memory.eventDate}</p>
                </div>
              </Card>
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedMemory ? (
        <ExhibitDetailSheet id={selectedMemory} onClose={() => setSelectedMemory(null)} />
      ) : null}

      {unlocked.length > 0 && !dismissed ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-5 backdrop-blur-sm">
          <div className="animate-rise w-full max-w-md rounded-3xl border border-line bg-paper-raised p-8 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-[0.22em] text-clay uppercase">World changed</p>
            <h2 className="mt-3 font-display text-2xl leading-snug">
              世界が
              <br />
              ひろがりました
            </h2>
            <p className="mt-3 text-sm text-ink-soft">{unlocked.join("、")}</p>
            <div className="mt-7 flex justify-center gap-3">
              <Link to="/world" className={buttonClass("primary")}>
                見に行く
              </Link>
              <button type="button" onClick={() => setDismissed(true)} className={buttonClass("ghost")}>
                あとで
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}