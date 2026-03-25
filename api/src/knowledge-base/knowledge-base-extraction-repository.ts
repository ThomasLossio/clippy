export type KnowledgeBaseExtractionStatus = "SUCCEEDED" | "FAILED";

export type PersistKnowledgeBaseExtractionSuccessInput = {
  requestId: string;
  sourceContent: string;
  status: "SUCCEEDED";
  title: string;
  summary: string;
  tags: string[];
};

export type PersistKnowledgeBaseExtractionFailureInput = {
  requestId: string;
  sourceContent: string;
  status: "FAILED";
};

export interface KnowledgeBaseExtractionRepository {
  persistSuccess(input: PersistKnowledgeBaseExtractionSuccessInput): Promise<void>;
  persistFailure(input: PersistKnowledgeBaseExtractionFailureInput): Promise<void>;
}

export class NoopKnowledgeBaseExtractionRepository
  implements KnowledgeBaseExtractionRepository
{
  async persistSuccess(): Promise<void> {}

  async persistFailure(): Promise<void> {}
}
