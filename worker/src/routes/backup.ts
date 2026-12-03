import type { Router } from "../lib/router";
import { json, readJson, requireMuseum } from "../lib/http";
import { z } from "zod";
import { buildManifest, importManifest, BACKUP_FORMAT_VERSION } from "../services/backup";

const importSchema = z.object({
  manifest: z.object({
    formatVersion: z.number().int(),
    world: z.object({ name: z.string().max(40) }).optional(),
    children: z
      .array(
        z.object({
          id: z.string(),
          displayName: z.string().min(1).max(40),
          birthDate: z.string(),
          sortOrder: z.number().int(),
        }),
      )
      .max(20),
    memories: z
      .array(
        z.object({
          id: z.string(),
          title: z.string().min(1).max(100),
          categoryKey: z.string(),
          eventDate: z.string(),
          description: z.string().max(4000).nullish(),
          childComment: z.string().max(2000).nullish(),
          parentComment: z.string().max(4000).nullish(),
          childId: z.string().nullish(),
          videoMode: z.string().optional(),
          createdAt: z.string().optional(),
          media: z
            .array(
              z.object({
                id: z.string(),
                mediaType: z.enum(["image", "audio", "video"]),
                role: z.string(),
                mimeType: z.string(),
                file: z.string(),
                sourceFile: z.string().nullish(),
              }),
            )
            .max(10),
        }),
      )
      .max(500),
  }),
});

export function registerBackupRoutes(router: Router): void {
  router.get("/api/backup/manifest", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const manifest = await buildManifest(ctx.env, museumId);
    return json({ ...manifest, mediaBase: "/api/media" });
  });

  router.post("/api/backup/import", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = importSchema.parse(await readJson(ctx.request));

    if (body.manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
      return json(
        {
          code: "UNSUPPORTED_FORMAT",
          detail: "このバックアップ形式には対応していません",
        },
        { status: 422 },
      );
    }

    const result = await importManifest(ctx.env, museumId, body.manifest as never);
    return json({ ok: true, ...result });
  });
}