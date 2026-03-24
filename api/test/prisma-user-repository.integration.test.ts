import test from "node:test";
import assert from "node:assert/strict";

import { PrismaClient } from "@prisma/client";

import { DuplicateUserEmailError } from "../src/users/user-errors.js";
import { PrismaUserRepository } from "../src/users/prisma-user-repository.js";

const prisma = new PrismaClient();
const repository = new PrismaUserRepository(prisma);

test.before(async () => {
  await prisma.$connect();
});

test.after(async () => {
  await prisma.$disconnect();
});

test.beforeEach(async () => {
  await prisma.user.deleteMany();
});

test("PrismaUserRepository throws DuplicateUserEmailError for duplicate emails", async () => {
  await repository.create({
    email: "ada@example.com",
    name: "Ada Lovelace",
  });

  await assert.rejects(
    () =>
      repository.create({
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
