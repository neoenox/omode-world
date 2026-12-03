import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import { loadLocalVideo, deleteLocalVideo } from "@/services/localVideos";
import type { ExhibitDetail } from "@shared/types/api";
import { buttonClass, Spinner } from "@/components/common/ui";

function LocalVideo({ memoryId }: { memoryId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    loadLocalVideo(memoryId)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setMissing(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => setMissing(true));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [memoryId]);

  if (missing) {
    return (
      <p className="mt-4 rounded-lg bg-clay-soft px-4 py-3 text-xs leading-relaxed text-ink-soft">
        この動画は登録した端末にのみ保存されています。この端末では見つかりませんでした。
      </p>
    );
  }

  if (!url) {
    return <p className="mt-4 text-xs text-ink-faint">端末の動画を読み込んでいます…</p>;
  }

  return <video src={url} controls playsInline className="mt-4 w-full rounded-xl bg-black" />;
}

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
      await deleteLocalVideo(id).catch(() => undefined);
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
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <div className="relative z-10 max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-paper-raised p-6 shadow-2xl sm:rounded-3xl sm:p-8">
        {query.isPending ? (
          <Spinner label="記録を読み込んでいます" />
        ) : query.isError ? (
          <p className="text-sm text-ink-soft">記録を読み込めませんでした。</p>
        ) : (
          <article>
            {query.data.thumbUrl ? (
              <img
                src={query.data.thumbUrl}
                alt=""
                className="mb-5 w-full rounded-xl border border-line object-cover"
              />
            ) : null}

            <p className="text-xs font-medium tracking-[0.18em] text-clay uppercase">
              {query.data.categoryName}
            </p>
            <h2 className="mt-2 text-2xl leading-snug">{query.data.title}</h2>
            <p className="mt-2 text-sm text-ink-faint">
              {query.data.eventDate}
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

            {query.data.videoUrl ? (
              <video
                src={query.data.videoUrl}
                controls
                playsInline
                preload="metadata"
                className="mt-4 w-full rounded-xl bg-black"
              />
            ) : query.data.videoMode === "local" ? (
              <LocalVideo memoryId={id} />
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