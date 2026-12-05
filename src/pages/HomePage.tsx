import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { api } from "@/services/api/client";
import type { WorldSummary } from "@shared/types/world";
import { buttonClass, Card, PageHeader, RecordThumb, SectionLabel, Spinner } from "@/components/common/ui";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";
import { OBJECT_LABELS, type ObjectType } from "@shared/domain/world";
import { useWorldPrefs } from "@/stores/worldPrefs";

const WorldPreview = lazy(() =>
  import("@/three/world/WorldPreview").then((module) => ({ default: module.WorldPreview })),
);

export function HomePage() {
  const location = useLocation();
  const profile = useDeviceProfile();
  const state = location.state as
    | {
        unlocked?: string[];
        worldChanges?: Array<{ objectId?: string; objectType: string; areaKey?: string }>;
      }
    | null;
  const unlocked = (state?.unlocked ?? []).filter(Boolean);
  const worldChanges = state?.worldChanges ?? [];
  const [dismissed, setDismissed] = useState(false);
  const [changesDismissed, setChangesDismissed] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<string | null>(null);
  const time = useWorldPrefs((state) => state.time);
  const weather = useWorldPrefs((state) => state.weather);
  const rainIntensity = useWorldPrefs((state) => state.rainIntensity);

  const worldQuery = useQuery({
    queryKey: ["world"],
    queryFn: () => api<WorldSummary>("/api/world"),
  });

  if (worldQuery.isPending) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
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
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
      <PageHeader
        eyebrow="Our world"
        title={world.name}
        description="記録が増えると、世界が少しずつ広がっていきます。"
      />

      {worldChanges.length > 0 && !changesDismissed ? (
        <div className="animate-rise mt-8 flex items-start justify-between gap-4 rounded-xl border border-lamp/25 bg-lamp/[0.07] px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-lamp shadow-[0_0_10px_rgba(226,168,105,0.9)]" />
            <div>
              <SectionLabel>World changed</SectionLabel>
              <p className="mt-1 text-sm text-ink-soft">
                世界に
                <span className="font-medium text-ink">
                  {Array.from(
                    new Set(
                      worldChanges.map(
                        (change) => OBJECT_LABELS[change.objectType as ObjectType] ?? "もの",
                      ),
                    ),
                  ).join("と")}
                </span>
                が増えました。
              </p>
              {(() => {
                const first = worldChanges.find((change) => change.objectId);
                if (!first?.objectId) return null;
                const params = new URLSearchParams({ spawn: first.objectId });
                if (first.areaKey) params.set("area", first.areaKey);
                return (
                  <Link to={`/world?${params.toString()}`} className={`${buttonClass("primary")} mt-3`}>
                    世界で見る
                  </Link>
                );
              })()}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setChangesDismissed(true)}
            aria-label="閉じる"
            className="rounded-full px-2 py-1 text-sm text-ink-faint transition hover:bg-white/5 hover:text-ink"
          >
            ×
          </button>
        </div>
      ) : null}

      {/* ジオラマ窓: 3Dの世界を暗がりに浮かぶ一室として見せる */}
      <section className="mt-8">
        <div className="bezel relative overflow-hidden rounded-2xl border border-line bg-[#0f131b]">
          <div className="h-[15rem] w-full sm:h-[24rem]">
            <Suspense fallback={<div className="size-full bg-gradient-to-b from-[#18202c] to-[#0e1219]" />}>
              <WorldPreview
          world={world}
          tier={profile.tier}
          time={time}
          weather={weather}
          rainIntensity={rainIntensity}
          growingObjectId={
            changesDismissed ? null : (worldChanges.find((change) => change.objectId)?.objectId ?? null)
          }
        />
            </Suspense>
          </div>

          {/* 窓の内側のヴィネットと灯り */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,12,0.35)_0%,transparent_22%,transparent_55%,rgba(6,8,12,0.55)_100%)]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lamp/60 to-transparent" />
          <div className="grain pointer-events-none absolute inset-0" />

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 bg-gradient-to-t from-[#07080c]/85 via-[#07080c]/35 to-transparent p-5 pt-20 sm:p-8">
            <div>
              <SectionLabel>Enter</SectionLabel>
              <h2 className="mt-2 text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] leading-tight text-white">
                世界に入る
              </h2>
              <p className="mt-2 text-[13px] text-white/60">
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
        </div>
      </section>

      {/* 展示室のプレート: 数字を1本の帯に並べる */}
      <section className="mt-4 grid grid-cols-3 divide-x divide-line rounded-[var(--radius-card)] border border-line bg-white/[0.02]">
        {[
          { label: "記録", value: world.metrics.total, unit: "件" },
          { label: "エリア", value: unlockedAreas, unit: `/ ${world.areas.length}` },
          { label: "世界のもの", value: world.objects.length, unit: "個" },
        ].map((stat) => (
          <div key={stat.label} className="px-5 py-5 sm:px-7">
            <p className="label-mono text-ink-faint">{stat.label}</p>
            <p className="tnum mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-[clamp(1.5rem,1.2rem+1vw,2.1rem)] leading-none text-ink">
                {stat.value}
              </span>
              <span className="text-xs text-ink-faint">{stat.unit}</span>
            </p>
          </div>
        ))}
      </section>

      {next && remaining !== null ? (
        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <SectionLabel>Next</SectionLabel>
              <p className="mt-2 font-display text-xl text-ink">
                {next.name}まで、あと
                <span className="tnum text-lamp"> {remaining} </span>
                件
              </p>
            </div>
            <p className="tnum text-xs text-ink-faint">
              {next.current} / {next.target}
            </p>
          </div>
          <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-lamp/60 to-lamp shadow-[0_0_12px_rgba(226,168,105,0.7)] transition-[width] duration-700"
              style={{ width: `${Math.min((next.current / next.target) * 100, 100)}%` }}
            />
          </div>
        </section>
      ) : null}

      <section className="mt-14">
        <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
          <div>
            <SectionLabel>Collection</SectionLabel>
            <h2 className="mt-2">最近の記録</h2>
          </div>
          <Link
            to="/exhibits"
            className="group inline-flex items-center gap-1.5 text-[13px] text-ink-soft transition hover:text-lamp"
          >
            すべて見る
            <span className="transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        </div>

        {world.recentMemories.length === 0 ? (
          <Card className="mt-6 p-10 text-center">
            <p className="font-display text-lg">まだ記録がありません</p>
            <p className="mt-2 text-sm text-ink-soft">
              最初の一枚を登録すると、世界に家と庭が生まれます。
            </p>
            <Link to="/exhibits/new" className={`${buttonClass("primary")} mt-5`}>
              記録を追加する
            </Link>
          </Card>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {world.recentMemories.map((memory, index) => (
              <li key={memory.id} className="animate-rise" style={{ animationDelay: `${index * 45}ms` }}>
                <button
                  type="button"
                  onClick={() => setSelectedMemory(memory.id)}
                  className="lift lamp-rule group block w-full overflow-hidden rounded-xl border border-line bg-white/[0.04] text-left"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <RecordThumb
                      thumbUrl={memory.thumbUrl}
                      categoryKey={memory.categoryKey}
                      categoryName={memory.categoryName}
                      className="transition duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="px-3.5 py-3">
                    <p className="truncate text-[13px] font-medium text-ink">{memory.title}</p>
                    <p className="tnum mt-1 text-[11px] text-ink-faint">
                      {memory.eventDate.replaceAll("-", ".")}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selectedMemory ? (
        <ExhibitDetailSheet id={selectedMemory} onClose={() => setSelectedMemory(null)} />
      ) : null}

      {unlocked.length > 0 && !dismissed ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5 backdrop-blur-md">
          <div className="animate-rise relative w-full max-w-md overflow-hidden rounded-2xl border border-lamp/25 bg-paper-raised p-8 text-center shadow-[0_40px_120px_-40px_rgba(226,168,105,0.5)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(226,168,105,0.22),transparent)]" />
            <div className="relative">
              <SectionLabel>World changed</SectionLabel>
              <h2 className="mt-3 text-2xl leading-snug">世界がひろがりました</h2>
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
        </div>
      ) : null}
    </main>
  );
}