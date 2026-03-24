import { PrismaClient } from "@prisma/client";

import { createApp } from "./app.js";
import { readEnv } from "./env.js";
import { PrismaUserRepository } from "./users/prisma-user-repository.js";

const env = readEnv();
const prisma = new PrismaClient();
const userRepository = new PrismaUserRepository(prisma);
const app = createApp({ userRepository });

async function start() {
  await app.listen({
    host: "0.0.0.0",
    port: env.PORT,
  });
}

start().catch(async (error) => {
  app.log.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
