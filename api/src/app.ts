import Fastify from "fastify";

import { registerHttpErrorHandler } from "./http-error-handler.js";
import { UserService } from "./users/user-service.js";
import type { UserRepository } from "./users/user-repository.js";
import { registerUserRoutes } from "./users/users-routes.js";

type CreateAppOptions = {
  userRepository: UserRepository;
};

export function createApp({ userRepository }: CreateAppOptions) {
  const app = Fastify();
  const userService = new UserService(userRepository);

  registerHttpErrorHandler(app);
  registerUserRoutes(app, userService);

  return app;
}
