import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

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

      app.log.error(error);

      return reply.status(500).send({
        message: "Internal server error",
      });
    },
  );
}
