import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import {
  knowledgeBaseWorkerErrorResponseSchema,
  knowledgeBaseWorkerRequestSchema,
  knowledgeBaseWorkerResponseSchema,
  type KnowledgeBaseWorkerRequest,
  type KnowledgeBaseWorkerSuccessResponse,
} from "./knowledge-base-contract.js";

export type WorkerProcessResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

type WorkerProcessRunner = (input: string) => WorkerProcessResult;
type PythonKnowledgeBaseWorkerClientOptions = {
  runProcess?: WorkerProcessRunner;
};

export class KnowledgeBaseWorkerClientError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly stage: z.infer<typeof knowledgeBaseWorkerErrorResponseSchema>["error"]["stage"],
  ) {
    super(message);
    this.name = "KnowledgeBaseWorkerClientError";
  }
}

export interface KnowledgeBaseWorkerClient {
  extract(request: KnowledgeBaseWorkerRequest): Promise<KnowledgeBaseWorkerSuccessResponse>;
}

export class PythonKnowledgeBaseWorkerClient implements KnowledgeBaseWorkerClient {
  private readonly runProcess: WorkerProcessRunner;

  constructor(options: PythonKnowledgeBaseWorkerClientOptions = {}) {
    this.runProcess = options.runProcess ?? runWorkerProcess;
  }

  async extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
    const payload = knowledgeBaseWorkerRequestSchema.parse(request);
    const result = this.runProcess(JSON.stringify(payload));

    if (result.status !== 0) {
      throw new KnowledgeBaseWorkerClientError(
        result.stderr.trim() || "Worker process failed",
        "WORKER_PROCESS_ERROR",
        "process",
      );
    }

    let parsedResponse: unknown;

    try {
      parsedResponse = JSON.parse(result.stdout);
    } catch {
      throw new KnowledgeBaseWorkerClientError(
        "Worker response did not match the contract",
        "INVALID_WORKER_RESPONSE",
        "process",
      );
    }

    const response = knowledgeBaseWorkerResponseSchema.safeParse(parsedResponse);

    if (!response.success) {
      throw new KnowledgeBaseWorkerClientError(
        "Worker response did not match the contract",
        "INVALID_WORKER_RESPONSE",
        "process",
      );
    }

    if (response.data.status === "error") {
      throw new KnowledgeBaseWorkerClientError(
        response.data.error.message,
        response.data.error.code,
        response.data.error.stage,
      );
    }

    return response.data;
  }
}

function runWorkerProcess(input: string): WorkerProcessResult {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDirectory = path.dirname(currentFilePath);
  const repositoryRoot = path.resolve(currentDirectory, "..", "..", "..");

  const result = spawnSync("python", ["-m", "worker.knowledge_base.cli"], {
    cwd: repositoryRoot,
    encoding: "utf-8",
    input,
  });

  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}
