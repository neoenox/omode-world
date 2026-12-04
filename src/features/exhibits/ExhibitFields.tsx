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
  "mt-2 w-full rounded-xl border border-line-strong bg-white/[0.06] px-4 py-2.5 text-base text-ink outline-none transition placeholder:text-ink-faint/70 focus:border-lamp/60 focus:bg-white/[0.08] sm:text-sm";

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
            <label htmlFor="title" className="label-mono text-ink-faint">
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
            <span className="label-mono text-ink-faint">カテゴリ</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => set("categoryKey", category.key)}
                  className={`rounded-full border px-4 py-2 text-[13px] transition ${
                    draft.categoryKey === category.key
                      ? "border-lamp/45 bg-lamp/[0.12] text-lamp"
                      : "border-line text-ink-soft hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="event-date" className="label-mono text-ink-faint">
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
              <label htmlFor="child" className="label-mono text-ink-faint">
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
            <label htmlFor="description" className="label-mono text-ink-faint">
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
            <label htmlFor="child-comment" className="label-mono text-ink-faint">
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
            <label htmlFor="parent-comment" className="label-mono text-ink-faint">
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