import { KnowledgeBaseExtractionNotFoundError } from "./knowledge-base-errors.js";
import { KnowledgeBaseWorkerClientError } from "./knowledge-base-worker-client.js";
import type {
  ListKnowledgeBaseExtractionsQuery,
  KnowledgeBaseExtractionRepository,
  KnowledgeBaseExtractionRecord,
} from "./knowledge-base-extraction-repository.js";
import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
  KnowledgeBaseWorkerSuccessResponse,
} from "./knowledge-base-worker-client.js";

export type KnowledgeBaseServiceLogger = {
  info(payload: Record<string, unknown>): void;
  error(payload: Record<string, unknown>): void;
};

export class KnowledgeBaseService {
  constructor(
    private readonly workerClient: KnowledgeBaseWorkerClient,
    private readonly extractionRepository: KnowledgeBaseExtractionRepository,
    private readonly logger: KnowledgeBaseServiceLogger = console,
  ) {}

  async extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
    this.logger.info({
      event: "knowledge_base_extraction_started",
      request_id: request.request_id,
    });

    try {
      const result = await this.workerClient.extract(request);

      await this.extractionRepository.persistSuccess({
        requestId: request.request_id,
        sourceContent: request.source.content,
        status: "SUCCEEDED",
        title: result.data.title,
        summary: result.data.summary,
        tags: result.data.tags,
      });

      this.logger.info({
        event: "knowledge_base_extraction_succeeded",
        request_id: request.request_id,
        status: "SUCCEEDED",
      });

      return result;
    } catch (error) {
      await this.extractionRepository.persistFailure({
        requestId: request.request_id,
        sourceContent: request.source.content,
        status: "FAILED",
      });

      this.logger.error({
        event: "knowledge_base_extraction_failed",
        request_id: request.request_id,
        error_code: getKnowledgeBaseErrorCode(error),
      });

      throw error;
    }
  }

  async getExtractionByRequestId(requestId: string): Promise<KnowledgeBaseExtractionRecord> {
    const extraction = await this.extractionRepository.findByRequestId(requestId);

    if (!extraction) {
      throw new KnowledgeBaseExtractionNotFoundError(requestId);
    }

    return extraction;
  }

  async reprocessExtraction(requestId: string): Promise<KnowledgeBaseWorkerSuccessResponse> {
    const extraction = await this.getExtractionByRequestId(requestId);

    return this.extract({
      request_id: extraction.requestId,
      source: {
        type: "text",
        content: extraction.sourceContent,
      },
    });
  }

  listExtractions(
    query: ListKnowledgeBaseExtractionsQuery = {},
  ): Promise<KnowledgeBaseExtractionRecord[]> {
    return this.extractionRepository.findMany(query);
  }
}

function getKnowledgeBaseErrorCode(error: unknown): string {
  if (error instanceof KnowledgeBaseWorkerClientError) {
    return error.code;
  }

  return "UNKNOWN_ERROR";
}
