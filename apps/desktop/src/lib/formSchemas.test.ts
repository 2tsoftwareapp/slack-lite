import { describe, expect, it } from "bun:test";
import {
  bookmarkSchema,
  createChannelSchema,
  normalizeBookmarkUrl,
  normalizeChannelSlug,
  renameChannelSchema,
  snippetSchema,
} from "./formSchemas";

describe("formSchemas (Zod)", () => {
  it("normalizes and validates channel creation & rename inputs", () => {
    expect(normalizeChannelSlug("  Release PaaS v2! ")).toBe("release-paas-v2");
    expect(
      createChannelSchema.safeParse({ name: "Release v2", description: "", isPrivate: false })
        .success,
    ).toBe(true);
    expect(
      createChannelSchema.safeParse({ name: "!!!", description: "", isPrivate: false }).success,
    ).toBe(false);
    expect(renameChannelSchema.safeParse({ name: "eng-core" }).success).toBe(true);
  });

  it("validates bookmark URLs and blocks unsafe schemes", () => {
    expect(normalizeBookmarkUrl("docs.slack.dev/api")).toBe("https://docs.slack.dev/api");
    expect(
      bookmarkSchema.safeParse({ title: "Docs", link: "docs.slack.dev/api", emoji: ":book:" })
        .success,
    ).toBe(true);
    expect(
      bookmarkSchema.safeParse({ title: "XSS", link: "javascript:alert(1)", emoji: "" }).success,
    ).toBe(false);
    expect(
      bookmarkSchema.safeParse({ title: "   ", link: "https://example.com", emoji: "" }).success,
    ).toBe(false);
  });

  it("validates text snippet payloads", () => {
    expect(
      snippetSchema.safeParse({ title: "log", ext: "txt", content: "hello", comment: "" }).success,
    ).toBe(true);
    expect(
      snippetSchema.safeParse({ title: "", ext: "txt", content: "   ", comment: "" }).success,
    ).toBe(false);
  });
});
