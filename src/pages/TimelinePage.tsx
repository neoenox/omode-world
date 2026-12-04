import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { Category, Child, ExhibitSummary } from "@shared/types/api";
import {
  buttonClass,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  RecordThumb,
  SectionLabel,
  Spinner,
} from "@/components/common/ui";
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
    <main className="mx-auto max-w-5xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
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
        <div className="mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line pb-6">
          <div>
            <SectionLabel>Total</SectionLabel>
            <p className="tnum mt-1 flex items-baseline gap-1.5">
              <span className="font-display text-[clamp(2.2rem,1.8rem+1.4vw,3rem)] leading-none">
                {stats.data.total}
              </span>
              <span className="text-xs text-ink-faint">点の記録</span>
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {(stats.data.byCategory ?? []).map((entry) => (
              <li key={entry.categoryKey} className="flex items-baseline gap-1.5 text-xs">
                <span className="text-ink-faint">{categoryName(entry.categoryKey)}</span>
                <span className="tnum text-ink">{entry.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {(children.data?.items.length ?? 0) > 1 ? (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="label-mono mr-1 text-ink-faint">こども</span>
          <Chip active={childId === null} onClick={() => setChildId(null)}>
            みんな
          </Chip>
          {(children.data?.items ?? []).map((child) => (
            <Chip key={child.id} active={childId === child.id} onClick={() => setChildId(child.id)}>
              {child.displayName}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="label-mono mr-1 text-ink-faint">種類</span>
        <Chip active={category === null} onClick={() => setCategory(null)}>
          すべて
        </Chip>
        {(categories.data?.items ?? []).map((item) => (
          <Chip key={item.key} active={category === item.key} onClick={() => setCategory(item.key)}>
            {item.name}
          </Chip>
        ))}
      </div>

      <div className="mt-8">
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{list.error.message}</Card>
        ) : years.length === 0 ? (
          <EmptyState
            title="まだ記録がありません"
            description="記録が増えると、ここに年月の並びが生まれます。"
            action={
              <Link to="/exhibits/new" className={buttonClass("primary")}>
                最初の記録を追加する
              </Link>
            }
          />
        ) : (
          <div className="space-y-10">
            {years.map(([year, items]) => (
              <section key={year}>
                <div className="flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="tnum font-display text-3xl tracking-tight">{year}</h2>
                  <p className="tnum text-xs text-ink-faint">{items.length} 点</p>
                </div>

                <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(item.id)}
                        className="lift lamp-rule group block w-full overflow-hidden rounded-xl border border-line bg-paper-raised text-left"
                      >
                        <div className="aspect-[4/3] overflow-hidden">
                          <RecordThumb
                            thumbUrl={item.thumbUrl}
                            categoryKey={item.categoryKey}
                            categoryName={item.categoryName}
                            className="transition duration-500 group-hover:scale-[1.04]"
                          />
                        </div>
                        <div className="px-3.5 py-3">
                          <p className="truncate text-[13px] font-medium text-ink">{item.title}</p>
                          <p className="tnum mt-1 text-[11px] text-ink-faint">
                            {item.eventDate.slice(5).replace("-", "/")}
                            {item.ageLabel ? ` ・ ${item.ageLabel}` : ""}
                          </p>
                        </div>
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