"use client";

import { useEffect, useState } from "react";

import {
  extractKnowledgeBase,
  type KnowledgeBaseExtractionResult,
  listKnowledgeBaseExtractions,
  type PersistedKnowledgeBaseExtraction,
  reprocessKnowledgeBaseExtraction,
} from "../lib/knowledge-base-client";
import {
  buildExtractionHistoryGroups,
  createExtractionAttemptKey,
  findExtractionAttemptByKey,
} from "../lib/knowledge-base-history";
import {
  getExtractionFeedback,
  getHistoryFeedback,
  getReprocessFeedback,
  type ActionFeedback,
} from "../lib/knowledge-base-feedback";
import { MarkdownPreview } from "./markdown-preview";

const initialMarkdown = `# Sample Knowledge Base Entry

Write or paste markdown here.

Tags: example, draft`;

export function KnowledgeBaseExtractor() {
  const [content, setContent] = useState(initialMarkdown);
  const [result, setResult] = useState<KnowledgeBaseExtractionResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historyItems, setHistoryItems] = useState<PersistedKnowledgeBaseExtraction[]>([]);
  const [selectedAttemptKey, setSelectedAttemptKey] = useState<string | null>(null);
  const [expandedRequestIds, setExpandedRequestIds] = useState<string[]>([]);
  const [resultFeedback, setResultFeedback] = useState<ActionFeedback | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState<ActionFeedback | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const isBusy = isSubmitting || isReprocessing;
  const historyGroups = buildExtractionHistoryGroups(historyItems);
  const selectedExtraction = selectedAttemptKey
    ? findExtractionAttemptByKey(historyItems, selectedAttemptKey)
    : null;

  useEffect(() => {
    void loadHistory();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    const requestId = createRequestId();
    setIsSubmitting(true);
    setResultFeedback(null);

    try {
      const extractionResult = await extractKnowledgeBase({
        content,
        requestId,
      });

      setResult(extractionResult);
      setResultFeedback(getExtractionFeedback("success"));
    } catch (error) {
      setResult(null);
      setResultFeedback(getExtractionFeedback("error"));
    } finally {
      await loadHistory({ selectedRequestId: requestId });
      setIsSubmitting(false);
    }
  }

  async function loadHistory(options: {
    selectedRequestId?: string;
    selectedAttemptKey?: string;
  } = {}) {
    setIsHistoryLoading(true);
    setHistoryFeedback(null);

    try {
      const extractions = await listKnowledgeBaseExtractions();
      setHistoryItems(extractions);
      setSelectedAttemptKey(resolveSelectedAttemptKey(extractions, options));
    } catch (error) {
      setHistoryItems([]);
      setSelectedAttemptKey(null);
      setHistoryFeedback(getHistoryFeedback());
    } finally {
      setIsHistoryLoading(false);
    }
  }

  function handleSelectGroup(requestId: string) {
    const group = historyGroups.find((entry) => entry.requestId === requestId);

    if (!group) {
      return;
    }

    setSelectedAttemptKey(createExtractionAttemptKey(group.latestAttempt));
  }

  function handleSelectAttempt(attempt: PersistedKnowledgeBaseExtraction) {
    setSelectedAttemptKey(createExtractionAttemptKey(attempt));
  }

  function toggleGroup(requestId: string) {
    setExpandedRequestIds((currentItems) =>
      currentItems.includes(requestId)
        ? currentItems.filter((item) => item !== requestId)
        : [...currentItems, requestId],
    );
  }

  async function handleReprocess() {
    if (!selectedExtraction || isBusy) {
      return;
    }

    const requestId = selectedExtraction.requestId;
    setIsReprocessing(true);
    setHistoryFeedback(null);
    setResultFeedback(null);

    try {
      const reprocessedResult = await reprocessKnowledgeBaseExtraction(requestId);
      setResult(reprocessedResult);
      setHistoryFeedback(getReprocessFeedback("success"));
    } catch (error) {
      setHistoryFeedback(getReprocessFeedback("error"));
    } finally {
      await loadHistory({ selectedRequestId: requestId });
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
            disabled={isBusy}
          />
          <button className="submit-button" type="submit" disabled={isBusy}>
            {isSubmitting ? <span className="button-spinner" aria-hidden="true" /> : null}
            {isSubmitting ? "Extracting..." : "Extract"}
          </button>
        </form>

        <MarkdownPreview content={content} />

        <section className="panel result-panel" aria-live="polite">
          <div className="result-header">
            <h2>Result</h2>
          </div>

          {resultFeedback ? (
            <p className={`feedback-message is-${resultFeedback.tone}`}>{resultFeedback.message}</p>
          ) : null}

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

          {historyFeedback ? (
            <p className={`feedback-message is-${historyFeedback.tone}`}>{historyFeedback.message}</p>
          ) : null}

          {isHistoryLoading ? <p className="empty-state">Loading extractions...</p> : null}

          {!isHistoryLoading && historyGroups.length > 0 ? (
            <div className="history-layout">
              <div className="history-list" aria-label="Previous extractions">
                {historyGroups.map((group) => {
                  const latestAttemptKey = createExtractionAttemptKey(group.latestAttempt);
                  const isGroupExpanded = expandedRequestIds.includes(group.requestId);
                  const isGroupSelected = group.attempts.some(
                    (attempt) => createExtractionAttemptKey(attempt) === selectedAttemptKey,
                  );

                  return (
                    <section className="history-group" key={group.requestId}>
                      <div className={`history-item${isGroupSelected ? " is-selected" : ""}`}>
                        <button
                          className="history-item-main"
                          type="button"
                          onClick={() => handleSelectGroup(group.requestId)}
                        >
                          <span className="history-item-title">
                            {group.latestAttempt.title ?? group.requestId}
                          </span>
                          <span className="history-item-meta">
                            {formatStatus(group.latestAttempt.status)} |{" "}
                            {formatTimestamp(group.latestAttempt.createdAt)}
                          </span>
                        </button>

                        <button
                          className="history-toggle"
                          type="button"
                          onClick={() => toggleGroup(group.requestId)}
                        >
                          {isGroupExpanded
                            ? `Hide attempts (${group.attempts.length})`
                            : `Show attempts (${group.attempts.length})`}
                        </button>
                      </div>

                      {isGroupExpanded ? (
                        <div className="history-attempts">
                          {group.attempts.map((attempt) => {
                            const attemptKey = createExtractionAttemptKey(attempt);
                            const isAttemptSelected = attemptKey === selectedAttemptKey;

                            return (
                              <button
                                key={attemptKey}
                                className={`history-attempt${isAttemptSelected ? " is-selected" : ""}`}
                                type="button"
                                onClick={() => handleSelectAttempt(attempt)}
                              >
                                <span className="history-item-title">
                                  {attempt.title ?? attempt.requestId}
                                </span>
                                <span className="history-item-meta">
                                  {formatStatus(attempt.status)} |{" "}
                                  {formatTimestamp(attempt.createdAt)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>

              <section className="history-detail">
                {selectedExtraction ? (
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
                        disabled={isBusy}
                      >
                        {isReprocessing ? <span className="button-spinner" aria-hidden="true" /> : null}
                        {isReprocessing ? "Reprocessing..." : "Reprocess"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {!selectedExtraction ? (
                  <p className="empty-state">Select a group or attempt to inspect its details.</p>
                ) : null}
              </section>
            </div>
          ) : null}

          {!isHistoryLoading && historyGroups.length === 0 ? (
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

function resolveSelectedAttemptKey(
  items: PersistedKnowledgeBaseExtraction[],
  options: {
    selectedRequestId?: string;
    selectedAttemptKey?: string;
  },
): string | null {
  if (options.selectedAttemptKey) {
    const matchedAttempt = findExtractionAttemptByKey(items, options.selectedAttemptKey);

    if (matchedAttempt) {
      return createExtractionAttemptKey(matchedAttempt);
    }
  }

  const groups = buildExtractionHistoryGroups(items);

  if (options.selectedRequestId) {
    const matchedGroup = groups.find((group) => group.requestId === options.selectedRequestId);

    if (matchedGroup) {
      return createExtractionAttemptKey(matchedGroup.latestAttempt);
    }
  }

  return groups[0] ? createExtractionAttemptKey(groups[0].latestAttempt) : null;
}
