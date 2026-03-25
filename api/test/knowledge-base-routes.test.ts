import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";
import {
  KnowledgeBaseWorkerClientError,
  type KnowledgeBaseWorkerClient,
} from "../src/knowledge-base/knowledge-base-worker-client.js";
import type { UserRepository } from "../src/users/user-repository.js";

function createRepository(): UserRepository {
  return {
    async create(input) {
      return {
        id: "user_1",
        email: input.email,
        name: input.name,
      };
    },
    async findById() {
      return null;
    },
  };
}

test("POST /knowledge-base/extract returns structured extraction output", async () => {
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract(request) {
      return {
        request_id: request.request_id,
        status: "ok",
        data: {
          title: "Getting Started With Clippy",
          summary: "A concise summary",
          tags: ["onboarding", "knowledge-base"],
        },
      };
    },
  };

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseWorkerClient: workerClient,
  });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extract",
    payload: {
      request_id: "req_route",
      source: {
        type: "text",
        content: "Knowledge base content",
      },
      options: {
        language: "en",
        max_tags: 5,
      },
    },
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    request_id: "req_route",
    status: "ok",
    data: {
      title: "Getting Started With Clippy",
      summary: "A concise summary",
      tags: ["onboarding", "knowledge-base"],
    },
  });
});

test("POST /knowledge-base/extract rejects invalid input", async () => {
  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extract",
    payload: {
      request_id: "",
      source: {
        type: "text",
        content: "",
      },
    },
  });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.json(), {
    message: "Validation failed",
  });
});

test("POST /knowledge-base/extract maps worker extraction errors through the global handler", async () => {
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract() {
      throw new KnowledgeBaseWorkerClientError(
        "Worker extraction failed",
        "EXTRACTION_ERROR",
        "extract",
      );
    },
  };

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseWorkerClient: workerClient,
  });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extract",
    payload: {
      request_id: "req_error",
      source: {
        type: "text",
        content: "Only a title",
      },
    },
  });

  assert.equal(response.statusCode, 422);
  assert.deepEqual(response.json(), {
    message: "Worker extraction failed",
  });
});

test("POST /knowledge-base/extract maps worker timeouts through the global handler", async () => {
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract() {
      throw new KnowledgeBaseWorkerClientError(
        "Worker process timed out",
        "WORKER_TIMEOUT",
        "process",
      );
    },
  };

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseWorkerClient: workerClient,
  });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extract",
    payload: {
      request_id: "req_timeout",
      source: {
        type: "text",
        content: "Knowledge base content",
      },
    },
  });

  assert.equal(response.statusCode, 504);
  assert.deepEqual(response.json(), {
    message: "Worker process timed out",
  });
});
