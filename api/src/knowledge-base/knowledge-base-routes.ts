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

export function registerKnowledgeBaseRoutes(
  app: FastifyInstance,
  knowledgeBaseService: KnowledgeBaseService,
) {
  app.post("/knowledge-base/extract", async (request, reply) => {
    const body = knowledgeBaseWorkerRequestSchema.parse(request.body);
    const result = await knowledgeBaseService.extract(body);

    return reply.send(result);
  });

  app.get("/knowledge-base/extractions/:requestId", async (request, reply) => {
    const params = knowledgeBaseExtractionParamsSchema.parse(request.params);
    const result = await knowledgeBaseService.getExtractionByRequestId(params.requestId);

    return reply.send(result);
  });

  app.post("/knowledge-base/extractions/:requestId/reprocess", async (request, reply) => {
    const params = knowledgeBaseExtractionParamsSchema.parse(request.params);
    const result = await knowledgeBaseService.reprocessExtraction(params.requestId);

    return reply.send(result);
  });

  app.get("/knowledge-base/extractions", async (request, reply) => {
    const query = knowledgeBaseExtractionListQuerySchema.parse(request.query);
    const result = await knowledgeBaseService.listExtractions(query);

    return reply.send(result);
  });
}
