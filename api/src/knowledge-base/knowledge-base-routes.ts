import type { FastifyInstance } from "fastify";

import { knowledgeBaseWorkerRequestSchema } from "./knowledge-base-contract.js";
import { KnowledgeBaseService } from "./knowledge-base-service.js";

export function registerKnowledgeBaseRoutes(
  app: FastifyInstance,
  knowledgeBaseService: KnowledgeBaseService,
) {
  app.post("/knowledge-base/extract", async (request, reply) => {
    const body = knowledgeBaseWorkerRequestSchema.parse(request.body);
    const result = await knowledgeBaseService.extract(body);

    return reply.send(result);
  });
}
