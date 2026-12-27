import { expect, test } from "bun:test";
import { getMessageSearchState } from "./messageSearchState";

test("treats a failure from either source as incomplete results", () => {
  expect(getMessageSearchState("error", "success", 0)).toBe("error");
  expect(getMessageSearchState("success", "error", 0)).toBe("error");
  expect(getMessageSearchState("error", "error", 0)).toBe("error");
});

test("keeps available results visible when the other source fails", () => {
  expect(getMessageSearchState("error", "success", 1)).toBe("results");
  expect(getMessageSearchState("success", "error", 1)).toBe("results");
});

test("shows an empty state only after requests settle without failure", () => {
  expect(getMessageSearchState("error", "loading", 0)).toBe("loading");
  expect(getMessageSearchState("loading", "success", 0)).toBe("loading");
  expect(getMessageSearchState("success", "success", 0)).toBe("empty");
});
