import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

import { KnowledgeBaseExtractionNotFoundError } from "./knowledge-base/knowledge-base-errors.js";
import { KnowledgeBaseWorkerClientError } from "./knowledge-base/knowledge-base-worker-client.js";
import {
  DuplicateUserEmailError,
  UserNotFoundError,
} from "./users/user-errors.js";

export function registerHttpErrorHandler(app: FastifyInstance) {
  app.setErrorHandler(
    (error: Error, _request: FastifyRequest, reply: FastifyReply) => {
      if (error instanceof ZodError) {
        return reply.status(400).send({
          message: "Validation failed",
        });
      }

      if ("validation" in error) {
        return reply.status(400).send({
          message: "Validation failed",
        });
      }

      if (error instanceof DuplicateUserEmailError) {
        return reply.status(409).send({
          message: error.message,
        });
      }

      if (error instanceof UserNotFoundError) {
        return reply.status(404).send({
          message: error.message,
        });
      }

      if (error instanceof KnowledgeBaseExtractionNotFoundError) {
        return reply.status(404).send({
          message: error.message,
        });
      }

      if (error instanceof KnowledgeBaseWorkerClientError) {
        return reply.status(getKnowledgeBaseWorkerErrorStatusCode(error)).send({
          message: error.message,
        });
      }

      app.log.error(error);

      return reply.status(500).send({
        message: "Internal server error",
      });
    },
  );
}

function getKnowledgeBaseWorkerErrorStatusCode(
  error: KnowledgeBaseWorkerClientError,
): number {
  if (error.code === "INVALID_INPUT" || error.code === "VALIDATION_ERROR") {
    return 400;
  }

  if (error.code === "EXTRACTION_ERROR") {
    return 422;
  }

  if (error.code === "WORKER_TIMEOUT") {
    return 504;
  }

  return 502;
}
