import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { ExhibitSummary } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";

type DeletedExhibit = ExhibitSummary & { deletedAt: string; daysLeft: number };

interface TrashResponse {
  items: DeletedExhibit[];
}

export function TrashPage() {
  const queryClient = useQueryClient();
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const trash = useQuery({
    queryKey: ["trash"],
    queryFn: () => api<TrashResponse>("/api/exhibits/deleted"),
  });

  const restore = useMutation({
    mutationFn: (id: string) => api(`/api/exhibits/${id}/restore`, { method: "POST" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setRestoringId(null);
    },
  });

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Recently deleted"
        title="ごみ箱"
        description="削除した記録は30日以内なら元に戻せます。期限を過ぎると写真ごと消えます。"
        actions={
          <Link to="/exhibits" className={buttonClass("ghost")}>
            記録一覧へ
          </Link>
        }
      />

      <div className="mt-8">
        {trash.isPending ? (
          <Spinner />
        ) : trash.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{trash.error.message}</Card>
        ) : trash.data.items.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-display text-lg">ごみ箱は空です</p>
            <p className="mt-2 text-sm text-ink-soft">削除した記録はここに30日間残ります。</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {trash.data.items.map((item) => (
              <li key={item.id}>
                <Card className="flex items-center gap-4 p-4">
                  <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-clay-soft">
                    {item.thumbUrl ? (
                      <img src={item.thumbUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-[10px] text-ink-faint">
                        {item.categoryName}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="mt-1 text-xs text-ink-faint">
                      {item.eventDate} ・ あと{item.daysLeft}日
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRestoringId(item.id);
                      restore.mutate(item.id);
                    }}
                    disabled={restore.isPending && restoringId === item.id}
                    className={buttonClass("secondary")}
                  >
                    {restore.isPending && restoringId === item.id ? "戻しています…" : "元に戻す"}
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {restore.isError ? (
          <p className="mt-4 text-sm text-clay">{(restore.error as Error).message}</p>
        ) : null}
      </div>
    </main>
  );
}