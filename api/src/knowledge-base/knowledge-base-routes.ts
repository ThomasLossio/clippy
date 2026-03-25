import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { knowledgeBaseWorkerRequestSchema } from "./knowledge-base-contract.js";
import { KnowledgeBaseService } from "./knowledge-base-service.js";

const knowledgeBaseExtractionParamsSchema = z.object({
  requestId: z.string().min(1),
});

const knowledgeBaseExtractionListQuerySchema = z.object({
  limit: z.coerce.number().int().positive().optional(),
  offset: z.coerce.number().int().min(0).optional(),
  status: z.enum(["SUCCEEDED", "FAILED"]).optional(),
});

const knowledgeBaseExtractionDataSchema = {
  type: "object",
  required: ["title", "summary", "tags"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    tags: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

const knowledgeBaseExtractionSuccessResponseSchema = {
  type: "object",
  required: ["request_id", "status", "data"],
  properties: {
    request_id: { type: "string" },
    status: { type: "string", enum: ["ok"] },
    data: knowledgeBaseExtractionDataSchema,
  },
} as const;

const knowledgeBaseExtractionRequestBodySchema = {
  type: "object",
  required: ["request_id", "source"],
  properties: {
    request_id: { type: "string" },
    source: {
      type: "object",
      required: ["type", "content"],
      properties: {
        type: { type: "string", enum: ["text"] },
        content: { type: "string" },
      },
    },
    options: {
      type: "object",
      properties: {
        language: { type: "string" },
        max_tags: { type: "integer", minimum: 1 },
      },
    },
  },
} as const;

const knowledgeBaseExtractionRecordSchema = {
  type: "object",
  required: [
    "requestId",
    "sourceContent",
    "status",
    "title",
    "summary",
    "tags",
    "createdAt",
  ],
  properties: {
    requestId: { type: "string" },
    sourceContent: { type: "string" },
    status: { type: "string", enum: ["SUCCEEDED", "FAILED"] },
    title: { type: ["string", "null"] },
    summary: { type: ["string", "null"] },
    tags: {
      type: "array",
      items: { type: "string" },
    },
    createdAt: { type: "string", format: "date-time" },
  },
} as const;

const knowledgeBaseExtractionParamsJsonSchema = {
  type: "object",
  required: ["requestId"],
  properties: {
    requestId: { type: "string" },
  },
} as const;

const knowledgeBaseExtractionListQueryJsonSchema = {
  type: "object",
  properties: {
    limit: { type: "integer", minimum: 1 },
    offset: { type: "integer", minimum: 0 },
    status: { type: "string", enum: ["SUCCEEDED", "FAILED"] },
  },
} as const;

export function registerKnowledgeBaseRoutes(
  app: FastifyInstance,
  knowledgeBaseService: KnowledgeBaseService,
) {
  app.post(
    "/knowledge-base/extract",
    {
      schema: {
        summary: "Extract structured knowledge-base data",
        body: knowledgeBaseExtractionRequestBodySchema,
        response: {
          200: knowledgeBaseExtractionSuccessResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const body = knowledgeBaseWorkerRequestSchema.parse(request.body);
      const result = await knowledgeBaseService.extract(body);

      return reply.send(result);
    },
  );

  app.get(
    "/knowledge-base/extractions/:requestId",
    {
      schema: {
        summary: "Get the latest persisted extraction by request id",
        params: knowledgeBaseExtractionParamsJsonSchema,
        response: {
          200: knowledgeBaseExtractionRecordSchema,
        },
      },
    },
    async (request, reply) => {
      const params = knowledgeBaseExtractionParamsSchema.parse(request.params);
      const result = await knowledgeBaseService.getExtractionByRequestId(params.requestId);

      return reply.send(result);
    },
  );

  app.post(
    "/knowledge-base/extractions/:requestId/reprocess",
    {
      schema: {
        summary: "Reprocess the latest persisted extraction for a request id",
        params: knowledgeBaseExtractionParamsJsonSchema,
        response: {
          200: knowledgeBaseExtractionSuccessResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const params = knowledgeBaseExtractionParamsSchema.parse(request.params);
      const result = await knowledgeBaseService.reprocessExtraction(params.requestId);

      return reply.send(result);
    },
  );

  app.get(
    "/knowledge-base/extractions",
    {
      schema: {
        summary: "List persisted knowledge-base extractions",
        querystring: knowledgeBaseExtractionListQueryJsonSchema,
        response: {
          200: {
            type: "array",
            items: knowledgeBaseExtractionRecordSchema,
          },
        },
      },
    },
    async (request, reply) => {
      const query = knowledgeBaseExtractionListQuerySchema.parse(request.query);
      const result = await knowledgeBaseService.listExtractions(query);

      return reply.send(result);
    },
  );
}
