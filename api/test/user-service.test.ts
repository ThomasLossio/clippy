import test from "node:test";
import assert from "node:assert/strict";

import { UserService } from "../src/users/user-service.js";
import type { CreateUserInput, User, UserRepository } from "../src/users/user-repository.js";

test("UserService creates a user through the repository", async () => {
  const calls: CreateUserInput[] = [];
  const createdUser: User = {
    id: "user_1",
    email: "ada@example.com",
    name: "Ada Lovelace",
  };

  const repository: UserRepository = {
    async create(input) {
      calls.push(input);
      return createdUser;
    },
    async findById() {
      return null;
    },
  };

  const service = new UserService(repository);

  const result = await service.createUser({
    email: "ada@example.com",
    name: "Ada Lovelace",
  });

  assert.deepEqual(calls, [{ email: "ada@example.com", name: "Ada Lovelace" }]);
  assert.deepEqual(result, createdUser);
});

test("UserService returns the user fetched by id", async () => {
  const repository: UserRepository = {
    async create() {
      throw new Error("not implemented");
    },
    async findById(id) {
      return {
        id,
        email: "ada@example.com",
        name: "Ada Lovelace",
      };
    },
  };

  const service = new UserService(repository);

  const result = await service.getUserById("user_1");

  assert.deepEqual(result, {
    id: "user_1",
    email: "ada@example.com",
    name: "Ada Lovelace",
  });
});
