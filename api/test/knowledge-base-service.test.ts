import test from "node:test";
import assert from "node:assert/strict";

import { KnowledgeBaseService } from "../src/knowledge-base/knowledge-base-service.js";
import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
} from "../src/knowledge-base/knowledge-base-worker-client.js";

test("KnowledgeBaseService delegates extraction to the worker client", async () => {
  const calls: KnowledgeBaseWorkerRequest[] = [];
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

  const service = new KnowledgeBaseService(workerClient);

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
  assert.deepEqual(result, expectedResponse);
});
