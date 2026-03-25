import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";
import type { KnowledgeBaseExtractionRecord } from "../src/knowledge-base/knowledge-base-extraction-repository.js";
import { KnowledgeBaseExtractionNotFoundError } from "../src/knowledge-base/knowledge-base-errors.js";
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
  assert.ok(typeof response.headers["x-request-id"] === "string");
  assert.notEqual(response.headers["x-request-id"], "");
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

test("POST /knowledge-base/extract propagates x-request-id header for tracing", async () => {
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract(request) {
      return {
        request_id: request.request_id,
        status: "ok",
        data: {
          title: "Getting Started With Clippy",
          summary: "A concise summary",
          tags: ["onboarding"],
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
    headers: {
      "x-request-id": "trace_header_id",
    },
    payload: {
      request_id: "req_route",
      source: {
        type: "text",
        content: "Knowledge base content",
      },
    },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["x-request-id"], "trace_header_id");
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

test("GET /knowledge-base/extractions/:requestId returns a persisted extraction", async () => {
  const extractionRecord: KnowledgeBaseExtractionRecord = {
    requestId: "req_read",
    sourceContent: "Knowledge base content",
    status: "SUCCEEDED",
    title: "Getting Started With Clippy",
    summary: "A concise summary",
    tags: ["onboarding"],
    createdAt: new Date("2026-03-24T00:00:00.000Z"),
  };

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return extractionRecord;
      },
      async findMany() {
        return [];
      },
    },
  });

  const response = await app.inject({
    method: "GET",
    url: "/knowledge-base/extractions/req_read",
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    requestId: "req_read",
    sourceContent: "Knowledge base content",
    status: "SUCCEEDED",
    title: "Getting Started With Clippy",
    summary: "A concise summary",
    tags: ["onboarding"],
    createdAt: "2026-03-24T00:00:00.000Z",
  });
});

test("GET /knowledge-base/extractions/:requestId returns 404 when the extraction does not exist", async () => {
  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
  });

  const response = await app.inject({
    method: "GET",
    url: "/knowledge-base/extractions/req_missing",
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), {
    message: "Knowledge-base extraction not found",
  });
});

test("GET /knowledge-base/extractions lists persisted extractions", async () => {
  const extractionRecords: KnowledgeBaseExtractionRecord[] = [
    {
      requestId: "req_one",
      sourceContent: "First content",
      status: "SUCCEEDED",
      title: "Title One",
      summary: "Summary One",
      tags: ["one"],
      createdAt: new Date("2026-03-24T00:00:00.000Z"),
    },
    {
      requestId: "req_two",
      sourceContent: "Second content",
      status: "FAILED",
      title: null,
      summary: null,
      tags: [],
      createdAt: new Date("2026-03-24T01:00:00.000Z"),
    },
  ];

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return null;
      },
      async findMany(query) {
        assert.deepEqual(query, {
          limit: 1,
          offset: 1,
          status: "FAILED",
        });
        return extractionRecords;
      },
    },
  });

  const response = await app.inject({
    method: "GET",
    url: "/knowledge-base/extractions?limit=1&offset=1&status=FAILED",
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), [
    {
      requestId: "req_one",
      sourceContent: "First content",
      status: "SUCCEEDED",
      title: "Title One",
      summary: "Summary One",
      tags: ["one"],
      createdAt: "2026-03-24T00:00:00.000Z",
    },
    {
      requestId: "req_two",
      sourceContent: "Second content",
      status: "FAILED",
      title: null,
      summary: null,
      tags: [],
      createdAt: "2026-03-24T01:00:00.000Z",
    },
  ]);
});

test("GET /knowledge-base/extractions rejects invalid query params", async () => {
  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
  });

  const response = await app.inject({
    method: "GET",
    url: "/knowledge-base/extractions?limit=0&offset=-1&status=UNKNOWN",
  });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.json(), {
    message: "Validation failed",
  });
});

test("POST /knowledge-base/extractions/:requestId/reprocess reuses the existing extraction source", async () => {
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract(request) {
      return {
        request_id: request.request_id,
        status: "ok",
        data: {
          title: "Reprocessed title",
          summary: "Reprocessed summary",
          tags: ["reprocessed"],
        },
      };
    },
  };

  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseWorkerClient: workerClient,
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return {
          requestId: "req_reprocess",
          sourceContent: "Stored source content",
          status: "FAILED",
          title: null,
          summary: null,
          tags: [],
          createdAt: new Date("2026-03-24T00:00:00.000Z"),
        };
      },
      async findMany() {
        return [];
      },
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extractions/req_reprocess/reprocess",
    headers: {
      "x-request-id": "trace_reprocess_id",
    },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["x-request-id"], "trace_reprocess_id");
  assert.deepEqual(response.json(), {
    request_id: "req_reprocess",
    status: "ok",
    data: {
      title: "Reprocessed title",
      summary: "Reprocessed summary",
      tags: ["reprocessed"],
    },
  });
});

test("POST /knowledge-base/extractions/:requestId/reprocess returns 404 when the extraction does not exist", async () => {
  const app = createApp({
    userRepository: createRepository(),
    knowledgeBaseExtractionRepository: {
      async persistSuccess() {},
      async persistFailure() {},
      async findByRequestId() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extractions/req_missing/reprocess",
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), {
    message: "Knowledge-base extraction not found",
  });
});
