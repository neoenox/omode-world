import { Suspense, lazy, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api } from "@/services/api/client";
import type { WorldSummary } from "@shared/types/world";
import { useExplorationStore } from "@/stores/explorationStore";
import { useDeviceProfile } from "@/hooks/useDeviceProfile";
import { buttonClass, Spinner } from "@/components/common/ui";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";
import type { WorldMode } from "@/three/world/WorldCanvas";
import { useWorldAmbient } from "@/three/controls/ambient";
import { useWorldPrefs } from "@/stores/worldPrefs";
import { TIME_PRESETS, WEATHER_PRESETS, type TimeOfDay, type Weather } from "@/three/world/timeOfDay";
import { useRevealStore } from "@/stores/revealStore";
import { OBJECT_LABELS, type ObjectType } from "@shared/domain/world";

const WorldCanvas = lazy(() =>
  import("@/three/world/WorldCanvas").then((module) => ({ default: module.WorldCanvas })),
);

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h2.5L10 5v10L6.5 12H4z" />
      {muted ? (
        <path d="M13 8l4 4M17 8l-4 4" />
      ) : (
        <>
          <path d="M12.6 7.4a3.4 3.4 0 0 1 0 5.2" />
          <path d="M14.8 5.4a6.2 6.2 0 0 1 0 9.2" />
        </>
      )}
    </svg>
  );
}

export function WorldPage() {
  const profile = useDeviceProfile();
  const [searchParams] = useSearchParams();
  const worldQuery = useQuery({
    queryKey: ["world"],
    queryFn: () => api<WorldSummary>("/api/world"),
  });

  const focusedId = useExplorationStore((state) => state.focusedId);
  const detailId = useExplorationStore((state) => state.detailId);
  const locked = useExplorationStore((state) => state.locked);
  const openDetail = useExplorationStore((state) => state.openDetail);
  const closeDetail = useExplorationStore((state) => state.closeDetail);
  const setFocused = useExplorationStore((state) => state.setFocused);

  const [modeOverride, setModeOverride] = useState<WorldMode | null>(null);
  const [areaKey, setAreaKey] = useState<string>(searchParams.get("area") ?? "home");
  const [lockFailed, setLockFailed] = useState(false);
  const sound = useWorldPrefs((state) => state.sound);
  const setSound = useWorldPrefs((state) => state.setSound);
  const time = useWorldPrefs((state) => state.time);
  const setTime = useWorldPrefs((state) => state.setTime);
  const weather = useWorldPrefs((state) => state.weather);
  const setWeather = useWorldPrefs((state) => state.setWeather);
  const footsteps = useWorldPrefs((state) => state.footsteps);
  const ambient = useWorldPrefs((state) => state.ambient);
  const rainIntensity = useWorldPrefs((state) => state.rainIntensity);
  const autoTime = useWorldPrefs((state) => state.autoTime);
  const autoWeather = useWorldPrefs((state) => state.autoWeather);

  // 記録登録直後の出現演出: ?spawn=<objectId> で物体を指定する
  const spawnId = searchParams.get("spawn");
  const revealActive = useRevealStore((state) => state.spawnId !== null);

  useEffect(() => {
    if (!spawnId) return;
    useRevealStore.getState().begin(spawnId);
  }, [spawnId]);

  // 対象が見つからない、または今のエリアに無いときは演出を行わない
  useEffect(() => {
    if (!spawnId || !worldQuery.data) return;
    const object = worldQuery.data.objects.find((entry) => entry.id === spawnId);
    const homeAreas = areaKey === "home" || areaKey === "garden";
    const visible = object
      ? homeAreas
        ? object.areaKey === "home" || object.areaKey === "garden"
        : object.areaKey === areaKey
      : false;
    if (!visible) useRevealStore.getState().clear();
  }, [spawnId, worldQuery.data, areaKey]);

  // エリア移動やページ遷移で演出を中断したら状態を片付ける
  useEffect(() => {
    return () => {
      const store = useRevealStore.getState();
      if (store.spawnId === spawnId) store.clear();
    };
  }, [spawnId, areaKey]);

  useWorldAmbient({ enabled: sound && ambient, areaKey, time, weather, rainIntensity });
  const mode: WorldMode = profile.isTouch
    ? "orbit"
    : modeOverride ?? (searchParams.get("mode") === "gallery" ? "orbit" : "walk");

  useEffect(() => {
    setFocused(null);
    return () => setFocused(null);
  }, [setFocused, areaKey]);

  const focusedMemory = worldQuery.data?.objects.find(
    (object) => object.memory && object.memory.id === focusedId,
  )?.memory;
  const isInterior = areaKey === "home_interior";

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0d1017]">
      <div className="absolute inset-0">
        {worldQuery.isPending ? (
          <div className="grid h-full place-items-center">
            <Spinner label="世界をひらいています" />
          </div>
        ) : worldQuery.isError ? (
          <div className="grid h-full place-items-center px-6 text-center">
            <div>
              <p className="font-display text-xl">世界を読み込めませんでした</p>
              <p className="mt-2 text-sm text-ink-soft">{worldQuery.error.message}</p>
              <Link to="/" className={`${buttonClass("secondary")} mt-6`}>
                ホームへ戻る
              </Link>
            </div>
          </div>
        ) : (
          <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label="3Dを準備しています" /></div>}>
            <WorldCanvas
              key={`${mode}-${areaKey}`}
              world={worldQuery.data}
              areaKey={areaKey}
              mode={mode}
              tier={profile.tier}
              fallback={lockFailed}
              onLockFailed={() => setLockFailed(true)}
              sound={sound && footsteps}
              time={time}
              weather={weather}
              focusedId={focusedId}
              onSelect={mode === "orbit" ? openDetail : undefined}
              shadows={profile.shadows}
              maxDpr={profile.maxDpr}
              revealObjectId={spawnId}
            />
          </Suspense>
        )}
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:p-6">
        <div className="pointer-events-auto flex items-center gap-2">
          <span className="rounded-full bg-black/35 px-4 py-2 label-mono text-white/80 ring-1 ring-white/10 backdrop-blur">
            {mode === "walk" ? "探索モード" : "鑑賞モード"}
          </span>

          {!profile.isTouch ? (
            <div className="flex overflow-hidden rounded-full bg-black/30 p-0.5 backdrop-blur">
              {(["walk", "orbit"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setModeOverride(value)}
                  className={`rounded-full px-3 py-1.5 text-xs transition ${
                    mode === value ? "bg-lamp font-medium text-[#1a1206]" : "text-white/75 hover:text-white"
                  }`}
                >
                  {value === "walk" ? "歩く" : "見渡す"}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden overflow-hidden rounded-full bg-black/35 p-0.5 ring-1 ring-white/10 backdrop-blur sm:flex">
            {(Object.keys(TIME_PRESETS) as TimeOfDay[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTime(key)}
                disabled={autoTime}
                aria-pressed={time === key}
                className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                  time === key ? "bg-lamp font-medium text-[#1a1206]" : "text-white/70 hover:text-white"
                }`}
              >
                {TIME_PRESETS[key].label}
              </button>
            ))}
            <span className="mx-1 my-1 w-px bg-white/15" />
            {(Object.keys(WEATHER_PRESETS) as Weather[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setWeather(key)}
                disabled={autoWeather}
                aria-pressed={weather === key}
                className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                  weather === key ? "bg-lamp font-medium text-[#1a1206]" : "text-white/70 hover:text-white"
                }`}
              >
                {WEATHER_PRESETS[key].label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={autoTime}
            onClick={() => {
              const keys = Object.keys(TIME_PRESETS) as TimeOfDay[];
              setTime(keys[(keys.indexOf(time) + 1) % keys.length]);
            }}
            aria-label={`時間帯: ${TIME_PRESETS[time].label}（押すと切り替え）`}
            className="grid size-9 place-items-center rounded-full bg-black/35 text-[11px] font-medium text-white/85 ring-1 ring-white/10 backdrop-blur sm:hidden"
          >
            {TIME_PRESETS[time].label}
          </button>
          <button
            type="button"
            disabled={autoWeather}
            onClick={() => {
              const keys = Object.keys(WEATHER_PRESETS) as Weather[];
              setWeather(keys[(keys.indexOf(weather) + 1) % keys.length]);
            }}
            aria-label={`天気: ${WEATHER_PRESETS[weather].label}（押すと切り替え）`}
            className="grid size-9 place-items-center rounded-full bg-black/35 text-[11px] font-medium text-white/85 ring-1 ring-white/10 backdrop-blur sm:hidden"
          >
            {WEATHER_PRESETS[weather].label}
          </button>
          <button
            type="button"
            onClick={() => setSound(!sound)}
            aria-label={sound ? "足音を消す" : "足音を出す"}
            aria-pressed={sound}
            title={sound ? "足音を消す" : "足音を出す"}
            className="grid size-9 place-items-center rounded-full bg-black/35 text-white/85 ring-1 ring-white/10 backdrop-blur transition hover:bg-black/50 hover:text-white"
          >
            <SpeakerIcon muted={!sound} />
          </button>
          <Link
            to="/"
            className="rounded-full bg-black/35 px-4 py-2 text-xs text-white/90 ring-1 ring-white/10 backdrop-blur transition hover:bg-black/50"
          >
            戻る
          </Link>
        </div>
      </header>

      {worldQuery.data ? (
        <div className="pointer-events-none absolute inset-x-0 top-[4.5rem] px-4 sm:top-24">
          <div className="pointer-events-auto mx-auto flex max-w-3xl gap-2 overflow-x-auto pb-1">
            {worldQuery.data.areas
              .flatMap((area) =>
                area.key === "home"
                  ? [
                      area,
                      {
                        key: "home_interior",
                        name: "家の中",
                        description: "室内で作品を鑑賞する",
                        unlocked: area.unlocked,
                        unlockedAt: area.unlockedAt,
                      },
                    ]
                  : [area],
              )
              .map((area) => {
              const active = area.key === areaKey || (areaKey === "garden" && area.key === "home");
              return (
                <button
                  key={area.key}
                  type="button"
                  disabled={!area.unlocked}
                  onClick={() => setAreaKey(area.key)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs backdrop-blur transition ${
                    active
                      ? "bg-lamp font-medium text-[#1a1206]"
                      : area.unlocked
                        ? "bg-black/35 text-white/85 ring-1 ring-white/10 hover:bg-black/50"
                        : "bg-black/25 text-white/40 ring-1 ring-white/5"
                  }`}
                >
                  {area.name}
                  {area.unlocked ? "" : " 🔒"}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {revealActive ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center px-5">
          <div className="rounded-full border border-lamp/25 bg-black/50 px-6 py-2.5 text-center text-sm text-lamp backdrop-blur">
            {(() => {
              const spawnObject = worldQuery.data?.objects.find((object) => object.id === spawnId);
              const label = spawnObject
                ? (OBJECT_LABELS[spawnObject.objectType as ObjectType] ?? "もの")
                : "もの";
              return `${label}が生えました`;
            })()}
            <span className="ml-3 text-[11px] text-white/50">クリックでスキップ</span>
          </div>
        </div>
      ) : null}

      {mode === "walk" && lockFailed && !detailId && !revealActive ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">
          <div className="rounded-full bg-black/45 px-5 py-2 text-xs text-white/85 backdrop-blur">
            ドラッグで視点 / WASD 移動 / Shift 走る / 中央の展示物をクリックで見る
          </div>
        </div>
      ) : null}

      {isInterior ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
          <button
            type="button"
            onClick={() => setAreaKey("home")}
            className="pointer-events-auto rounded-full bg-black/40 px-5 py-2.5 text-xs text-white backdrop-blur transition hover:bg-black/55"
          >
            外へ出る
          </button>
        </div>
      ) : null}

      {mode === "walk" && !locked && !detailId && !lockFailed && !revealActive ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-5">
          <div className="pointer-events-none select-none rounded-full border border-white/15 bg-black/45 px-5 py-2.5 text-center text-white backdrop-blur">
            <p className="text-[13px] font-medium">クリックして世界を歩く</p>
            <p className="mt-0.5 text-[10.5px] text-white/60">
              WASD 移動 / Shift 走る / マウス 視点 / E で見る / ESC 解除
            </p>
          </div>
        </div>
      ) : null}

      {mode === "walk" && locked ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="size-1.5 rounded-full bg-white/80" />
        </div>
      ) : null}

      {mode === "walk" && locked && focusedMemory ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">
          <div className="rounded-full border border-white/20 bg-black/45 px-5 py-2 text-sm text-white backdrop-blur">
            <span className="mr-2 rounded border border-white/30 px-1.5 py-0.5 text-[10px] tracking-widest">E / クリック</span>
            {focusedMemory.title}
          </div>
        </div>
      ) : null}

      {detailId ? <ExhibitDetailSheet id={detailId} onClose={closeDetail} /> : null}
    </div>
  );
}