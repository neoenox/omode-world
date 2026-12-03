import type { Router } from "../lib/router";
import { json, requireMuseum } from "../lib/http";
import { UNLOCK_RULES } from "@shared/domain/unlockRules";
import { progressFor } from "@shared/domain/unlockProgress";
import { listUnlockStates } from "../repositories/unlockRepo";
import { buildUnlockStats } from "../services/unlock";

export function registerUnlockRoutes(router: Router): void {
  router.get("/api/unlocks", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const [states, stats] = await Promise.all([
      listUnlockStates(ctx.env, museumId),
      buildUnlockStats(ctx.env, museumId),
    ]);

    const items = UNLOCK_RULES.map((rule) => {
      const unlockedAt = states.get(rule.id) ?? null;
      const progress = progressFor(rule.condition, stats);
      return {
        id: rule.id,
        roomType: rule.roomType,
        label: rule.label,
        unlocked: unlockedAt !== null,
        unlockedAt,
        current: progress.current,
        target: progress.target,
      };
    });

    return json({ items, stats });
  });
}