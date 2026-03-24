import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { DuplicateUserEmailError } from "./user-errors.js";
import { UserService } from "./user-service.js";

const createUserBodySchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
});

const userParamsSchema = z.object({
  id: z.string().min(1),
});

export function registerUserRoutes(app: FastifyInstance, userService: UserService) {
  app.post("/users", async (request, reply) => {
    const parseResult = createUserBodySchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        message: "Invalid request body",
      });
    }

    try {
      const user = await userService.createUser(parseResult.data);

      return reply.status(201).send(user);
    } catch (error) {
      if (error instanceof DuplicateUserEmailError) {
        return reply.status(409).send({
          message: error.message,
        });
      }

      throw error;
    }
  });

  app.get("/users/:id", async (request, reply) => {
    const parseResult = userParamsSchema.safeParse(request.params);

    if (!parseResult.success) {
      return reply.status(400).send({
        message: "Invalid route params",
      });
    }

    const user = await userService.getUserById(parseResult.data.id);

    if (!user) {
      return reply.status(404).send({
        message: "User not found",
      });
    }

    return reply.send(user);
  });
}
