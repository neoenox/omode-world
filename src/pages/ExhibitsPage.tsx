import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { Category, ExhibitSummary } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";

interface ListResponse {
  items: ExhibitSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function ExhibitsPage() {
  const [category, setCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["exhibits", category],
    queryFn: () =>
      api<ListResponse>(`/api/exhibits?limit=100${category ? `&category=${category}` : ""}`),
  });

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ items: Category[] }>("/api/categories"),
  });

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Collection"
        title="記録"
        description="世界に追加した記録をまとめて見られます。"
        actions={
          <div className="flex items-center gap-2">
            <Link to="/exhibits/trash" className={buttonClass("ghost")}>
              ごみ箱
            </Link>
            <Link to="/exhibits/new" className={buttonClass("primary")}>
              記録を追加
            </Link>
          </div>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory(null)}
          className={`rounded-full px-4 py-1.5 text-sm transition ${
            category === null ? "bg-ink text-paper" : "border border-line text-ink-soft"
          }`}
        >
          すべて
        </button>
        {(categories.data?.items ?? []).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setCategory(item.key)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              category === item.key ? "bg-ink text-paper" : "border border-line text-ink-soft"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{list.error.message}</Card>
        ) : list.data.items.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-display text-lg">まだ記録がありません</p>
            <Link to="/exhibits/new" className={`${buttonClass("primary")} mt-5`}>
              最初の記録を追加する
            </Link>
          </Card>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {list.data.items.map((exhibit) => (
              <li key={exhibit.id}>
                <button
                  type="button"
                  onClick={() => setSelected(exhibit.id)}
                  className="w-full text-left"
                >
                  <Card className="overflow-hidden transition hover:border-ink-faint">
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
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected ? (
        <ExhibitDetailSheet id={selected} onClose={() => setSelected(null)} allowDelete />
      ) : null}
    </main>
  );
}