export class KnowledgeBaseExtractionNotFoundError extends Error {
  constructor(public readonly requestId: string) {
    super("Knowledge-base extraction not found");
    this.name = "KnowledgeBaseExtractionNotFoundError";
  }
}
