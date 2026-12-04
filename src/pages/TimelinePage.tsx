import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { Category, Child, ExhibitSummary } from "@shared/types/api";
import { buttonClass, Card, PageHeader, Spinner } from "@/components/common/ui";
import { ExhibitDetailSheet } from "@/features/exhibits/ExhibitDetailSheet";

interface ListResponse {
  items: ExhibitSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface StatsResponse {
  total: number;
  byCategory: Array<{ categoryKey: string; count: number }>;
}

function groupByYear(items: ExhibitSummary[]): Array<[string, ExhibitSummary[]]> {
  const map = new Map<string, ExhibitSummary[]>();
  for (const item of items) {
    const year = item.eventDate.slice(0, 4);
    const bucket = map.get(year);
    if (bucket) bucket.push(item);
    else map.set(year, [item]);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export function TimelinePage() {
  const [category, setCategory] = useState<string | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["timeline", category, childId],
    queryFn: () =>
      api<ListResponse>(
        `/api/exhibits?limit=200${category ? `&category=${category}` : ""}${childId ? `&child=${childId}` : ""}`,
      ),
  });

  const children = useQuery({
    queryKey: ["children"],
    queryFn: () => api<{ items: Child[] }>("/api/children"),
  });

  const stats = useQuery({
    queryKey: ["exhibit-stats"],
    queryFn: () => api<StatsResponse>("/api/exhibits/stats"),
  });

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ items: Category[] }>("/api/categories"),
  });

  const years = useMemo(() => groupByYear(list.data?.items ?? []), [list.data]);
  const categoryName = (key: string) =>
    categories.data?.items.find((item) => item.key === key)?.name ?? key;

  return (
    <main className="mx-auto max-w-4xl px-5 py-8 sm:py-12">
      <PageHeader
        eyebrow="Timeline"
        title="成長年表"
        description="いつ、どんな記録を残したか。年月をさかのぼって振り返れます。"
        actions={
          <Link to="/" className={buttonClass("ghost")}>
            トップへ
          </Link>
        }
      />

      {stats.data ? (
        <Card className="mt-8 p-5">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <p className="font-display text-2xl">
              {stats.data.total}
              <span className="ml-1 text-sm text-ink-soft">点</span>
            </p>
            {(stats.data.byCategory ?? []).map((entry) => (
              <p key={entry.categoryKey} className="text-xs text-ink-soft">
                {categoryName(entry.categoryKey)}
                <span className="ml-1 font-medium text-ink">{entry.count}</span>
              </p>
            ))}
          </div>
        </Card>
      ) : null}

      {(children.data?.items.length ?? 0) > 1 ? (
        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          <button
            type="button"
            onClick={() => setChildId(null)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              childId === null ? "bg-moss text-paper" : "border border-line text-ink-soft"
            }`}
          >
            みんな
          </button>
          {(children.data?.items ?? []).map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() => setChildId(child.id)}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                childId === child.id ? "bg-moss text-paper" : "border border-line text-ink-soft"
              }`}
            >
              {child.displayName}
            </button>
          ))}
        </div>
      ) : null}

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

      <div className="mt-8">
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{list.error.message}</Card>
        ) : years.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-display text-lg">まだ記録がありません</p>
            <Link to="/exhibits/new" className={`${buttonClass("primary")} mt-5`}>
              最初の記録を追加する
            </Link>
          </Card>
        ) : (
          <div className="space-y-10">
            {years.map(([year, items]) => (
              <section key={year}>
                <div className="flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="font-display text-3xl tracking-tight">{year}</h2>
                  <p className="text-xs text-ink-faint">{items.length} 点</p>
                </div>

                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(item.id)}
                        className="w-full text-left"
                      >
                        <Card className="h-full overflow-hidden transition hover:border-ink-faint">
                          <div className="aspect-[4/3] bg-clay-soft">
                            {item.thumbUrl ? (
                              <img
                                src={item.thumbUrl}
                                alt=""
                                loading="lazy"
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="grid size-full place-items-center text-xs text-ink-faint">
                                {item.categoryName}
                              </div>
                            )}
                          </div>
                          <div className="px-3 py-2.5">
                            <p className="truncate text-sm font-medium">{item.title}</p>
                            <p className="mt-0.5 text-xs text-ink-faint">
                              {item.eventDate.slice(5).replace("-", "/")}
                              {item.ageLabel ? ` ・ ${item.ageLabel}` : ""}
                            </p>
                          </div>
                        </Card>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {selected ? <ExhibitDetailSheet id={selected} onClose={() => setSelected(null)} /> : null}
    </main>
  );
}