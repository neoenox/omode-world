import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { useState } from "react";
import { patchJson, postJson } from "@/services/api/client";
import { buttonClass, Card, ErrorNote, PageHeader } from "@/components/common/ui";

export function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [museumName, setMuseumName] = useState("わが家の博物館");
  const [childName, setChildName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      await patchJson("/api/museum", { name: museumName.trim() });
      await postJson("/api/children", {
        displayName: childName.trim(),
        birthDate,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      navigate("/", { replace: true });
    },
    onError: (cause) => {
      setError(cause instanceof Error ? cause.message : "保存に失敗しました");
    },
  });

  return (
    <main className="mx-auto max-w-xl px-5 py-10 sm:py-16">
      <PageHeader
        eyebrow="はじめに"
        title="博物館の準備"
        description="子どもの呼び名と生年月日を登録すると、作品にそのときの年齢が表示されます。"
      />

      <Card className="mt-8 p-6 sm:p-8">
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            mutation.mutate();
          }}
        >
          <div>
            <label htmlFor="museum-name" className="text-sm font-medium">
              博物館の名前
            </label>
            <input
              id="museum-name"
              value={museumName}
              onChange={(event) => setMuseumName(event.target.value)}
              maxLength={60}
              required
              className="mt-2 w-full rounded-xl border border-line-strong bg-white/[0.06] px-4 py-2.5 text-base outline-none focus:border-lamp/60 sm:text-sm"
            />
          </div>

          <div className="border-t border-line pt-6">
            <label htmlFor="child-name" className="text-sm font-medium">
              子どもの呼び名
            </label>
            <p className="mt-1 text-xs text-ink-faint">本名でなくてかまいません。</p>
            <input
              id="child-name"
              value={childName}
              onChange={(event) => setChildName(event.target.value)}
              maxLength={40}
              required
              placeholder="はな"
              className="mt-2 w-full rounded-xl border border-line-strong bg-white/[0.06] px-4 py-2.5 text-base outline-none focus:border-lamp/60 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="birth-date" className="text-sm font-medium">
              生年月日
            </label>
            <p className="mt-1 text-xs text-ink-faint">年齢の計算にのみ使います。</p>
            <input
              id="birth-date"
              type="date"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              required
              className="mt-2 w-full rounded-xl border border-line-strong bg-white/[0.06] px-4 py-2.5 text-base outline-none focus:border-lamp/60 sm:text-sm"
            />
          </div>

          {error ? <ErrorNote message={error} /> : null}

          <button
            type="submit"
            disabled={mutation.isPending}
            className={`${buttonClass("primary")} w-full`}
          >
            {mutation.isPending ? "保存中…" : "はじめる"}
          </button>
        </form>
      </Card>
    </main>
  );
}