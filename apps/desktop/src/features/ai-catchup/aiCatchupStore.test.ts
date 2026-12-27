import { describe, expect, it } from "bun:test";
import { aiCatchupConfigSchema, buildOfflineExtractiveSummary } from "./aiCatchupStore";

describe("aiCatchupStore", () => {
  it("validates AI catch-up configuration with Zod", () => {
    expect(
      aiCatchupConfigSchema.safeParse({
        enabled: true,
        provider: "ollama",
        baseUrl: "http://127.0.0.1:11434",
        model: "llama3.2",
        apiKey: "",
      }).success,
    ).toBe(true);
    expect(
      aiCatchupConfigSchema.safeParse({
        enabled: true,
        provider: "gemini",
        baseUrl: "ftp://bad",
        model: "",
        apiKey: "",
      }).success,
    ).toBe(false);
  });

  it("builds a clean offline extractive catch-up digest with action items", () => {
    const summary = buildOfflineExtractiveSummary("#alpha-dev", [
      { author: "Alice", text: "We need to verify the release build today", ts: "1" },
      { author: "Bob", text: "Looks good, I will ship the tag", ts: "2" },
    ]);
    expect(summary.messageCount).toBe(2);
    expect(summary.bullets.length).toBe(2);
    expect(summary.actionItems.length).toBe(2);
  });
});
