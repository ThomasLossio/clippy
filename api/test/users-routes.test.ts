import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import { createApp } from "../src/app.js";
import {
  DuplicateUserEmailError,
  UserNotFoundError,
} from "../src/users/user-errors.js";
import type { UserRepository } from "../src/users/user-repository.js";

function createRepository(): UserRepository {
  const users = new Map<string, { id: string; email: string; name: string }>();
  let nextId = 1;

  return {
    async create(input) {
      for (const user of users.values()) {
        if (user.email === input.email) {
          throw new DuplicateUserEmailError(input.email);
        }
      }

      const user = {
        id: `user_${nextId++}`,
        email: input.email,
        name: input.name,
      };
      users.set(user.id, user);
      return user;
    },
    async findById(id) {
      return users.get(id) ?? null;
    },
  };
}

test("POST /users creates a user", async () => {
  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "POST",
    url: "/users",
    payload: {
      email: "ada@example.com",
      name: "Ada Lovelace",
    },
  });

  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.json(), {
    id: "user_1",
    email: "ada@example.com",
    name: "Ada Lovelace",
  });
});

test("POST /users rejects invalid input", async () => {
  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "POST",
    url: "/users",
    payload: {
      email: "invalid-email",
      name: "",
    },
  });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.json(), {
    message: "Validation failed",
  });
});

test("POST /users returns 409 when the email already exists", async () => {
  const app = createApp({ userRepository: createRepository() });

  await app.inject({
    method: "POST",
    url: "/users",
    payload: {
      email: "ada@example.com",
      name: "Ada Lovelace",
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/users",
    payload: {
      email: "ada@example.com",
      name: "Ada Lovelace",
    },
  });

  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.json(), {
    message: "User email already exists",
  });
});

test("global error handler maps domain errors to 409 responses", async () => {
  const app = createApp({ userRepository: createRepository() });

  app.get("/domain-error", async () => {
    throw new DuplicateUserEmailError("ada@example.com");
  });

  const response = await app.inject({
    method: "GET",
    url: "/domain-error",
  });

  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.json(), {
    message: "User email already exists",
  });
});

test("GET /users/:id returns the user when it exists", async () => {
  const repository = createRepository();
  const app = createApp({ userRepository: repository });

  const createResponse = await app.inject({
    method: "POST",
    url: "/users",
    payload: {
      email: "ada@example.com",
      name: "Ada Lovelace",
    },
  });

  const createdUser = createResponse.json();

  const response = await app.inject({
    method: "GET",
    url: `/users/${createdUser.id}`,
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), createdUser);
});

test("GET /users/:id returns 404 when the user does not exist", async () => {
  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "GET",
    url: "/users/user_missing",
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), {
    message: "User not found",
  });
});

test("GET /users/:id rejects invalid params through the global error handler", async () => {
  const app = createApp({ userRepository: createRepository() });

  const response = await app.inject({
    method: "GET",
    url: "/users/",
  });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.json(), {
    message: "Validation failed",
  });
});

test("global error handler maps user not found errors to 404 responses", async () => {
  const app = createApp({ userRepository: createRepository() });

  app.get("/domain-not-found", async () => {
    throw new UserNotFoundError("user_missing");
  });

  const response = await app.inject({
    method: "GET",
    url: "/domain-not-found",
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), {
    message: "User not found",
  });
});

test("global error handler maps zod errors to 400 responses", async () => {
  const app = createApp({ userRepository: createRepository() });

  app.post("/zod-error", async () => {
    z.object({
      email: z.string().email(),
    }).parse({
      email: "invalid-email",
    });
  });

  const response = await app.inject({
    method: "POST",
    url: "/zod-error",
  });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.json(), {
    message: "Validation failed",
  });
});
