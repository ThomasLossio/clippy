import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";
import type { UserRepository } from "../src/users/user-repository.js";

function createRepository(): UserRepository {
  return {
    async create(input) {
      return {
        id: "user_1",
        email: input.email,
        name: input.name,
      };
    },
    async findById() {
      return null;
    },
  };
}

test("OpenAPI spec documents the knowledge-base endpoints", async () => {
  const app = await createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "GET",
    url: "/documentation/json",
  });

  assert.equal(response.statusCode, 200);

  const document = response.json();
  const extractionByIdPath =
    document.paths["/knowledge-base/extractions/{requestId}"] ??
    document.paths["/knowledge-base/extractions/:requestId"];
  const reprocessPath =
    document.paths["/knowledge-base/extractions/{requestId}/reprocess"] ??
    document.paths["/knowledge-base/extractions/:requestId/reprocess"];

  assert.equal(document.openapi, "3.0.3");
  assert.ok(document.paths["/knowledge-base/extract"]);
  assert.ok(document.paths["/knowledge-base/extract"].post.requestBody);
  assert.ok(document.paths["/knowledge-base/extract"].post.responses["200"]);

  assert.ok(document.paths["/knowledge-base/extractions"]);
  assert.ok(document.paths["/knowledge-base/extractions"].get.parameters);
  assert.ok(document.paths["/knowledge-base/extractions"].get.responses["200"]);

  assert.ok(extractionByIdPath);
  assert.ok(extractionByIdPath.get.parameters);
  assert.ok(extractionByIdPath.get.responses["200"]);

  assert.ok(reprocessPath);
  assert.ok(reprocessPath.post.parameters);
  assert.ok(reprocessPath.post.responses["200"]);
});
