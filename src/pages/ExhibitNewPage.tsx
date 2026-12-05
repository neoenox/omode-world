import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, postJson } from "@/services/api/client";
import { uploadImage } from "@/services/media";
import { ulid } from "@shared/domain/ids";
import { toDateString } from "@shared/domain/age";
import type { Category, Child, ExhibitSummary } from "@shared/types/api";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";
import { ExhibitFields, type ExhibitDraft } from "@/features/exhibits/ExhibitFields";
import { AudioRecorder, type AudioClip } from "@/features/exhibits/AudioRecorder";

const MAX_PHOTOS = 3;

interface CreateResponse {
  exhibit: ExhibitSummary;
  newlyUnlocked: string[];
  worldChanges: Array<{ objectId: string; objectType: string; areaKey: string }>;
}

export function ExhibitNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ items: Category[] }>("/api/categories"),
  });
  const children = useQuery({
    queryKey: ["children"],
    queryFn: () => api<{ items: Child[] }>("/api/children"),
  });
  const museum = useQuery({
    queryKey: ["museum"],
    queryFn: () => api<{ storeOriginals: boolean }>("/api/museum"),
  });

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [showMore, setShowMore] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState<boolean | null>(null);
  const [audio, setAudio] = useState<AudioClip | null>(null);
  const [draft, setDraft] = useState<ExhibitDraft>(() => ({
    title: "",
    categoryKey: "drawing",
    eventDate: toDateString(new Date(), "Asia/Tokyo"),
    childId: "",
    description: "",
    childComment: "",
    parentComment: "",
  }));
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 設定の既定値を一度だけ反映する（ユーザーが変更したら尊重する）
  useEffect(() => {
    if (keepOriginal === null && museum.data) {
      setKeepOriginal(museum.data.storeOriginals);
    }
  }, [museum.data, keepOriginal]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, MAX_PHOTOS);
    setFiles(next);
    if (fileInput.current) fileInput.current.value = "";
  }

  function removeFile(index: number) {
    setFiles(files.filter((_, position) => position !== index));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const mediaIds: string[] = [];
      const saveOriginal = keepOriginal ?? museum.data?.storeOriginals ?? false;
      for (let index = 0; index < files.length; index += 1) {
        setStatus(`写真を準備しています（${index + 1}/${files.length}）`);
        const uploaded = await uploadImage(files[index], { keepOriginal: saveOriginal });
        mediaIds.push(uploaded.mediaId);
      }

      setStatus("保存しています");
      const created = await postJson<CreateResponse>("/api/exhibits", {
        id: ulid(),
        title: draft.title.trim(),
        categoryKey: draft.categoryKey,
        eventDate: draft.eventDate,
        childId: draft.childId || undefined,
        description: draft.description.trim() || undefined,
        childComment: draft.childComment.trim() || undefined,
        parentComment: draft.parentComment.trim() || undefined,
        mediaIds,
        audioMediaId: audio?.mediaId ?? undefined,
      });

      await queryClient.invalidateQueries();
      navigate("/", {
        replace: true,
        state: { unlocked: created.newlyUnlocked, worldChanges: created.worldChanges },
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存に失敗しました");
      setSubmitting(false);
      setStatus(null);
    }
  }

  const canSubmit = draft.title.trim().length > 0 && draft.eventDate.length === 10 && !submitting;

  return (
    <main className="mx-auto max-w-xl px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8 sm:py-12">
      <PageHeader
        eyebrow="New memory"
        title="記録を追加する"
        description="写真は端末内で変換され、位置情報などのメタデータは保存されません。"
      />

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="label-mono text-ink-faint">写真</h2>
            <span className="text-xs text-ink-faint">
              {files.length}/{MAX_PHOTOS}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3">
            {previews.map((url, index) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                <img src={url} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  aria-label="写真を削除"
                  className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/55 text-xs text-white backdrop-blur"
                >
                  ×
                </button>
              </div>
            ))}

            {files.length < MAX_PHOTOS ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="group grid aspect-square place-items-center gap-1 rounded-xl border border-dashed border-line-strong bg-white/[0.03] text-ink-faint transition hover:border-lamp/50 hover:bg-lamp/[0.06] hover:text-lamp"
              >
                <span className="text-xl leading-none">＋</span>
                <span className="text-[10px]">写真を選ぶ</span>
              </button>
            ) : null}
          </div>

          <label className="mt-4 flex items-start gap-3 rounded-xl border border-line-strong bg-white/[0.06] px-4 py-3">
            <input
              type="checkbox"
              checked={keepOriginal ?? museum.data?.storeOriginals ?? false}
              onChange={(event) => setKeepOriginal(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white/[0.06] transition checked:border-lamp checked:bg-lamp checked:shadow-[0_0_10px_rgba(226,168,105,0.4)]"
            />
            <span className="text-xs leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">元の写真も保存する</span>
              <br />
              オフの場合は軽くした写真だけを保存します。オンにすると容量を多く使います。
            </span>
          </label>

          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            capture="environment"
            className="hidden"
            onChange={(event) => addFiles(event.target.files)}
          />
        </Card>

        <Card className="space-y-5 p-5">
          <ExhibitFields
            section="core"
            draft={draft}
            onChange={setDraft}
            categories={categories.data?.items ?? []}
            children={children.data?.items ?? []}
          />
        </Card>

        <button
          type="button"
          onClick={() => setShowMore((value) => !value)}
          className="text-sm text-ink-soft underline-offset-4 hover:underline"
        >
          {showMore ? "閉じる" : "もっと書く（説明・ことば）"}
        </button>

        {showMore ? (
          <Card className="p-5">
            <ExhibitFields
              section="details"
              draft={draft}
              onChange={setDraft}
              categories={categories.data?.items ?? []}
              children={children.data?.items ?? []}
            />
            <AudioRecorder value={audio} onChange={setAudio} />
          </Card>
        ) : null}

        {error ? <ErrorNote message={error} /> : null}

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-glass px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:pb-0 sm:backdrop-blur-none">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <button type="submit" disabled={!canSubmit} className={`${buttonClass("primary")} flex-1`}>
              {submitting ? (status ?? "保存中…") : "保存する"}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              disabled={submitting}
              className={buttonClass("ghost")}
            >
              キャンセル
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}