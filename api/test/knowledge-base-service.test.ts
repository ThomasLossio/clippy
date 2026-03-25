import test from "node:test";
import assert from "node:assert/strict";

import { KnowledgeBaseWorkerClientError } from "../src/knowledge-base/knowledge-base-worker-client.js";
import type {
  KnowledgeBaseExtractionRepository,
  PersistKnowledgeBaseExtractionFailureInput,
  PersistKnowledgeBaseExtractionSuccessInput,
} from "../src/knowledge-base/knowledge-base-extraction-repository.js";
import { KnowledgeBaseService } from "../src/knowledge-base/knowledge-base-service.js";
import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
} from "../src/knowledge-base/knowledge-base-worker-client.js";

test("KnowledgeBaseService delegates extraction to the worker client", async () => {
  const calls: KnowledgeBaseWorkerRequest[] = [];
  const persisted: PersistKnowledgeBaseExtractionSuccessInput[] = [];
  const expectedResponse = {
    request_id: "req_service",
    status: "ok" as const,
    data: {
      title: "Getting Started With Clippy",
      summary: "A concise summary",
      tags: ["onboarding"],
    },
  };

  const workerClient: KnowledgeBaseWorkerClient = {
    async extract(request) {
      calls.push(request);
      return expectedResponse;
    },
  };

  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess(input) {
      persisted.push(input);
    },
    async persistFailure() {
      throw new Error("not implemented");
    },
  };

  const service = new KnowledgeBaseService(workerClient, repository);

  const result = await service.extract({
    request_id: "req_service",
    source: {
      type: "text",
      content: "Knowledge base content",
    },
  });

  assert.deepEqual(calls, [
    {
      request_id: "req_service",
      source: {
        type: "text",
        content: "Knowledge base content",
      },
    },
  ]);
  assert.deepEqual(persisted, [
    {
      requestId: "req_service",
      sourceContent: "Knowledge base content",
      status: "SUCCEEDED",
      title: "Getting Started With Clippy",
      summary: "A concise summary",
      tags: ["onboarding"],
    },
  ]);
  assert.deepEqual(result, expectedResponse);
});

test("KnowledgeBaseService persists failed extraction attempts before rethrowing", async () => {
  const failures: PersistKnowledgeBaseExtractionFailureInput[] = [];
  const workerClient: KnowledgeBaseWorkerClient = {
    async extract() {
      throw new KnowledgeBaseWorkerClientError(
        "Worker extraction failed",
        "EXTRACTION_ERROR",
        "extract",
      );
    },
  };

  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess() {
      throw new Error("not implemented");
    },
    async persistFailure(input) {
      failures.push(input);
    },
  };

  const service = new KnowledgeBaseService(workerClient, repository);

  await assert.rejects(
    () =>
      service.extract({
        request_id: "req_failed",
        source: {
          type: "text",
          content: "Knowledge base content",
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseWorkerClientError);
      assert.equal(error.code, "EXTRACTION_ERROR");
      return true;
    },
  );

  assert.deepEqual(failures, [
    {
      requestId: "req_failed",
      sourceContent: "Knowledge base content",
      status: "FAILED",
    },
  ]);
});
