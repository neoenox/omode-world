import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, postJson } from "@/services/api/client";
import { uploadImage } from "@/services/media";
import { ulid } from "@shared/domain/ids";
import { toDateString } from "@shared/domain/age";
import type { Category, Child, ExhibitSummary } from "@shared/types/api";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";

const MAX_PHOTOS = 3;

interface CreateResponse {
  exhibit: ExhibitSummary;
  newlyUnlocked: string[];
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

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [categoryKey, setCategoryKey] = useState("drawing");
  const [eventDate, setEventDate] = useState(() => toDateString(new Date(), "Asia/Tokyo"));
  const [childId, setChildId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [childComment, setChildComment] = useState("");
  const [parentComment, setParentComment] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      for (let index = 0; index < files.length; index += 1) {
        setStatus(`写真を準備しています（${index + 1}/${files.length}）`);
        const uploaded = await uploadImage(files[index]);
        mediaIds.push(uploaded.mediaId);
      }

      setStatus("保存しています");
      const created = await postJson<CreateResponse>("/api/exhibits", {
        id: ulid(),
        title: title.trim(),
        categoryKey,
        eventDate,
        childId: childId || undefined,
        description: description.trim() || undefined,
        childComment: childComment.trim() || undefined,
        parentComment: parentComment.trim() || undefined,
        mediaIds,
      });

      await queryClient.invalidateQueries();
      navigate("/", { replace: true, state: { unlocked: created.newlyUnlocked } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存に失敗しました");
      setSubmitting(false);
      setStatus(null);
    }
  }

  const canSubmit = title.trim().length > 0 && eventDate.length === 10 && !submitting;

  return (
    <main className="mx-auto max-w-xl px-5 pb-28 pt-8 sm:py-12">
      <PageHeader
        eyebrow="New exhibit"
        title="作品を登録する"
        description="写真は端末内で変換され、位置情報などのメタデータは保存されません。"
      />

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">写真</h2>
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
                className="grid aspect-square place-items-center rounded-xl border border-dashed border-line bg-paper text-ink-faint transition hover:border-clay hover:text-clay"
              >
                <span className="text-2xl leading-none">＋</span>
              </button>
            ) : null}
          </div>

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
          <div>
            <label htmlFor="title" className="text-sm font-medium">
              タイトル
            </label>
            <input
              id="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              required
              placeholder="クレヨンで描いた家"
              className="mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
            />
          </div>

          <div>
            <span className="text-sm font-medium">カテゴリ</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(categories.data?.items ?? []).map((category) => (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => setCategoryKey(category.key)}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    categoryKey === category.key
                      ? "bg-ink text-paper"
                      : "border border-line bg-paper text-ink-soft hover:border-ink-faint"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="event-date" className="text-sm font-medium">
              作った日・見つけた日
            </label>
            <input
              id="event-date"
              type="date"
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
            />
          </div>
        </Card>

        <button
          type="button"
          onClick={() => setShowMore((value) => !value)}
          className="text-sm text-ink-soft underline-offset-4 hover:underline"
        >
          {showMore ? "閉じる" : "もっと書く（説明・ことば）"}
        </button>

        {showMore ? (
          <Card className="space-y-5 p-5">
            {(children.data?.items.length ?? 0) > 1 ? (
              <div>
                <label htmlFor="child" className="text-sm font-medium">
                  子供
                </label>
                <select
                  id="child"
                  value={childId}
                  onChange={(event) => setChildId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
                >
                  <option value="">最初の子供</option>
                  {(children.data?.items ?? []).map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.displayName}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="description" className="text-sm font-medium">
                説明
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={4000}
                rows={3}
                className="mt-2 w-full resize-y rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
              />
            </div>

            <div>
              <label htmlFor="child-comment" className="text-sm font-medium">
                子供のコメント
              </label>
              <textarea
                id="child-comment"
                value={childComment}
                onChange={(event) => setChildComment(event.target.value)}
                maxLength={2000}
                rows={2}
                placeholder="「おうちが そらに とんでるの」"
                className="mt-2 w-full resize-y rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
              />
            </div>

            <div>
              <label htmlFor="parent-comment" className="text-sm font-medium">
                親のコメント
              </label>
              <textarea
                id="parent-comment"
                value={parentComment}
                onChange={(event) => setParentComment(event.target.value)}
                maxLength={4000}
                rows={2}
                className="mt-2 w-full resize-y rounded-lg border border-line bg-paper px-4 py-2.5 text-sm outline-none focus:border-clay"
              />
            </div>
          </Card>
        ) : null}

        {error ? <ErrorNote message={error} /> : null}

        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/90 px-5 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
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