import type { PrismaClient } from "@prisma/client";

import type {
  KnowledgeBaseExtractionRecord,
  KnowledgeBaseExtractionRepository,
  ListKnowledgeBaseExtractionsQuery,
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

  async findByRequestId(requestId: string): Promise<KnowledgeBaseExtractionRecord | null> {
    const record = await this.prisma.knowledgeBaseExtraction.findFirst({
      where: { requestId },
      orderBy: { createdAt: "desc" },
    });

    if (!record) {
      return null;
    }

    return mapRecord(record);
  }

  async findMany(
    query: ListKnowledgeBaseExtractionsQuery = {},
  ): Promise<KnowledgeBaseExtractionRecord[]> {
    const records = await this.prisma.knowledgeBaseExtraction.findMany({
      where: {
        status: query.status,
      },
      skip: query.offset,
      take: query.limit,
      orderBy: { createdAt: "desc" },
    });

    return records.map(mapRecord);
  }
}

function mapRecord(record: {
  requestId: string;
  sourceContent: string;
  status: "SUCCEEDED" | "FAILED";
  title: string | null;
  summary: string | null;
  tags: string[];
  createdAt: Date;
}): KnowledgeBaseExtractionRecord {
  return {
    requestId: record.requestId,
    sourceContent: record.sourceContent,
    status: record.status,
    title: record.title,
    summary: record.summary,
    tags: record.tags,
    createdAt: record.createdAt,
  };
}
