import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { Category, Child, ExhibitDetail } from "@shared/types/api";
import { buttonClass, Card, ErrorNote, PageHeader, Spinner } from "@/components/common/ui";
import { ExhibitFields, type ExhibitDraft } from "@/features/exhibits/ExhibitFields";

export function EditExhibitPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ExhibitDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const exhibit = useQuery({
    queryKey: ["exhibit", id],
    queryFn: () => api<ExhibitDetail>(`/api/exhibits/${id}`),
    enabled: Boolean(id),
  });

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ items: Category[] }>("/api/categories"),
  });

  const children = useQuery({
    queryKey: ["children"],
    queryFn: () => api<{ items: Child[] }>("/api/children"),
  });

  useEffect(() => {
    if (!exhibit.data || draft) return;
    setDraft({
      title: exhibit.data.title,
      categoryKey: exhibit.data.categoryKey,
      eventDate: exhibit.data.eventDate,
      childId: exhibit.data.childId ?? "",
      description: exhibit.data.description ?? "",
      childComment: exhibit.data.childComment ?? "",
      parentComment: exhibit.data.parentComment ?? "",
    });
  }, [exhibit.data, draft]);

  const save = useMutation({
    mutationFn: async (value: ExhibitDraft) => {
      if (!exhibit.data) throw new Error("展示物を読み込めていません");
      await api(`/api/exhibits/${id}`, {
        method: "PATCH",
        headers: { "if-match": `"v${exhibit.data.version}"` },
        body: JSON.stringify({
          title: value.title.trim(),
          categoryKey: value.categoryKey,
          eventDate: value.eventDate,
          description: value.description.trim() || null,
          childComment: value.childComment.trim() || null,
          parentComment: value.parentComment.trim() || null,
          ...(value.childId ? { childId: value.childId } : {}),
        }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      navigate("/exhibits", { replace: true });
    },
    onError: (cause) => {
      setError(
        cause instanceof Error
          ? cause.message
          : "保存に失敗しました",
      );
    },
  });

  if (exhibit.isPending || !draft) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="展示物を読み込んでいます" />
      </div>
    );
  }

  if (exhibit.isError) {
    return (
      <main className="mx-auto max-w-xl px-5 py-12">
        <Card className="p-6 text-sm text-ink-soft">展示物を読み込めませんでした。</Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-5 pb-28 pt-8 sm:py-12">
      <PageHeader
        eyebrow="Edit exhibit"
        title="展示物を編集する"
        description="写真の差し替えはできません。文章とカテゴリを直せます。"
      />

      <form
        className="mt-8 space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          if (draft) save.mutate(draft);
        }}
      >
        <Card className="p-5">
          <ExhibitFields
            draft={draft}
            onChange={setDraft}
            categories={categories.data?.items ?? []}
            children={children.data?.items ?? []}
          />
        </Card>

        {error ? <ErrorNote message={error} /> : null}
        {error?.includes("他の端末") ? (
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setError(null);
              void exhibit.refetch();
            }}
            className={buttonClass("secondary")}
          >
            最新の内容を読み直す
          </button>
        ) : null}

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:pb-0">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <button
              type="submit"
              disabled={save.isPending || draft.title.trim().length === 0}
              className={`${buttonClass("primary")} flex-1`}
            >
              {save.isPending ? "保存中…" : "保存する"}
            </button>
            <button type="button" onClick={() => navigate(-1)} className={buttonClass("ghost")}>
              キャンセル
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}