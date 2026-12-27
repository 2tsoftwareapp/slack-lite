import { describe, expect, test } from "bun:test";
import { renameFileSchema, shareFileSchema } from "./fileActionsSchema";

describe("fileActionsSchema", () => {
  test("validates file titles and rejects blank titles", () => {
    const ok = renameFileSchema.safeParse({ title: "  Q4 Architecture Spec  " });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.title).toBe("Q4 Architecture Spec");
    expect(renameFileSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  test("validates share payloads and requires a channel", () => {
    expect(shareFileSchema.safeParse({ channelId: "C_ALPHA", comment: "FYI" }).success).toBe(true);
    expect(shareFileSchema.safeParse({ channelId: "", comment: "" }).success).toBe(false);
  });
});
