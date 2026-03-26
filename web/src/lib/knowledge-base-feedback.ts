export type FeedbackTone = "success" | "error";

export type ActionFeedback = {
  tone: FeedbackTone;
  message: string;
};

export function getExtractionFeedback(tone: FeedbackTone): ActionFeedback {
  return tone === "success"
    ? { tone, message: "Extraction completed." }
    : { tone, message: "Extraction failed. Please try again." };
}

export function getReprocessFeedback(tone: FeedbackTone): ActionFeedback {
  return tone === "success"
    ? { tone, message: "Reprocessing completed." }
    : { tone, message: "Reprocessing failed. Please try again." };
}

export function getHistoryFeedback(): ActionFeedback {
  return {
    tone: "error",
    message: "Could not load extraction history. Please refresh and try again.",
  };
}
