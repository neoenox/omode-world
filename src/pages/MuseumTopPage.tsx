import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { api } from "@/services/api/client";
import type { MuseumSummary, UnlockStatus } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <Card className="px-5 py-4">
      <p className="text-xs text-ink-faint">{label}</p>
      <p className="mt-1 font-display text-2xl">
        {value}
        <span className="ml-1 text-sm text-ink-soft">{unit}</span>
      </p>
    </Card>
  );
}

function ExhibitTile({ exhibit }: { exhibit: MuseumSummary["recentExhibits"][number] }) {
  return (
    <Card className="overflow-hidden">
      <div className="aspect-[4/3] bg-clay-soft">
        {exhibit.thumbUrl ? (
          <img
            src={exhibit.thumbUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center text-xs text-ink-faint">
            {exhibit.categoryName}
          </div>
        )}
      </div>
      <div className="px-4 py-3">
        <p className="truncate text-sm font-medium">{exhibit.title}</p>
        <p className="mt-1 text-xs text-ink-faint">
          {exhibit.eventDate}
          {exhibit.ageLabel ? ` ・ ${exhibit.ageLabel}` : ""}
        </p>
      </div>
    </Card>
  );
}

export function MuseumTopPage() {
  const location = useLocation();
  const profile = useDeviceProfile();
  const unlocked = ((location.state as { unlocked?: string[] } | null)?.unlocked ?? []).filter(Boolean);
  const [dismissed, setDismissed] = useState(false);

  const museumQuery = useQuery({
    queryKey: ["museum"],
    queryFn: () => api<MuseumSummary>("/api/museum"),
  });

  const unlocksQuery = useQuery({
    queryKey: ["unlocks"],
    queryFn: () => api<{ items: UnlockStatus[] }>("/api/unlocks"),
  });

  if (museumQuery.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="博物館を準備しています" />
      </div>
    );
  }

  if (museumQuery.isError) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <Card className="p-8">
          <h1 className="text-xl">博物館を開けませんでした</h1>
          <p className="mt-2 text-sm text-ink-soft">{museumQuery.error.message}</p>
        </Card>
      </div>
    );
  }

  const museum = museumQuery.data;
  const nextLocked = unlocksQuery.data?.items.find((item) => !item.unlocked);

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Museum"
        title={museum.name}
        description="家族の作品が、展示室で待っています。"
        actions={
          <nav className="hidden items-center gap-1 md:flex">
            <Link to="/timeline" className={buttonClass("ghost")}>
              年表
            </Link>
            <Link to="/rooms" className={buttonClass("ghost")}>
              展示室
            </Link>
            <Link to="/settings" className={buttonClass("ghost")}>
              設定
            </Link>
          </nav>
        }
      />

      <section className="mt-8">
        <Card className="relative overflow-hidden p-8 sm:p-10">
          <div className="relative z-10 max-w-lg">
            <p className="text-xs font-medium tracking-[0.18em] text-clay uppercase">
              Entrance
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl">博物館に入る</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              一人称視点で歩き、作品の前で立ち止まって、その日のことを思い出せます。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {profile.isTouch ? (
                <Link to="/museum" className={buttonClass("primary")}>
                  3Dで見る
                </Link>
              ) : (
                <>
                  <Link to="/museum" className={buttonClass("primary")}>
                    3Dで歩く
                  </Link>
                  <Link to="/museum?mode=gallery" className={buttonClass("secondary")}>
                    見渡す
                  </Link>
                </>
              )}
            </div>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full bg-clay-soft blur-2xl"
          />
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="展示物" value={museum.exhibitCount} unit="点" />
        <Stat label="展示室" value={museum.unlockedRoomCount} unit="室" />
        <Stat label="全展示室" value={museum.roomCount} unit="室" />
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between">
          <h2 className="text-lg">最近の展示物</h2>
          <Link to="/exhibits" className="text-sm text-ink-soft underline-offset-4 hover:underline">
            すべて見る
          </Link>
        </div>

        {museum.recentExhibits.length === 0 ? (
          <Card className="mt-4 p-8 text-center">
            <p className="font-display text-lg">まだ作品がありません</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
              最初の一枚を登録すると、小さな美術館の額縁に飾られます。
            </p>
            <Link to="/exhibits/new" className={`${buttonClass("primary")} mt-5`}>
              作品を登録する
            </Link>
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {museum.recentExhibits.map((exhibit) => (
              <ExhibitTile key={exhibit.id} exhibit={exhibit} />
            ))}
          </div>
        )}
      </section>

      {nextLocked && nextLocked.target !== null ? (
        <section className="mt-10">
          <Card className="p-6">
            <p className="text-xs font-medium tracking-[0.18em] text-clay uppercase">Next</p>
            <h2 className="mt-2 text-lg">{nextLocked.label}まで、あと{Math.max(nextLocked.target - nextLocked.current, 0)}点</h2>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-clay-soft">
              <div
                className="h-full rounded-full bg-clay transition-[width]"
                style={{
                  width: `${Math.min((nextLocked.current / nextLocked.target) * 100, 100)}%`,
                }}
              />
            </div>
          </Card>
        </section>
      ) : null}

      {unlocked.length > 0 && !dismissed ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-5 backdrop-blur-sm">
          <div className="animate-rise w-full max-w-md rounded-3xl border border-line bg-paper-raised p-8 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-[0.22em] text-clay uppercase">Unlocked</p>
            <h2 className="mt-3 font-display text-2xl leading-snug">
              新しい展示室が
              <br />
              ひらきました
            </h2>
            <p className="mt-3 text-sm text-ink-soft">{unlocked.join("、")}</p>
            <div className="mt-7 flex justify-center gap-3">
              <Link to="/museum" className={buttonClass("primary")}>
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