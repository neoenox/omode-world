import { Link } from "react-router";
import { buttonClass, Card, PageHeader } from "@/components/common/ui";

export function ExhibitNewPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
      <PageHeader
        eyebrow="Coming soon"
        title="展示物の登録"
        description="写真・タイトル・カテゴリ・日付だけで登録できる1画面を Phase 3 で実装します。"
      />
      <Card className="mt-8 p-8">
        <p className="text-sm leading-relaxed text-ink-soft">
          この画面では、撮影または画像選択、タイトル、カテゴリ、制作日を入力し、
          保存と同時に3D空間の空きスロットへ自動配置します。画像はサーバー側で
          再エンコードし、位置情報などのメタデータを残しません。
        </p>
        <Link to="/" className={`${buttonClass("secondary")} mt-6`}>
          トップへ戻る
        </Link>
      </Card>
    </main>
  );
}

export function ExhibitsPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
      <PageHeader eyebrow="Coming soon" title="展示物一覧" />
      <Card className="mt-8 p-8">
        <p className="text-sm text-ink-soft">一覧・絞り込み・編集は Phase 3 で実装します。</p>
        <Link to="/" className={`${buttonClass("secondary")} mt-6`}>
          トップへ戻る
        </Link>
      </Card>
    </main>
  );
}