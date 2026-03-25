import type {
  KnowledgeBaseExtractionRepository,
} from "./knowledge-base-extraction-repository.js";
import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
  KnowledgeBaseWorkerSuccessResponse,
} from "./knowledge-base-worker-client.js";

export class KnowledgeBaseService {
  constructor(
    private readonly workerClient: KnowledgeBaseWorkerClient,
    private readonly extractionRepository: KnowledgeBaseExtractionRepository,
  ) {}

  async extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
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

      return result;
    } catch (error) {
      await this.extractionRepository.persistFailure({
        requestId: request.request_id,
        sourceContent: request.source.content,
        status: "FAILED",
      });

      throw error;
    }
  }
}
