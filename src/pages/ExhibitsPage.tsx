import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { Category, ExhibitSummary } from "@shared/types/api";
import {
  buttonClass,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  RecordThumb,
  Spinner,
} from "@/components/common/ui";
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

  const total = list.data?.items.length ?? 0;

  return (
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
      <PageHeader
        eyebrow="Collection"
        title="記録"
        description="世界に追加した記録をまとめて見られます。"
        actions={
          <Link
            to="/exhibits/trash"
            className="group inline-flex items-center gap-1.5 text-[13px] text-ink-faint transition hover:text-lamp"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <path d="M3 5h10M6.5 5V3.5h3V5M4.5 5l.6 8h5.8l.6-8" />
            </svg>
            ごみ箱
          </Link>
        }
      />

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <Chip active={category === null} onClick={() => setCategory(null)}>
          すべて
        </Chip>
        {(categories.data?.items ?? []).map((item) => (
          <Chip key={item.key} active={category === item.key} onClick={() => setCategory(item.key)}>
            {item.name}
          </Chip>
        ))}
        {total > 0 ? (
          <span className="tnum ml-auto text-xs text-ink-faint">{total} 件</span>
        ) : null}
      </div>

      <div className="mt-7">
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{list.error.message}</Card>
        ) : list.data.items.length === 0 ? (
          <EmptyState
            title={category ? "この種類の記録はまだありません" : "まだ記録がありません"}
            description="写真や絵を一枚登録すると、世界にものが生まれます。"
            action={
              <Link to="/exhibits/new" className={buttonClass("primary")}>
                最初の記録を追加する
              </Link>
            }
          />
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {list.data.items.map((exhibit, index) => (
              <li key={exhibit.id} className="animate-rise" style={{ animationDelay: `${Math.min(index, 11) * 40}ms` }}>
                <button
                  type="button"
                  onClick={() => setSelected(exhibit.id)}
                  className="lift lamp-rule group block w-full overflow-hidden rounded-xl border border-line bg-white/[0.04] text-left"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <RecordThumb
                      thumbUrl={exhibit.thumbUrl}
                      categoryKey={exhibit.categoryKey}
                      categoryName={exhibit.categoryName}
                      className="transition duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="px-3.5 py-3">
                    <p className="truncate text-[13px] font-medium text-ink">{exhibit.title}</p>
                    <p className="tnum mt-1 text-[11px] text-ink-faint">
                      {exhibit.eventDate.replaceAll("-", ".")}
                      {exhibit.ageLabel ? ` ・ ${exhibit.ageLabel}` : ""}
                    </p>
                  </div>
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