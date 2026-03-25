import { z } from "zod";

export const knowledgeBaseWorkerRequestSchema = z.object({
  request_id: z.string().min(1),
  source: z.object({
    type: z.literal("text"),
    content: z.string().min(1),
  }),
  options: z
    .object({
      language: z.string().min(1).optional(),
      max_tags: z.number().int().positive().optional(),
    })
    .optional(),
});

export const knowledgeBaseWorkerSuccessResponseSchema = z.object({
  request_id: z.string().min(1),
  status: z.literal("ok"),
  data: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    tags: z.array(z.string().min(1)).min(1),
  }),
});

export const knowledgeBaseWorkerErrorResponseSchema = z.object({
  request_id: z.string().min(1),
  status: z.literal("error"),
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    stage: z.enum(["load", "normalize", "extract", "validate", "output", "process"]),
  }),
});

export const knowledgeBaseWorkerResponseSchema = z.union([
  knowledgeBaseWorkerSuccessResponseSchema,
  knowledgeBaseWorkerErrorResponseSchema,
]);

export type KnowledgeBaseWorkerRequest = z.infer<typeof knowledgeBaseWorkerRequestSchema>;
export type KnowledgeBaseWorkerSuccessResponse = z.infer<
  typeof knowledgeBaseWorkerSuccessResponseSchema
>;
