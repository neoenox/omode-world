import { z } from "zod";
import { CATEGORY_KEYS } from "../domain/categories";
import { isDateString } from "../domain/age";

export const dateString = z
  .string()
  .refine(isDateString, { message: "YYYY-MM-DD の形式で入力してください" });

export const ulid = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, "ULID の形式が不正です");

export const categoryKey = z.enum(CATEGORY_KEYS);

export const visibility = z.enum(["private", "family"]);
export const viewMode = z.enum(["auto", "fps", "gallery"]);

export const childCreateSchema = z.strictObject({
  id: ulid.optional(),
  displayName: z.string().trim().min(1, "呼び名を入力してください").max(40),
  birthDate: dateString,
});

export const childUpdateSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(40).optional(),
  birthDate: dateString.optional(),
});

export const museumUpdateSchema = z.strictObject({
  name: z.string().trim().min(1).max(60).optional(),
  themeId: z.string().min(1).max(40).optional(),
  defaultViewMode: viewMode.optional(),
  storeOriginals: z.boolean().optional(),
});

export const exhibitCreateSchema = z.strictObject({
  id: ulid,
  title: z.string().trim().min(1, "タイトルを入力してください").max(100),
  categoryKey,
  eventDate: dateString,
  childId: ulid.nullish(),
  description: z.string().max(4000).nullish(),
  childComment: z.string().max(2000).nullish(),
  parentComment: z.string().max(4000).nullish(),
  mediaIds: z.array(ulid).max(4).optional(),
  audioMediaId: ulid.nullish(),
  videoMediaId: ulid.nullish(),
  videoMode: z.enum(["none", "cloud", "local"]).optional(),
});

export const exhibitUpdateSchema = exhibitCreateSchema
  .omit({ id: true, mediaIds: true, audioMediaId: true, videoMediaId: true, videoMode: true })
  .partial()
  .strict();

export type ChildCreateInput = z.infer<typeof childCreateSchema>;
export type ChildUpdateInput = z.infer<typeof childUpdateSchema>;
export type MuseumUpdateInput = z.infer<typeof museumUpdateSchema>;
export type ExhibitCreateInput = z.infer<typeof exhibitCreateSchema>;
export type ExhibitUpdateInput = z.infer<typeof exhibitUpdateSchema>;
export const mediaStartSchema = z.strictObject({
  mediaType: z.enum(["image", "audio", "video"]),
  contentType: z.string().min(1).max(80),
  fileName: z.string().max(200).optional(),
});

export const mediaCompleteSchema = z.strictObject({
  uploadId: ulid,
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
  durationMs: z.number().int().nonnegative().max(600_000).optional(),
});

export type MediaStartInput = z.infer<typeof mediaStartSchema>;
export type MediaCompleteInput = z.infer<typeof mediaCompleteSchema>;
