import { z } from "zod";

export const markerTitleSchema = z.string().trim().min(2).max(120);

export const createMarkerBodySchema = z.object({
  time_ms: z.number().int().min(0),
  title: markerTitleSchema,
  group_name: z.string().trim().max(100).optional().nullable(),
  keywords: z.string().trim().max(500).optional().nullable()
});

export const updateMarkerBodySchema = z
  .object({
    time_ms: z.number().int().min(0).optional(),
    title: markerTitleSchema.optional(),
    group_name: z.string().trim().max(100).optional().nullable(),
    keywords: z.string().trim().max(500).optional().nullable()
  })
  .refine(
    (value) =>
      value.time_ms !== undefined ||
      value.title !== undefined ||
      value.group_name !== undefined ||
      value.keywords !== undefined,
    {
      message: "Informe ao menos um campo para atualizar"
    }
  );

export const updateVideoBodySchema = z
  .object({
    title: markerTitleSchema.optional(),
    description: z.string().trim().max(2000).optional(),
    card_badge: z.string().trim().max(50).nullable().optional()
  })
  .refine(
    (value) =>
      value.title !== undefined || value.description !== undefined || value.card_badge !== undefined,
    {
      message: "Informe ao menos um campo para atualizar"
    }
  );

export const listVideosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(10000).default(50),
  query: z.string().default(""),
  folder: z.string().optional()
});

export const transcriptSearchBodySchema = z.object({
  query: z.string().trim().min(2).max(300)
});
export const createGroupBodySchema = z.object({
  name: z.string().min(1, "O nome do grupo é obrigatório"),
  folder: z.string().optional()
});

export const deleteGroupQuerySchema = z.object({
  deleteMarkers: z.enum(["true", "false"]).default("false"),
  folder: z.string().optional()
});

export type CreateMarkerBody = z.infer<typeof createMarkerBodySchema>;
export type UpdateMarkerBody = z.infer<typeof updateMarkerBodySchema>;
export type UpdateVideoBody = z.infer<typeof updateVideoBodySchema>;
export type TranscriptSearchBody = z.infer<typeof transcriptSearchBodySchema>;
