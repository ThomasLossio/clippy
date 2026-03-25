import Fastify from "fastify";

import { registerHttpErrorHandler } from "./http-error-handler.js";
import {
  type KnowledgeBaseWorkerClient,
  PythonKnowledgeBaseWorkerClient,
} from "./knowledge-base/knowledge-base-worker-client.js";
import { registerKnowledgeBaseRoutes } from "./knowledge-base/knowledge-base-routes.js";
import { KnowledgeBaseService } from "./knowledge-base/knowledge-base-service.js";
import { UserService } from "./users/user-service.js";
import type { UserRepository } from "./users/user-repository.js";
import { registerUserRoutes } from "./users/users-routes.js";

type CreateAppOptions = {
  userRepository: UserRepository;
  knowledgeBaseWorkerClient?: KnowledgeBaseWorkerClient;
};

export function createApp({
  userRepository,
  knowledgeBaseWorkerClient = new PythonKnowledgeBaseWorkerClient(),
}: CreateAppOptions) {
  const app = Fastify();
  const userService = new UserService(userRepository);
  const knowledgeBaseService = new KnowledgeBaseService(knowledgeBaseWorkerClient);

  registerHttpErrorHandler(app);
  registerUserRoutes(app, userService);
  registerKnowledgeBaseRoutes(app, knowledgeBaseService);

  return app;
}
