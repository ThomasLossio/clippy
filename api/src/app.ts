import Fastify from "fastify";

import { registerHttpErrorHandler } from "./http-error-handler.js";
import {
  NoopKnowledgeBaseExtractionRepository,
  type KnowledgeBaseExtractionRepository,
} from "./knowledge-base/knowledge-base-extraction-repository.js";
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
  knowledgeBaseExtractionRepository?: KnowledgeBaseExtractionRepository;
};

export function createApp({
  userRepository,
  knowledgeBaseWorkerClient = new PythonKnowledgeBaseWorkerClient(),
  knowledgeBaseExtractionRepository = new NoopKnowledgeBaseExtractionRepository(),
}: CreateAppOptions) {
  const app = Fastify();
  const userService = new UserService(userRepository);
  const knowledgeBaseService = new KnowledgeBaseService(
    knowledgeBaseWorkerClient,
    knowledgeBaseExtractionRepository,
  );

  registerHttpErrorHandler(app);
  registerUserRoutes(app, userService);
  registerKnowledgeBaseRoutes(app, knowledgeBaseService);

  return app;
}
