import assert from "node:assert/strict";
import test from "node:test";

import {
  getExtractionFeedback,
  getHistoryFeedback,
  getReprocessFeedback,
} from "../src/lib/knowledge-base-feedback.js";

test("getExtractionFeedback returns user-friendly messages", () => {
  assert.deepEqual(getExtractionFeedback("success"), {
    tone: "success",
    message: "Extraction completed.",
  });
  assert.deepEqual(getExtractionFeedback("error"), {
    tone: "error",
    message: "Extraction failed. Please try again.",
  });
});

test("getReprocessFeedback returns user-friendly messages", () => {
  assert.deepEqual(getReprocessFeedback("success"), {
    tone: "success",
    message: "Reprocessing completed.",
  });
  assert.deepEqual(getReprocessFeedback("error"), {
    tone: "error",
    message: "Reprocessing failed. Please try again.",
  });
});

test("getHistoryFeedback returns a user-friendly history message", () => {
  assert.deepEqual(getHistoryFeedback(), {
    tone: "error",
    message: "Could not load extraction history. Please refresh and try again.",
  });
});
