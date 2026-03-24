import test from "node:test";
import assert from "node:assert/strict";

import { DuplicateUserEmailError } from "../src/users/user-errors.js";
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

test("UserService surfaces duplicate email as a business conflict", async () => {
  const repository: UserRepository = {
    async create() {
      throw new DuplicateUserEmailError("ada@example.com");
    },
    async findById() {
      return null;
    },
  };

  const service = new UserService(repository);

  await assert.rejects(
    () =>
      service.createUser({
        email: "ada@example.com",
        name: "Ada Lovelace",
      }),
    (error: unknown) => {
      assert.ok(error instanceof DuplicateUserEmailError);
      assert.equal(error.message, "User email already exists");
      return true;
    },
  );
});
