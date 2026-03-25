import test from "node:test";
import assert from "node:assert/strict";

import { KnowledgeBaseExtractionNotFoundError } from "../src/knowledge-base/knowledge-base-errors.js";
import { KnowledgeBaseWorkerClientError } from "../src/knowledge-base/knowledge-base-worker-client.js";
import type {
  KnowledgeBaseExtractionRecord,
  KnowledgeBaseExtractionRepository,
  ListKnowledgeBaseExtractionsQuery,
  PersistKnowledgeBaseExtractionFailureInput,
  PersistKnowledgeBaseExtractionSuccessInput,
} from "../src/knowledge-base/knowledge-base-extraction-repository.js";
import { KnowledgeBaseService } from "../src/knowledge-base/knowledge-base-service.js";
import type {
  KnowledgeBaseServiceLogger,
} from "../src/knowledge-base/knowledge-base-service.js";
import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
} from "../src/knowledge-base/knowledge-base-worker-client.js";

test("KnowledgeBaseService delegates extraction to the worker client", async () => {
  const calls: KnowledgeBaseWorkerRequest[] = [];
  const persisted: PersistKnowledgeBaseExtractionSuccessInput[] = [];
  const logs: Array<Record<string, unknown>> = [];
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
    async findByRequestId() {
      return null;
    },
    async findMany() {
      return [];
    },
  };

  const logger: KnowledgeBaseServiceLogger = {
    info(payload) {
      logs.push(payload);
    },
    error(payload) {
      logs.push(payload);
    },
  };

  const service = new KnowledgeBaseService(workerClient, repository, logger);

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
  assert.deepEqual(logs, [
    {
      event: "knowledge_base_extraction_started",
      request_id: "req_service",
    },
    {
      event: "knowledge_base_extraction_succeeded",
      request_id: "req_service",
      status: "SUCCEEDED",
    },
  ]);
  assert.deepEqual(result, expectedResponse);
});

test("KnowledgeBaseService persists failed extraction attempts before rethrowing", async () => {
  const failures: PersistKnowledgeBaseExtractionFailureInput[] = [];
  const logs: Array<Record<string, unknown>> = [];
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
    async findByRequestId() {
      return null;
    },
    async findMany() {
      return [];
    },
  };

  const logger: KnowledgeBaseServiceLogger = {
    info(payload) {
      logs.push(payload);
    },
    error(payload) {
      logs.push(payload);
    },
  };

  const service = new KnowledgeBaseService(workerClient, repository, logger);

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
  assert.deepEqual(logs, [
    {
      event: "knowledge_base_extraction_started",
      request_id: "req_failed",
    },
    {
      event: "knowledge_base_extraction_failed",
      request_id: "req_failed",
      error_code: "EXTRACTION_ERROR",
    },
  ]);
});

test("KnowledgeBaseService returns a persisted extraction by request id", async () => {
  const expectedRecord: KnowledgeBaseExtractionRecord = {
    requestId: "req_read",
    sourceContent: "Knowledge base content",
    status: "SUCCEEDED",
    title: "Getting Started With Clippy",
    summary: "A concise summary",
    tags: ["onboarding"],
    createdAt: new Date("2026-03-24T00:00:00.000Z"),
  };

  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess() {
      throw new Error("not implemented");
    },
    async persistFailure() {
      throw new Error("not implemented");
    },
    async findByRequestId() {
      return expectedRecord;
    },
    async findMany() {
      return [];
    },
  };

  const service = new KnowledgeBaseService(
    { extract: async () => { throw new Error("not implemented"); } },
    repository,
  );

  const result = await service.getExtractionByRequestId("req_read");

  assert.deepEqual(result, expectedRecord);
});

test("KnowledgeBaseService throws when a persisted extraction does not exist", async () => {
  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess() {
      throw new Error("not implemented");
    },
    async persistFailure() {
      throw new Error("not implemented");
    },
    async findByRequestId() {
      return null;
    },
    async findMany() {
      return [];
    },
  };

  const service = new KnowledgeBaseService(
    { extract: async () => { throw new Error("not implemented"); } },
    repository,
  );

  await assert.rejects(
    () => service.getExtractionByRequestId("req_missing"),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseExtractionNotFoundError);
      assert.equal(error.requestId, "req_missing");
      return true;
    },
  );
});

test("KnowledgeBaseService lists persisted extractions", async () => {
  const expectedRecords: KnowledgeBaseExtractionRecord[] = [
    {
      requestId: "req_one",
      sourceContent: "One",
      status: "SUCCEEDED",
      title: "Title One",
      summary: "Summary One",
      tags: ["one"],
      createdAt: new Date("2026-03-24T00:00:00.000Z"),
    },
    {
      requestId: "req_two",
      sourceContent: "Two",
      status: "FAILED",
      title: null,
      summary: null,
      tags: [],
      createdAt: new Date("2026-03-24T01:00:00.000Z"),
    },
  ];
  const queries: ListKnowledgeBaseExtractionsQuery[] = [];

  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess() {
      throw new Error("not implemented");
    },
    async persistFailure() {
      throw new Error("not implemented");
    },
    async findByRequestId() {
      return null;
    },
    async findMany(query) {
      queries.push(query);
      return expectedRecords;
    },
  };

  const service = new KnowledgeBaseService(
    { extract: async () => { throw new Error("not implemented"); } },
    repository,
  );

  const result = await service.listExtractions({
    limit: 10,
    offset: 5,
    status: "FAILED",
  });

  assert.deepEqual(queries, [
    {
      limit: 10,
      offset: 5,
      status: "FAILED",
    },
  ]);
  assert.deepEqual(result, expectedRecords);
});

test("KnowledgeBaseService reprocesses an existing extraction using the stored source content", async () => {
  const calls: KnowledgeBaseWorkerRequest[] = [];
  const persisted: PersistKnowledgeBaseExtractionSuccessInput[] = [];
  const existingRecord: KnowledgeBaseExtractionRecord = {
    requestId: "req_reprocess",
    sourceContent: "Stored source content",
    status: "FAILED",
    title: null,
    summary: null,
    tags: [],
    createdAt: new Date("2026-03-24T00:00:00.000Z"),
  };
  const expectedResponse = {
    request_id: "req_reprocess",
    status: "ok" as const,
    data: {
      title: "Reprocessed title",
      summary: "Reprocessed summary",
      tags: ["reprocessed"],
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
    async findByRequestId() {
      return existingRecord;
    },
    async findMany() {
      return [];
    },
  };

  const service = new KnowledgeBaseService(
    workerClient,
    repository,
    { info() {}, error() {} },
  );

  const result = await service.reprocessExtraction("req_reprocess");

  assert.deepEqual(calls, [
    {
      request_id: "req_reprocess",
      source: {
        type: "text",
        content: "Stored source content",
      },
    },
  ]);
  assert.deepEqual(persisted, [
    {
      requestId: "req_reprocess",
      sourceContent: "Stored source content",
      status: "SUCCEEDED",
      title: "Reprocessed title",
      summary: "Reprocessed summary",
      tags: ["reprocessed"],
    },
  ]);
  assert.deepEqual(result, expectedResponse);
});

test("KnowledgeBaseService reprocess throws when the existing extraction does not exist", async () => {
  const repository: KnowledgeBaseExtractionRepository = {
    async persistSuccess() {
      throw new Error("not implemented");
    },
    async persistFailure() {
      throw new Error("not implemented");
    },
    async findByRequestId() {
      return null;
    },
    async findMany() {
      return [];
    },
  };

  const service = new KnowledgeBaseService(
    { extract: async () => { throw new Error("not implemented"); } },
    repository,
    { info() {}, error() {} },
  );

  await assert.rejects(
    () => service.reprocessExtraction("req_missing"),
    (error: unknown) => {
      assert.ok(error instanceof KnowledgeBaseExtractionNotFoundError);
      assert.equal(error.requestId, "req_missing");
      return true;
    },
  );
});
