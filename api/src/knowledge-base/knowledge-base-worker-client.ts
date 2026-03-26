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
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
};

type WorkerProcessRunner = (input: string, timeoutMs: number) => WorkerProcessResult;
type KnowledgeBaseWorkerLogger = {
  info(payload: Record<string, unknown>): void;
  error(payload: Record<string, unknown>): void;
};
type PythonKnowledgeBaseWorkerClientOptions = {
  runProcess?: WorkerProcessRunner;
  timeoutMs?: number;
  logger?: KnowledgeBaseWorkerLogger;
};

const DEFAULT_TIMEOUT_MS = 5_000;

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
  private readonly timeoutMs: number;
  private readonly logger: KnowledgeBaseWorkerLogger;

  constructor(options: PythonKnowledgeBaseWorkerClientOptions = {}) {
    this.runProcess = options.runProcess ?? runWorkerProcess;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.logger = options.logger ?? console;
  }

  async extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
    const payload = knowledgeBaseWorkerRequestSchema.parse(request);

    this.logger.info({
      event: "knowledge_base_worker_execution_started",
      request_id: payload.request_id,
      timeout_ms: this.timeoutMs,
    });

    const result = this.runProcess(JSON.stringify(payload), this.timeoutMs);

    if (result.signal === "SIGTERM" && result.status === null) {
      this.logger.error({
        event: "knowledge_base_worker_timeout",
        request_id: payload.request_id,
        timeout_ms: this.timeoutMs,
        stderr: sanitizeStderr(result.stderr),
      });

      throw new KnowledgeBaseWorkerClientError(
        "Worker process timed out",
        "WORKER_TIMEOUT",
        "process",
      );
    }

    if (result.status !== 0) {
      this.logger.error({
        event: "knowledge_base_worker_failure",
        request_id: payload.request_id,
        status: result.status,
        stderr: sanitizeStderr(result.stderr),
      });

      throw new KnowledgeBaseWorkerClientError(
        "Worker process failed",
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

function runWorkerProcess(input: string, timeoutMs: number): WorkerProcessResult {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDirectory = path.dirname(currentFilePath);
  const repositoryRoot = path.resolve(currentDirectory, "..", "..", "..");

  const result = spawnSync("python", ["-X", "utf8", "-m", "worker.knowledge_base.cli"], {
    cwd: repositoryRoot,
    encoding: "utf-8",
    input,
    timeout: timeoutMs,
    env: {
      ...process.env,
      PYTHONIOENCODING: "utf-8",
      PYTHONUTF8: "1",
    },
  });

  return {
    status: result.status,
    signal: result.signal,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function sanitizeStderr(stderr: string): string {
  return stderr.trim().slice(0, 500);
}
