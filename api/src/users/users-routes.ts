import type { FastifyInstance } from "fastify";
import { z } from "zod";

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
    const body = createUserBodySchema.parse(request.body);
    const user = await userService.createUser(body);

    return reply.status(201).send(user);
  });

  app.get("/users/:id", async (request, reply) => {
    const params = userParamsSchema.parse(request.params);
    const user = await userService.getUserById(params.id);

    return reply.send(user);
  });
}
