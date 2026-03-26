import assert from "node:assert/strict";
import test from "node:test";

import {
  extractKnowledgeBase,
  getKnowledgeBaseExtraction,
  listKnowledgeBaseExtractions,
  reprocessKnowledgeBaseExtraction,
} from "../src/lib/knowledge-base-client.js";

test("extractKnowledgeBase posts markdown content using the API contract", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const result = await extractKnowledgeBase(
    {
      content: "# Title\n\nBody text",
      requestId: "req_123",
    },
    {
      baseUrl: "http://localhost:3000",
      fetchImpl: async (url, init) => {
        capturedUrl = String(url);
        capturedInit = init;

        return new Response(
          JSON.stringify({
            request_id: "req_123",
            status: "ok",
            data: {
              title: "Title",
              summary: "Body text",
              tags: ["example"],
            },
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        );
      },
    },
  );

  assert.equal(capturedUrl, "http://localhost:3000/knowledge-base/extract");
  assert.ok(capturedInit);
  assert.equal(capturedInit.method, "POST");
  assert.deepEqual(JSON.parse(String(capturedInit.body)), {
    request_id: "req_123",
    source: {
      type: "text",
      content: "# Title\n\nBody text",
    },
  });
  assert.deepEqual(result, {
    request_id: "req_123",
    status: "ok",
    data: {
      title: "Title",
      summary: "Body text",
      tags: ["example"],
    },
  });
});

test("listKnowledgeBaseExtractions fetches persisted extraction summaries", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const result = await listKnowledgeBaseExtractions({
    baseUrl: "http://localhost:3000",
    fetchImpl: async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;

      return new Response(
        JSON.stringify([
          {
            requestId: "req_1",
            sourceContent: "First source",
            status: "SUCCEEDED",
            title: "First title",
            summary: "First summary",
            tags: ["first"],
            createdAt: "2026-03-25T12:00:00.000Z",
          },
        ]),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    },
  });

  assert.equal(capturedUrl, "http://localhost:3000/knowledge-base/extractions");
  assert.deepEqual(capturedInit, {
    cache: "no-store",
  });
  assert.deepEqual(result, [
    {
      requestId: "req_1",
      sourceContent: "First source",
      status: "SUCCEEDED",
      title: "First title",
      summary: "First summary",
      tags: ["first"],
      createdAt: "2026-03-25T12:00:00.000Z",
    },
  ]);
});

test("getKnowledgeBaseExtraction fetches persisted extraction details by request id", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const result = await getKnowledgeBaseExtraction("req_1", {
    baseUrl: "http://localhost:3000",
    fetchImpl: async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;

      return new Response(
        JSON.stringify({
          requestId: "req_1",
          sourceContent: "Detailed source",
          status: "SUCCEEDED",
          title: "Detailed title",
          summary: "Detailed summary",
          tags: ["detail"],
          createdAt: "2026-03-25T12:00:00.000Z",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    },
  });

  assert.equal(capturedUrl, "http://localhost:3000/knowledge-base/extractions/req_1");
  assert.deepEqual(capturedInit, {
    cache: "no-store",
  });
  assert.deepEqual(result, {
    requestId: "req_1",
    sourceContent: "Detailed source",
    status: "SUCCEEDED",
    title: "Detailed title",
    summary: "Detailed summary",
    tags: ["detail"],
    createdAt: "2026-03-25T12:00:00.000Z",
  });
});

test("reprocessKnowledgeBaseExtraction posts to the reprocess endpoint", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const result = await reprocessKnowledgeBaseExtraction("req_1", {
    baseUrl: "http://localhost:3000",
    fetchImpl: async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;

      return new Response(
        JSON.stringify({
          request_id: "req_1",
          status: "ok",
          data: {
            title: "Updated title",
            summary: "Updated summary",
            tags: ["updated"],
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    },
  });

  assert.equal(
    capturedUrl,
    "http://localhost:3000/knowledge-base/extractions/req_1/reprocess",
  );
  assert.ok(capturedInit);
  assert.equal(capturedInit.method, "POST");
  assert.deepEqual(result, {
    request_id: "req_1",
    status: "ok",
    data: {
      title: "Updated title",
      summary: "Updated summary",
      tags: ["updated"],
    },
  });
});
