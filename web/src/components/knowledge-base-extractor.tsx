"use client";

import { useEffect, useState } from "react";

import {
  extractKnowledgeBase,
  type KnowledgeBaseExtractionResult,
  getKnowledgeBaseExtraction,
  listKnowledgeBaseExtractions,
  type PersistedKnowledgeBaseExtraction,
  reprocessKnowledgeBaseExtraction,
} from "../lib/knowledge-base-client";
import { MarkdownPreview } from "./markdown-preview";

const initialMarkdown = `# Sample Knowledge Base Entry

Write or paste markdown here.

Tags: example, draft`;

export function KnowledgeBaseExtractor() {
  const [content, setContent] = useState(initialMarkdown);
  const [result, setResult] = useState<KnowledgeBaseExtractionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historyItems, setHistoryItems] = useState<PersistedKnowledgeBaseExtraction[]>([]);
  const [selectedExtraction, setSelectedExtraction] =
    useState<PersistedKnowledgeBaseExtraction | null>(null);
  const [historyErrorMessage, setHistoryErrorMessage] = useState<string | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);

  useEffect(() => {
    void loadHistory();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const extractionResult = await extractKnowledgeBase({
        content,
        requestId: createRequestId(),
      });

      setResult(extractionResult);
      await loadHistory(extractionResult.request_id);
    } catch (error) {
      setResult(null);
      setErrorMessage(error instanceof Error ? error.message : "Knowledge-base extraction failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function loadHistory(selectedRequestId?: string) {
    setIsHistoryLoading(true);
    setHistoryErrorMessage(null);

    try {
      const extractions = await listKnowledgeBaseExtractions();
      setHistoryItems(extractions);

      const nextSelectionRequestId = selectedRequestId ?? extractions[0]?.requestId;

      if (nextSelectionRequestId) {
        await loadExtractionDetail(nextSelectionRequestId);
      } else {
        setSelectedExtraction(null);
      }
    } catch (error) {
      setHistoryItems([]);
      setSelectedExtraction(null);
      setHistoryErrorMessage(
        error instanceof Error ? error.message : "Failed to load persisted extractions",
      );
    } finally {
      setIsHistoryLoading(false);
    }
  }

  async function loadExtractionDetail(requestId: string) {
    setIsDetailLoading(true);
    setHistoryErrorMessage(null);

    try {
      const extraction = await getKnowledgeBaseExtraction(requestId);
      setSelectedExtraction(extraction);
    } catch (error) {
      setHistoryErrorMessage(
        error instanceof Error ? error.message : "Failed to load extraction details",
      );
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function handleReprocess() {
    if (!selectedExtraction) {
      return;
    }

    setIsReprocessing(true);
    setHistoryErrorMessage(null);

    try {
      const reprocessedResult = await reprocessKnowledgeBaseExtraction(selectedExtraction.requestId);
      setResult(reprocessedResult);
      await loadHistory(selectedExtraction.requestId);
    } catch (error) {
      setHistoryErrorMessage(
        error instanceof Error ? error.message : "Failed to reprocess extraction",
      );
    } finally {
      setIsReprocessing(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="hero">
        <p className="eyebrow">Clippy Web</p>
        <h1>Knowledge-base extraction</h1>
        <p className="intro">
          Submit markdown text to the API and inspect the extracted title, summary, and tags.
        </p>
      </section>

      <section className="workspace-grid">
        <form className="panel editor-panel" onSubmit={handleSubmit}>
          <label className="label" htmlFor="markdown-input">
            Markdown
          </label>
          <textarea
            id="markdown-input"
            className="editor"
            name="content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={18}
          />
          <button className="submit-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Extracting..." : "Extract"}
          </button>
        </form>

        <MarkdownPreview content={content} />

        <section className="panel result-panel" aria-live="polite">
          <div className="result-header">
            <h2>Result</h2>
          </div>

          {errorMessage ? <p className="error-message">{errorMessage}</p> : null}

          {result ? (
            <div className="result-content">
              <div>
                <p className="result-label">Title</p>
                <p className="result-value">{result.data.title}</p>
              </div>
              <div>
                <p className="result-label">Summary</p>
                <p className="result-value">{result.data.summary}</p>
              </div>
              <div>
                <p className="result-label">Tags</p>
                <div className="tag-list">
                  {result.data.tags.map((tag) => (
                    <span className="tag" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="empty-state">No extraction yet.</p>
          )}
        </section>

        <section className="panel history-panel" aria-live="polite">
          <div className="result-header">
            <h2>Previous Extractions</h2>
          </div>

          {historyErrorMessage ? <p className="error-message">{historyErrorMessage}</p> : null}

          {isHistoryLoading ? <p className="empty-state">Loading extractions...</p> : null}

          {!isHistoryLoading && historyItems.length > 0 ? (
            <div className="history-layout">
              <div className="history-list" role="list" aria-label="Previous extractions">
                {historyItems.map((item) => {
                  const isSelected = selectedExtraction?.requestId === item.requestId;

                  return (
                    <button
                      key={`${item.requestId}:${item.createdAt}`}
                      className={`history-item${isSelected ? " is-selected" : ""}`}
                      type="button"
                      onClick={() => void loadExtractionDetail(item.requestId)}
                    >
                      <span className="history-item-title">{item.title ?? item.requestId}</span>
                      <span className="history-item-meta">
                        {formatStatus(item.status)} | {formatTimestamp(item.createdAt)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <section className="history-detail">
                {isDetailLoading ? <p className="empty-state">Loading details...</p> : null}

                {!isDetailLoading && selectedExtraction ? (
                  <div className="result-content">
                    <div>
                      <p className="result-label">Title</p>
                      <p className="result-value">
                        {selectedExtraction.title ?? "No title available"}
                      </p>
                    </div>
                    <div>
                      <p className="result-label">Summary</p>
                      <p className="result-value">
                        {selectedExtraction.summary ?? "No summary available"}
                      </p>
                    </div>
                    <div>
                      <p className="result-label">Source</p>
                      <p className="result-value result-source">
                        {selectedExtraction.sourceContent}
                      </p>
                    </div>
                    <div>
                      <p className="result-label">Tags</p>
                      <div className="tag-list">
                        {selectedExtraction.tags.map((tag) => (
                          <span className="tag" key={tag}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <button
                        className="submit-button"
                        type="button"
                        onClick={() => void handleReprocess()}
                        disabled={isReprocessing}
                      >
                        {isReprocessing ? "Reprocessing..." : "Reprocess"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}

          {!isHistoryLoading && historyItems.length === 0 ? (
            <p className="empty-state">No persisted extractions yet.</p>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `req_${Date.now()}`;
}

function formatStatus(status: PersistedKnowledgeBaseExtraction["status"]): string {
  return status === "SUCCEEDED" ? "Succeeded" : "Failed";
}

function formatTimestamp(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
