import type { PrismaClient } from "@prisma/client";

import type {
  KnowledgeBaseExtractionRepository,
  PersistKnowledgeBaseExtractionFailureInput,
  PersistKnowledgeBaseExtractionSuccessInput,
} from "./knowledge-base-extraction-repository.js";

export class PrismaKnowledgeBaseExtractionRepository
  implements KnowledgeBaseExtractionRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async persistSuccess(input: PersistKnowledgeBaseExtractionSuccessInput): Promise<void> {
    await this.prisma.knowledgeBaseExtraction.create({
      data: {
        requestId: input.requestId,
        sourceContent: input.sourceContent,
        status: input.status,
        title: input.title,
        summary: input.summary,
        tags: input.tags,
      },
    });
  }

  async persistFailure(input: PersistKnowledgeBaseExtractionFailureInput): Promise<void> {
    await this.prisma.knowledgeBaseExtraction.create({
      data: {
        requestId: input.requestId,
        sourceContent: input.sourceContent,
        status: input.status,
        tags: [],
      },
    });
  }
}
