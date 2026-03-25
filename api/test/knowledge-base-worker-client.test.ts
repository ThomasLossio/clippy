import test from "node:test";
import assert from "node:assert/strict";

import {
  KnowledgeBaseWorkerClientError,
  PythonKnowledgeBaseWorkerClient,
  type WorkerProcessResult,
} from "../src/knowledge-base/knowledge-base-worker-client.js";

test("PythonKnowledgeBaseWorkerClient returns structured knowledge-base output", async () => {
  const client = new PythonKnowledgeBaseWorkerClient();

  const result = await client.extract({
    request_id: "req_success",
    source: {
      type: "text",
      content: [
        "Getting Started With Clippy",
        "",
        "Clippy helps teams organize reusable knowledge into concise, searchable entries.",
        "It favors deterministic processing so that small changes stay easy to review.",
        "",
        "Tags: onboarding, knowledge-base, internal-tools",
      ].join("\n"),
    },
    options: {
      language: "en",
      max_tags: 10,
    },
  });

  assert.deepEqual(result, {
    request_id: "req_success",
    status: "ok",
    data: {
      title: "Getting Started With Clippy",
      summary:
        "Clippy helps teams organize reusable knowledge into concise, searchable entries. It favors deterministic processing so that small changes stay easy to review.",
      tags: ["onboarding", "knowledge-base", "internal-tools"],
    },
  });
});

test("PythonKnowledgeBaseWorkerClient surfaces structured worker errors", async () => {
  const client = new PythonKnowledgeBaseWorkerClient();

  await assert.rejects(
    () =>
      client.extract({
        request_id: "req_error",
        source: {
          type: "text",
          content: "Only a title",
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseWorkerClientError);
      assert.equal(error.code, "EXTRACTION_ERROR");
      assert.equal(error.stage, "extract");
      assert.equal(error.message, "Worker extraction failed");
      return true;
    },
  );
});

test("PythonKnowledgeBaseWorkerClient rejects malformed worker responses", async () => {
  const client = new PythonKnowledgeBaseWorkerClient({
    runProcess(): WorkerProcessResult {
      return {
        status: 0,
        stdout: "{\"status\":\"ok\"}",
        stderr: "",
      };
    },
  });

  await assert.rejects(
    () =>
      client.extract({
        request_id: "req_bad_response",
        source: {
          type: "text",
          content: "ignored",
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseWorkerClientError);
      assert.equal(error.code, "INVALID_WORKER_RESPONSE");
      assert.equal(error.message, "Worker response did not match the contract");
      return true;
    },
  );
});
