import assert from "node:assert/strict";
import test from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { MarkdownPreview } from "../src/components/markdown-preview.js";

test("MarkdownPreview renders basic markdown content", () => {
  const html = renderToStaticMarkup(
    <MarkdownPreview content={"# Preview Title\n\n- one\n- two"} />,
  );

  assert.match(html, /Preview Title/);
  assert.match(html, /<li>one<\/li>/);
  assert.match(html, /<li>two<\/li>/);
});
