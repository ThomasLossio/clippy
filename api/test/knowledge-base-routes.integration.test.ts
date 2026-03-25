import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

test("POST /knowledge-base/extract returns the real worker response for a fixture payload", async () => {
  const fixturesDirectory = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "fixtures",
  );
  const requestPayload = JSON.parse(
    await readFile(path.join(fixturesDirectory, "knowledge-base-extract.request.json"), "utf-8"),
  );
  const expectedResponse = JSON.parse(
    await readFile(path.join(fixturesDirectory, "knowledge-base-extract.response.json"), "utf-8"),
  );

  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "POST",
    url: "/knowledge-base/extract",
    payload: requestPayload,
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), expectedResponse);
});
