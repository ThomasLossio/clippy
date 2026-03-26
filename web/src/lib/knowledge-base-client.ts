export type KnowledgeBaseExtractionResult = {
  request_id: string;
  status: "ok";
  data: {
    title: string;
    summary: string;
    tags: string[];
  };
};

export type PersistedKnowledgeBaseExtraction = {
  requestId: string;
  sourceContent: string;
  status: "SUCCEEDED" | "FAILED";
  title: string | null;
  summary: string | null;
  tags: string[];
  createdAt: string;
};

type ExtractKnowledgeBaseInput = {
  content: string;
  requestId: string;
};

type ExtractKnowledgeBaseOptions = {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export async function extractKnowledgeBase(
  input: ExtractKnowledgeBaseInput,
  options: ExtractKnowledgeBaseOptions = {},
): Promise<KnowledgeBaseExtractionResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(`${resolveApiBaseUrl(options.baseUrl)}/knowledge-base/extract`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-request-id": input.requestId,
    },
    body: JSON.stringify({
      request_id: input.requestId,
      source: {
        type: "text",
        content: input.content,
      },
    }),
  });

  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    throw new Error(getErrorMessage(payload));
  }

  return payload as KnowledgeBaseExtractionResult;
}

export async function listKnowledgeBaseExtractions(
  options: ExtractKnowledgeBaseOptions = {},
): Promise<PersistedKnowledgeBaseExtraction[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(
    `${resolveApiBaseUrl(options.baseUrl)}/knowledge-base/extractions`,
    {
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    throw new Error(getErrorMessage(payload));
  }

  return payload as PersistedKnowledgeBaseExtraction[];
}

export async function getKnowledgeBaseExtraction(
  requestId: string,
  options: ExtractKnowledgeBaseOptions = {},
): Promise<PersistedKnowledgeBaseExtraction> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(
    `${resolveApiBaseUrl(options.baseUrl)}/knowledge-base/extractions/${requestId}`,
    {
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    throw new Error(getErrorMessage(payload));
  }

  return payload as PersistedKnowledgeBaseExtraction;
}

export async function reprocessKnowledgeBaseExtraction(
  requestId: string,
  options: ExtractKnowledgeBaseOptions = {},
): Promise<KnowledgeBaseExtractionResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(
    `${resolveApiBaseUrl(options.baseUrl)}/knowledge-base/extractions/${requestId}/reprocess`,
    {
      method: "POST",
    },
  );
  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    throw new Error(getErrorMessage(payload));
  }

  return payload as KnowledgeBaseExtractionResult;
}

function resolveApiBaseUrl(baseUrl?: string): string {
  const resolvedBaseUrl = baseUrl ?? "";

  return resolvedBaseUrl.replace(/\/$/, "");
}

function getErrorMessage(payload: unknown): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return "Knowledge-base extraction failed";
}
