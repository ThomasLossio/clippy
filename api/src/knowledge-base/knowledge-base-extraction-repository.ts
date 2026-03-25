export type KnowledgeBaseExtractionStatus = "SUCCEEDED" | "FAILED";

export type KnowledgeBaseExtractionRecord = {
  requestId: string;
  sourceContent: string;
  status: KnowledgeBaseExtractionStatus;
  title: string | null;
  summary: string | null;
  tags: string[];
  createdAt: Date;
};

export type ListKnowledgeBaseExtractionsQuery = {
  limit?: number;
  offset?: number;
  status?: KnowledgeBaseExtractionStatus;
};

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
  findByRequestId(requestId: string): Promise<KnowledgeBaseExtractionRecord | null>;
  findMany(query?: ListKnowledgeBaseExtractionsQuery): Promise<KnowledgeBaseExtractionRecord[]>;
}

export class NoopKnowledgeBaseExtractionRepository
  implements KnowledgeBaseExtractionRepository
{
  async persistSuccess(): Promise<void> {}

  async persistFailure(): Promise<void> {}

  async findByRequestId(): Promise<KnowledgeBaseExtractionRecord | null> {
    return null;
  }

  async findMany(): Promise<KnowledgeBaseExtractionRecord[]> {
    return [];
  }
}
