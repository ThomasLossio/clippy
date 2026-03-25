import Fastify from "fastify";
import swagger from "@fastify/swagger";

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
  knowledgeBaseExtractionRepository = new NoopKnowledgeBaseExtractionRepository(),
  knowledgeBaseWorkerClient,
}: CreateAppOptions) {
  const app = Fastify({
    requestIdHeader: "x-request-id",
  });
  const userService = new UserService(userRepository);
  const resolvedKnowledgeBaseWorkerClient =
    knowledgeBaseWorkerClient ?? new PythonKnowledgeBaseWorkerClient({ logger: app.log });
  const knowledgeBaseService = new KnowledgeBaseService(
    resolvedKnowledgeBaseWorkerClient,
    knowledgeBaseExtractionRepository,
    app.log,
  );

  app.addHook("onRequest", (request, reply, done) => {
    reply.header("x-request-id", request.id);
    done();
  });

  app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "Clippy API",
        version: "1.0.0",
      },
    },
  });

  registerHttpErrorHandler(app);
  app.after(() => {
    registerUserRoutes(app, userService);
    registerKnowledgeBaseRoutes(app, knowledgeBaseService);

    app.get("/documentation/json", async () => app.swagger());
  });

  return app;
}
