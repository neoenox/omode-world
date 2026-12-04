import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { ExhibitSummary } from "@shared/types/api";
import {
  buttonClass,
  Card,
  EmptyState,
  PageHeader,
  RecordThumb,
  Spinner,
} from "@/components/common/ui";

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
    <main className="mx-auto max-w-4xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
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

      <div className="mt-10">
        {trash.isPending ? (
          <Spinner />
        ) : trash.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{trash.error.message}</Card>
        ) : trash.data.items.length === 0 ? (
          <EmptyState
            title="ごみ箱は空です"
            description="削除した記録はここに30日間残ります。"
            action={
              <Link to="/exhibits" className={buttonClass("secondary")}>
                記録一覧へ
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {trash.data.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-4 sm:gap-5">
                <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-line sm:size-20">
                  <RecordThumb thumbUrl={item.thumbUrl} categoryKey={item.categoryKey} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                  <p className="tnum mt-1 text-[11px] text-ink-faint">
                    {item.eventDate.replaceAll("-", ".")}
                    <span className="mx-1.5 text-line-strong">|</span>
                    <span className={item.daysLeft <= 7 ? "text-ember" : undefined}>
                      あと{item.daysLeft}日
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setRestoringId(item.id);
                    restore.mutate(item.id);
                  }}
                  disabled={restore.isPending && restoringId === item.id}
                  className={buttonClass("secondary", "sm")}
                >
                  {restore.isPending && restoringId === item.id ? "戻しています…" : "元に戻す"}
                </button>
              </li>
            ))}
          </ul>
        )}

        {restore.isError ? (
          <p className="mt-4 text-sm text-ember">{(restore.error as Error).message}</p>
        ) : null}
      </div>
    </main>
  );
}