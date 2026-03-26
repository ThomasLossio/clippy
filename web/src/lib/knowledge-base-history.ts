import type { PersistedKnowledgeBaseExtraction } from "./knowledge-base-client";

export type KnowledgeBaseExtractionGroup = {
  requestId: string;
  latestAttempt: PersistedKnowledgeBaseExtraction;
  attempts: PersistedKnowledgeBaseExtraction[];
};

export function buildExtractionHistoryGroups(
  items: PersistedKnowledgeBaseExtraction[],
): KnowledgeBaseExtractionGroup[] {
  const groupsByRequestId = new Map<string, PersistedKnowledgeBaseExtraction[]>();

  for (const item of items) {
    const currentItems = groupsByRequestId.get(item.requestId) ?? [];
    currentItems.push(item);
    groupsByRequestId.set(item.requestId, currentItems);
  }

  return [...groupsByRequestId.entries()]
    .map(([requestId, attempts]) => {
      const sortedAttempts = [...attempts].sort(compareExtractionAttemptsDesc);

      return {
        requestId,
        latestAttempt: sortedAttempts[0],
        attempts: sortedAttempts,
      };
    })
    .sort((left, right) =>
      compareExtractionAttemptsDesc(left.latestAttempt, right.latestAttempt),
    );
}

export function createExtractionAttemptKey(
  item: PersistedKnowledgeBaseExtraction,
): string {
  return `${item.requestId}:${item.createdAt}`;
}

export function findExtractionAttemptByKey(
  items: PersistedKnowledgeBaseExtraction[],
  attemptKey: string,
): PersistedKnowledgeBaseExtraction | null {
  return items.find((item) => createExtractionAttemptKey(item) === attemptKey) ?? null;
}

function compareExtractionAttemptsDesc(
  left: PersistedKnowledgeBaseExtraction,
  right: PersistedKnowledgeBaseExtraction,
): number {
  return right.createdAt.localeCompare(left.createdAt);
}
