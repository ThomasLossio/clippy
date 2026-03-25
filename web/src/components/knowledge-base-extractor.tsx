"use client";

import { useState } from "react";

import {
  extractKnowledgeBase,
  type KnowledgeBaseExtractionResult,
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
    } catch (error) {
      setResult(null);
      setErrorMessage(error instanceof Error ? error.message : "Knowledge-base extraction failed");
    } finally {
      setIsSubmitting(false);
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
