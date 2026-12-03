import type { Router } from "../lib/router";
import { json, readJson, requireUser } from "../lib/http";
import { nowIso } from "../lib/clock";
import { z } from "zod";
import { revokeAllSessions } from "../repositories/sessionRepo";

const deleteSchema = z.object({
  confirm: z.literal("DELETE"),
});

export function registerAccountRoutes(router: Router): void {
  /**
   * アカウント削除。即時には物理削除せず、30日後に Cron が消す。
   * 期間内に再ログインすると復元される（users.deleted_at を戻す）。
   */
  router.delete("/api/account", async (ctx) => {
    const user = requireUser(ctx);
    deleteSchema.parse(await readJson(ctx.request));

    const now = nowIso();
    await ctx.env.DB.batch([
      ctx.env.DB.prepare("UPDATE users SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(now, now, user.id),
      ctx.env.DB.prepare(
        "UPDATE museums SET deleted_at = ?, updated_at = ? WHERE owner_user_id = ? AND deleted_at IS NULL",
      ).bind(now, now, user.id),
    ]);
    await revokeAllSessions(ctx.env, user.id, now);

    return json({ ok: true, purgeAfter: new Date(Date.now() + 30 * 86_400_000).toISOString() });
  });
}