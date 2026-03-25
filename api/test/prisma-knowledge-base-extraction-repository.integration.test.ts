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
