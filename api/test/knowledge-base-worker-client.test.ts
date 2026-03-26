import test from "node:test";
import assert from "node:assert/strict";

import {
  KnowledgeBaseWorkerClientError,
  PythonKnowledgeBaseWorkerClient,
  type WorkerProcessResult,
} from "../src/knowledge-base/knowledge-base-worker-client.js";

test("PythonKnowledgeBaseWorkerClient returns structured knowledge-base output", async () => {
  const logs: Array<Record<string, unknown>> = [];
  const client = new PythonKnowledgeBaseWorkerClient({
    logger: {
      info(payload) {
        logs.push(payload);
      },
      error(payload) {
        logs.push(payload);
      },
    },
  });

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
  assert.deepEqual(logs, [
    {
      event: "knowledge_base_worker_execution_started",
      request_id: "req_success",
      timeout_ms: 5000,
    },
  ]);
});

test("PythonKnowledgeBaseWorkerClient preserves UTF-8 characters from worker output", async () => {
  const client = new PythonKnowledgeBaseWorkerClient({
    logger: {
      info() {},
      error() {},
    },
  });

  const result = await client.extract({
    request_id: "req_utf8",
    source: {
      type: "text",
      content: [
        "Como organizar conhecimento em equipes",
        "",
        "Equipes de tecnologia frequentemente acumulam conhecimento em diferentes ferramentas e formatos, o que dificulta a reutilização de informações.",
        "Uma abordagem eficiente é estruturar conteúdos em formato padronizado, com títulos claros, resumos objetivos e tags relevantes.",
        "",
        "Tags: conhecimento, documentação, produtividade",
      ].join("\n"),
    },
  });

  assert.deepEqual(result, {
    request_id: "req_utf8",
    status: "ok",
    data: {
      title: "Como organizar conhecimento em equipes",
      summary:
        "Equipes de tecnologia frequentemente acumulam conhecimento em diferentes ferramentas e formatos, o que dificulta a reutilização de informações. Uma abordagem eficiente é estruturar conteúdos em formato padronizado, com títulos claros, resumos objetivos e tags relevantes.",
      tags: ["conhecimento", "documentação", "produtividade"],
    },
  });
});

test("PythonKnowledgeBaseWorkerClient surfaces structured worker errors", async () => {
  const client = new PythonKnowledgeBaseWorkerClient({
    logger: {
      info() {},
      error() {},
    },
  });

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
    logger: {
      info() {},
      error() {},
    },
    runProcess(): WorkerProcessResult {
      return {
        status: 0,
        signal: null,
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

test("PythonKnowledgeBaseWorkerClient surfaces worker timeouts as structured errors", async () => {
  const logs: Array<Record<string, unknown>> = [];
  const client = new PythonKnowledgeBaseWorkerClient({
    timeoutMs: 50,
    logger: {
      info() {},
      error(payload) {
        logs.push(payload);
      },
    },
    runProcess(): WorkerProcessResult {
      return {
        status: null,
        signal: "SIGTERM",
        stdout: "",
        stderr: "worker timed out after waiting on extraction",
      };
    },
  });

  await assert.rejects(
    () =>
      client.extract({
        request_id: "req_timeout",
        source: {
          type: "text",
          content: "Sensitive document content that should not appear in logs",
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseWorkerClientError);
      assert.equal(error.code, "WORKER_TIMEOUT");
      assert.equal(error.stage, "process");
      assert.equal(error.message, "Worker process timed out");
      return true;
    },
  );

  assert.deepEqual(logs, [
    {
      event: "knowledge_base_worker_timeout",
      request_id: "req_timeout",
      timeout_ms: 50,
      stderr: "worker timed out after waiting on extraction",
    },
  ]);
});

test("PythonKnowledgeBaseWorkerClient captures stderr when the worker process fails", async () => {
  const logs: Array<Record<string, unknown>> = [];
  const client = new PythonKnowledgeBaseWorkerClient({
    logger: {
      info() {},
      error(payload) {
        logs.push(payload);
      },
    },
    runProcess(): WorkerProcessResult {
      return {
        status: 1,
        signal: null,
        stdout: "",
        stderr: "Traceback: worker process crashed",
      };
    },
  });

  await assert.rejects(
    () =>
      client.extract({
        request_id: "req_failure",
        source: {
          type: "text",
          content: "Sensitive document content that should not appear in logs",
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseWorkerClientError);
      assert.equal(error.code, "WORKER_PROCESS_ERROR");
      assert.equal(error.stage, "process");
      assert.equal(error.message, "Worker process failed");
      return true;
    },
  );

  assert.deepEqual(logs, [
    {
      event: "knowledge_base_worker_failure",
      request_id: "req_failure",
      status: 1,
      stderr: "Traceback: worker process crashed",
    },
  ]);
});
