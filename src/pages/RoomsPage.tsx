import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "@/services/api/client";
import type { Room, UnlockStatus } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";

export function RoomsPage() {
  const rooms = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api<{ items: Room[] }>("/api/rooms"),
  });
  const unlocks = useQuery({
    queryKey: ["unlocks"],
    queryFn: () => api<{ items: UnlockStatus[] }>("/api/unlocks"),
  });

  if (rooms.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }

  const items = rooms.data?.items ?? [];
  const byRoomType = new Map((unlocks.data?.items ?? []).map((item) => [item.roomType, item]));

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Rooms"
        title="展示室"
        description="作品が増えると、新しい展示室がひらきます。"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            トップへ
          </Link>
        }
      />

      <ul className="mt-8 space-y-3">
        {items.map((room) => {
          const progress = byRoomType.get(room.roomType);
          const remaining =
            progress && progress.target !== null
              ? Math.max(progress.target - progress.current, 0)
              : null;

          return (
            <li key={room.id}>
              <Card className={`p-5 sm:p-6 ${room.unlocked ? "" : "opacity-70"}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-ink-faint">{room.floorId.toUpperCase()}</p>
                    <h2 className={`mt-1 text-[17px] tracking-tight ${room.unlocked ? "" : "text-ink-soft"}`}>
                      {room.name}
                    </h2>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs ${
                      room.unlocked
                        ? "bg-moss/15 text-moss"
                        : "border border-line text-ink-faint"
                    }`}
                  >
                    {room.unlocked ? "開放中" : "未開放"}
                  </span>
                </div>

                {room.unlocked ? (
                  <div className="mt-4">
                    <Link to="/museum" className={buttonClass("secondary")}>
                      この博物館を歩く
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4">
                    {remaining !== null ? (
                      <>
                        <p className="text-sm text-ink-soft">
                          あと <span className="font-medium text-ink">{remaining}</span> 点で開放
                        </p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-clay-soft">
                          <div
                            className="h-full rounded-full bg-clay/70"
                            style={{
                              width: `${Math.min(
                                ((progress?.current ?? 0) / (progress?.target ?? 1)) * 100,
                                100,
                              )}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-ink-soft">展示物が増えると開放されます。</p>
                    )}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </main>
  );
}