import { expect, test } from "bun:test";
import { createComposerDraftSave } from "./composerDraftSave";

test("flush saves the latest pending draft to its original destination once", () => {
  const save = createComposerDraftSave();
  const drafts: Record<string, string> = {};
  let writes = 0;
  const schedule = (destination: string, text: string) =>
    save.schedule(() => {
      drafts[destination] = text;
      writes += 1;
    });

  schedule("old-channel", "first edit");
  schedule("old-channel", "last edit");
  save.flush();
  save.flush();
  expect(drafts).toEqual({ "old-channel": "last edit" });
  expect(writes).toBe(1);
});

test("cancelling a pending write prevents restoring a submitted draft", () => {
  const save = createComposerDraftSave();
  let stored = "";
  save.schedule(() => {
    stored = "submitted text";
  });
  save.cancel();
  save.flush();
  expect(stored).toBe("");
});
