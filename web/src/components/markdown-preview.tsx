import React from "react";
import ReactMarkdown from "react-markdown";

type MarkdownPreviewProps = {
  content: string;
};

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  return (
    <section className="panel preview-panel" aria-label="Markdown preview">
      <div className="result-header">
        <h2>Preview</h2>
      </div>
      <div className="markdown-preview">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </section>
  );
}
