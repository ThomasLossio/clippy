import assert from "node:assert/strict";
import test from "node:test";

import { extractKnowledgeBase } from "../src/lib/knowledge-base-client.js";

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
