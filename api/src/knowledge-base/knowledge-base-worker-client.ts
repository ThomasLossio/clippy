import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const workerRequestSchema = z.object({
  request_id: z.string().min(1),
  source: z.object({
    type: z.literal("text"),
    content: z.string().min(1),
  }),
  options: z
    .object({
      language: z.string().min(1).optional(),
      max_tags: z.number().int().positive().optional(),
    })
    .optional(),
});

const workerSuccessResponseSchema = z.object({
  request_id: z.string().min(1),
  status: z.literal("ok"),
  data: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    tags: z.array(z.string().min(1)).min(1),
  }),
});

const workerErrorResponseSchema = z.object({
  request_id: z.string().min(1),
  status: z.literal("error"),
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    stage: z.enum(["load", "normalize", "extract", "validate", "output", "process"]),
  }),
});

const workerResponseSchema = z.union([
  workerSuccessResponseSchema,
  workerErrorResponseSchema,
]);

export type KnowledgeBaseWorkerRequest = z.infer<typeof workerRequestSchema>;
export type KnowledgeBaseWorkerSuccessResponse = z.infer<typeof workerSuccessResponseSchema>;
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
    public readonly stage: z.infer<typeof workerErrorResponseSchema>["error"]["stage"],
  ) {
    super(message);
    this.name = "KnowledgeBaseWorkerClientError";
  }
}

export class PythonKnowledgeBaseWorkerClient {
  private readonly runProcess: WorkerProcessRunner;

  constructor(options: PythonKnowledgeBaseWorkerClientOptions = {}) {
    this.runProcess = options.runProcess ?? runWorkerProcess;
  }

  async extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
    const payload = workerRequestSchema.parse(request);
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

    const response = workerResponseSchema.safeParse(parsedResponse);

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
