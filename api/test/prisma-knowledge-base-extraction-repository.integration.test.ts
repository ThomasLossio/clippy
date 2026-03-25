import test from "node:test";
import assert from "node:assert/strict";

import { PrismaClient } from "@prisma/client";

import {
  PrismaKnowledgeBaseExtractionRepository,
  type PersistKnowledgeBaseExtractionFailureInput,
  type PersistKnowledgeBaseExtractionSuccessInput,
} from "../src/knowledge-base/prisma-knowledge-base-extraction-repository.js";

const prisma = new PrismaClient();
const repository = new PrismaKnowledgeBaseExtractionRepository(prisma);

test.before(async () => {
  await prisma.$connect();
});

test.after(async () => {
  await prisma.$disconnect();
});

test.beforeEach(async () => {
  await prisma.knowledgeBaseExtraction.deleteMany();
});

test("PrismaKnowledgeBaseExtractionRepository persists successful extraction results", async () => {
  const input: PersistKnowledgeBaseExtractionSuccessInput = {
    requestId: "req_success",
    sourceContent: "Knowledge base content",
    status: "SUCCEEDED",
    title: "Getting Started With Clippy",
    summary: "A concise summary",
    tags: ["onboarding", "knowledge-base"],
  };

  await repository.persistSuccess(input);

  const records = await prisma.knowledgeBaseExtraction.findMany();

  assert.equal(records.length, 1);
  assert.equal(records[0]?.requestId, "req_success");
  assert.equal(records[0]?.sourceContent, "Knowledge base content");
  assert.equal(records[0]?.status, "SUCCEEDED");
  assert.equal(records[0]?.title, "Getting Started With Clippy");
  assert.equal(records[0]?.summary, "A concise summary");
  assert.deepEqual(records[0]?.tags, ["onboarding", "knowledge-base"]);
  assert.ok(records[0]?.createdAt instanceof Date);
});

test("PrismaKnowledgeBaseExtractionRepository persists failed extraction attempts", async () => {
  const input: PersistKnowledgeBaseExtractionFailureInput = {
    requestId: "req_failed",
    sourceContent: "Knowledge base content",
    status: "FAILED",
  };

  await repository.persistFailure(input);

  const records = await prisma.knowledgeBaseExtraction.findMany();

  assert.equal(records.length, 1);
  assert.equal(records[0]?.requestId, "req_failed");
  assert.equal(records[0]?.sourceContent, "Knowledge base content");
  assert.equal(records[0]?.status, "FAILED");
  assert.equal(records[0]?.title, null);
  assert.equal(records[0]?.summary, null);
  assert.deepEqual(records[0]?.tags, []);
  assert.ok(records[0]?.createdAt instanceof Date);
});

test("PrismaKnowledgeBaseExtractionRepository reads a persisted extraction by request id", async () => {
  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_lookup",
      sourceContent: "Knowledge base content",
      status: "SUCCEEDED",
      title: "Getting Started With Clippy",
      summary: "A concise summary",
      tags: ["onboarding"],
    },
  });

  const record = await repository.findByRequestId("req_lookup");

  assert.deepEqual(record, {
    requestId: "req_lookup",
    sourceContent: "Knowledge base content",
    status: "SUCCEEDED",
    title: "Getting Started With Clippy",
    summary: "A concise summary",
    tags: ["onboarding"],
    createdAt: record?.createdAt,
  });
  assert.ok(record?.createdAt instanceof Date);
});

test("PrismaKnowledgeBaseExtractionRepository lists persisted extractions ordered by creation date descending", async () => {
  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_first",
      sourceContent: "First content",
      status: "FAILED",
      tags: [],
    },
  });

  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_second",
      sourceContent: "Second content",
      status: "SUCCEEDED",
      title: "Second title",
      summary: "Second summary",
      tags: ["second"],
    },
  });

  const records = await repository.findMany();

  assert.equal(records.length, 2);
  assert.equal(records[0]?.requestId, "req_second");
  assert.equal(records[1]?.requestId, "req_first");
});

test("PrismaKnowledgeBaseExtractionRepository applies pagination and status filters when listing extractions", async () => {
  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_failed_oldest",
      sourceContent: "Oldest failed content",
      status: "FAILED",
      tags: [],
    },
  });

  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_succeeded_middle",
      sourceContent: "Succeeded content",
      status: "SUCCEEDED",
      title: "Succeeded title",
      summary: "Succeeded summary",
      tags: ["succeeded"],
    },
  });

  await prisma.knowledgeBaseExtraction.create({
    data: {
      requestId: "req_failed_newest",
      sourceContent: "Newest failed content",
      status: "FAILED",
      tags: [],
    },
  });

  const records = await repository.findMany({
    limit: 1,
    offset: 0,
    status: "FAILED",
  });

  assert.equal(records.length, 1);
  assert.equal(records[0]?.requestId, "req_failed_newest");
  assert.equal(records[0]?.status, "FAILED");
});
