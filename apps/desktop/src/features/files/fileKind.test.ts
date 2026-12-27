import { describe, expect, test } from "bun:test";
import { classifyFileKind } from "./fileKind";

describe("classifyFileKind", () => {
  test("classifies supported preview formats accurately", () => {
    expect(classifyFileKind({ name: "report.pdf", mimetype: null, filetype: "pdf" })).toBe("pdf");
    expect(classifyFileKind({ name: "spec.docx", mimetype: null, filetype: "docx" })).toBe("word");
    expect(classifyFileKind({ name: "deck.pptx", mimetype: null, filetype: "pptx" })).toBe("pptx");
    expect(classifyFileKind({ name: "budget.xlsx", mimetype: null, filetype: "xlsx" })).toBe(
      "spreadsheet",
    );
    expect(classifyFileKind({ name: "data.csv", mimetype: "text/csv", filetype: "csv" })).toBe(
      "spreadsheet",
    );
    expect(classifyFileKind({ name: "README.md", mimetype: null, filetype: "markdown" })).toBe(
      "markdown",
    );
    expect(classifyFileKind({ name: "report.html", mimetype: "text/html", filetype: "html" })).toBe(
      "html",
    );
    expect(classifyFileKind({ name: "page.htm", mimetype: null, filetype: null })).toBe("html");
    expect(classifyFileKind({ name: "notes.txt", mimetype: "text/plain", filetype: "text" })).toBe(
      "text",
    );
    expect(
      classifyFileKind({ name: "config.json", mimetype: "application/json", filetype: "json" }),
    ).toBe("text");
    expect(classifyFileKind({ name: "voice.mp3", mimetype: "audio/mpeg", filetype: "mp3" })).toBe(
      "audio",
    );
    expect(classifyFileKind({ name: "demo.mp4", mimetype: "video/mp4", filetype: "mp4" })).toBe(
      "video",
    );
    expect(classifyFileKind({ name: "shot.png", mimetype: "image/png", filetype: "png" })).toBe(
      "image",
    );
    expect(
      classifyFileKind({ name: "archive.zip", mimetype: "application/zip", filetype: "zip" }),
    ).toBe("other");
  });
});
