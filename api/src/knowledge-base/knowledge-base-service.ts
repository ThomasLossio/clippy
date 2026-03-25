import type {
  KnowledgeBaseWorkerClient,
  KnowledgeBaseWorkerRequest,
  KnowledgeBaseWorkerSuccessResponse,
} from "./knowledge-base-worker-client.js";

export class KnowledgeBaseService {
  constructor(private readonly workerClient: KnowledgeBaseWorkerClient) {}

  extract(
    request: KnowledgeBaseWorkerRequest,
  ): Promise<KnowledgeBaseWorkerSuccessResponse> {
    return this.workerClient.extract(request);
  }
}
