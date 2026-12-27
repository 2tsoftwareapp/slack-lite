import { describe, expect, test } from "bun:test";
import {
  matchNotificationKeyword,
  mergeKeywords,
  parseKeywordInput,
} from "./notificationKeywords";

describe("notificationKeywords", () => {
  test("parses comma/newline input and deduplicates case-insensitively", () => {
    expect(parseKeywordInput("deploy, P0, deploy\nprod outage")).toEqual([
      "deploy",
      "P0",
      "prod outage",
    ]);
    expect(mergeKeywords(["deploy"], ["Deploy", "incident"])).toEqual(["deploy", "incident"]);
  });

  test("matches whole words and phrases accent-insensitively without substring false positives", () => {
    const keywords = ["deploy", "prod outage", "café"];
    expect(matchNotificationKeyword("Ready to DEPLOY now!", keywords)).toBe("deploy");
    expect(matchNotificationKeyword("We redeployed the service", keywords)).toBeNull();
    expect(matchNotificationKeyword("Investigating a prod outage in us-east", keywords)).toBe(
      "prod outage",
    );
    expect(matchNotificationKeyword("Meet at the cafe at 3pm", keywords)).toBe("café");
  });
});
