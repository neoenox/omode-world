import type { Category, Child } from "@shared/types/api";

export interface ExhibitDraft {
  title: string;
  categoryKey: string;
  eventDate: string;
  childId: string;
  description: string;
  childComment: string;
  parentComment: string;
}

interface ExhibitFieldsProps {
  draft: ExhibitDraft;
  onChange: (next: ExhibitDraft) => void;
  categories: Category[];
  children: Child[];
  /** core: タイトル・カテゴリ・日付など / details: 説明とコメント / all: すべて */
  section?: "core" | "details" | "all";
}

const inputClass =
  "mt-2 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-base outline-none focus:border-clay sm:text-sm";

export function ExhibitFields({
  draft,
  onChange,
  categories,
  children,
  section = "all",
}: ExhibitFieldsProps) {
  const set = <K extends keyof ExhibitDraft>(key: K, value: ExhibitDraft[K]) =>
    onChange({ ...draft, [key]: value });

  const showCore = section !== "details";
  const showDetails = section !== "core";

  return (
    <div className="space-y-5">
      {showCore ? (
        <>
          <div>
            <label htmlFor="title" className="text-sm font-medium">
              タイトル
            </label>
            <input
              id="title"
              value={draft.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={100}
              required
              placeholder="クレヨンで描いた家"
              className={inputClass}
            />
          </div>

          <div>
            <span className="text-sm font-medium">カテゴリ</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => set("categoryKey", category.key)}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    draft.categoryKey === category.key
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
              value={draft.eventDate}
              onChange={(event) => set("eventDate", event.target.value)}
              required
              className={inputClass}
            />
          </div>

          {children.length > 1 ? (
            <div>
              <label htmlFor="child" className="text-sm font-medium">
                子供
              </label>
              <select
                id="child"
                value={draft.childId}
                onChange={(event) => set("childId", event.target.value)}
                className={inputClass}
              >
                <option value="">最初の子供</option>
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.displayName}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </>
      ) : null}

      {showDetails ? (
        <>
          <div>
            <label htmlFor="description" className="text-sm font-medium">
              説明
            </label>
            <textarea
              id="description"
              value={draft.description}
              onChange={(event) => set("description", event.target.value)}
              maxLength={4000}
              rows={3}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="child-comment" className="text-sm font-medium">
              子供のコメント
            </label>
            <textarea
              id="child-comment"
              value={draft.childComment}
              onChange={(event) => set("childComment", event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="「おうちが そらに とんでるの」"
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="parent-comment" className="text-sm font-medium">
              親のコメント
            </label>
            <textarea
              id="parent-comment"
              value={draft.parentComment}
              onChange={(event) => set("parentComment", event.target.value)}
              maxLength={4000}
              rows={2}
              className={`${inputClass} resize-y`}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}