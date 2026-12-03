import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "@/services/api/client";
import type { Room } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";

export function MuseumPage() {
  const roomsQuery = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api<{ items: Room[] }>("/api/rooms"),
  });

  if (roomsQuery.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }

  const rooms = roomsQuery.data?.items ?? [];

  return (
    <main className="mx-auto max-w-4xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Explore"
        title="展示室"
        description="開放済みの展示室から自由に移動できます。"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            トップへ
          </Link>
        }
      />

      <Card className="mt-8 border-dashed p-6">
        <p className="text-sm text-ink-soft">
          3Dの一人称探索は Phase 2 で実装します。現在は展示室の一覧と開放状態を確認できます。
        </p>
      </Card>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {rooms.map((room) => (
          <li key={room.id}>
            <Card className={`h-full p-6 ${room.unlocked ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-ink-faint">{room.floorId.toUpperCase()}</p>
                  <h2 className="mt-1 text-lg">{room.name}</h2>
                </div>
                <span className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft">
                  {room.unlocked ? "開放中" : "未開放"}
                </span>
              </div>
              <p className="mt-4 text-sm text-ink-soft">
                {room.unlocked
                  ? "作品がこの展示室に自動で配置されます。"
                  : "展示物が増えると開放されます。"}
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}