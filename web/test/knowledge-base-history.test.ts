import assert from "node:assert/strict";
import test from "node:test";

import type { PersistedKnowledgeBaseExtraction } from "../src/lib/knowledge-base-client.js";
import {
  buildExtractionHistoryGroups,
  createExtractionAttemptKey,
  findExtractionAttemptByKey,
} from "../src/lib/knowledge-base-history.js";

const sampleExtractions: PersistedKnowledgeBaseExtraction[] = [
  {
    requestId: "req_1",
    sourceContent: "Older source",
    status: "FAILED",
    title: "Older title",
    summary: "Older summary",
    tags: ["older"],
    createdAt: "2026-03-26T10:00:00.000Z",
  },
  {
    requestId: "req_2",
    sourceContent: "Second group source",
    status: "SUCCEEDED",
    title: "Second group title",
    summary: "Second group summary",
    tags: ["second"],
    createdAt: "2026-03-26T11:00:00.000Z",
  },
  {
    requestId: "req_1",
    sourceContent: "Latest source",
    status: "SUCCEEDED",
    title: "Latest title",
    summary: "Latest summary",
    tags: ["latest"],
    createdAt: "2026-03-26T12:00:00.000Z",
  },
];

test("buildExtractionHistoryGroups groups by request id and sorts attempts descending", () => {
  const groups = buildExtractionHistoryGroups(sampleExtractions);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].requestId, "req_1");
  assert.equal(groups[0].latestAttempt.createdAt, "2026-03-26T12:00:00.000Z");
  assert.deepEqual(
    groups[0].attempts.map((attempt) => attempt.createdAt),
    ["2026-03-26T12:00:00.000Z", "2026-03-26T10:00:00.000Z"],
  );
  assert.equal(groups[1].requestId, "req_2");
});

test("createExtractionAttemptKey returns a stable unique key per attempt", () => {
  assert.equal(
    createExtractionAttemptKey(sampleExtractions[0]),
    "req_1:2026-03-26T10:00:00.000Z",
  );
});

test("findExtractionAttemptByKey returns the exact matching attempt", () => {
  const attempt = findExtractionAttemptByKey(
    sampleExtractions,
    "req_1:2026-03-26T10:00:00.000Z",
  );

  assert.deepEqual(attempt, sampleExtractions[0]);
  assert.equal(findExtractionAttemptByKey(sampleExtractions, "missing"), null);
});
