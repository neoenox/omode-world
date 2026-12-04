import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { ExhibitDetail } from "@shared/types/api";
import { buttonClass, CategoryMotif, Spinner } from "@/components/common/ui";

interface ExhibitDetailSheetProps {
  id: string;
  onClose: () => void;
  onDeleted?: () => void;
  allowDelete?: boolean;
}

export function ExhibitDetailSheet({ id, onClose, onDeleted, allowDelete = false }: ExhibitDetailSheetProps) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const query = useQuery({
    queryKey: ["exhibit", id],
    queryFn: () => api<ExhibitDetail>(`/api/exhibits/${id}`),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!query.data) throw new Error("読み込みが終わっていません");
      await api(`/api/exhibits/${id}`, {
        method: "DELETE",
        headers: { "if-match": `"v${query.data.version}"` },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onDeleted?.();
      onClose();
    },
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md"
      />
      <div className="animate-rise relative z-10 max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line-strong bg-[#12151d] p-6 shadow-[0_-20px_80px_-20px_rgba(0,0,0,0.9)] sm:rounded-2xl sm:p-8">
        {query.isPending ? (
          <Spinner label="記録を読み込んでいます" />
        ) : query.isError ? (
          <p className="text-sm text-ink-soft">記録を読み込めませんでした。</p>
        ) : (
          <article>
            {query.data.thumbUrl ? (
              <div className="mb-6 overflow-hidden rounded-xl border border-line">
                <img src={query.data.thumbUrl} alt="" className="w-full object-cover" />
              </div>
            ) : (
              <div className="mb-6 overflow-hidden rounded-xl border border-line">
                <div className="aspect-[4/3]">
                  <CategoryMotif
                    categoryKey={query.data.categoryKey}
                    className="size-full bg-white/[0.03] p-6 text-ink-faint"
                  />
                </div>
              </div>
            )}

            <p className="label-mono text-lamp/85">{query.data.categoryName}</p>
            <h2 className="mt-2 text-2xl leading-snug">{query.data.title}</h2>
            <p className="tnum mt-2 text-[13px] text-ink-faint">
              {query.data.eventDate.replaceAll("-", ".")}
              {query.data.ageLabel ? ` ・ ${query.data.ageLabel}` : ""}
            </p>

            {query.data.description ? (
              <p className="mt-5 text-sm leading-relaxed text-ink-soft">{query.data.description}</p>
            ) : null}

            {query.data.sourceUrl ? (
              <a
                href={query.data.sourceUrl}
                download
                className="mt-4 inline-flex items-center gap-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
              >
                元の写真をダウンロード
              </a>
            ) : null}

            {query.data.audioUrl ? (
              <audio controls src={query.data.audioUrl} className="mt-5 w-full">
                お使いのブラウザは音声再生に対応していません。
              </audio>
            ) : null}

            {query.data.childComment ? (
              <blockquote className="mt-5 border-l-2 border-clay pl-4 text-sm leading-relaxed">
                {query.data.childComment}
                <footer className="mt-1 text-xs text-ink-faint">子どものことば</footer>
              </blockquote>
            ) : null}

            {query.data.parentComment ? (
              <p className="mt-4 rounded-xl bg-clay-soft px-4 py-3 text-sm leading-relaxed">
                {query.data.parentComment}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={onClose} className={buttonClass("secondary")}>
                閉じる
              </button>

              {allowDelete ? (
                <Link to={`/exhibits/${id}/edit`} className={buttonClass("secondary")}>
                  編集する
                </Link>
              ) : null}

              {allowDelete ? (
                confirming ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => remove.mutate()}
                      disabled={remove.isPending}
                      className={`${buttonClass("primary")} bg-clay hover:bg-clay/80`}
                    >
                      {remove.isPending ? "削除中…" : "本当に削除する"}
                    </button>
                    <button type="button" onClick={() => setConfirming(false)} className={buttonClass("ghost")}>
                      やめる
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirming(true)} className={buttonClass("ghost")}>
                    削除する
                  </button>
                )
              ) : null}
            </div>

            {remove.isError ? (
              <p className="mt-3 text-sm text-clay">{(remove.error as Error).message}</p>
            ) : null}
            {allowDelete ? (
              <p className="mt-3 text-xs text-ink-faint">削除しても30日以内なら復元できます。</p>
            ) : null}
          </article>
        )}
      </div>
    </div>
  );
}