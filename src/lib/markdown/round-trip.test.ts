import { describe, expect, it } from "vitest";
import { serializeBlocksToMarkdown } from "./from-blocks";
import { parseMarkdownToBlocks } from "./to-blocks";

function roundTrip(markdown: string): string {
  return serializeBlocksToMarkdown(parseMarkdownToBlocks(markdown));
}

describe("markdown round-trip", () => {
  it("creates one empty paragraph for empty markdown", () => {
    const blocks = parseMarkdownToBlocks("\n");
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.type).toBe("paragraph");
    expect(roundTrip("")).toBe("");
  });


  it("preserves headings and inline formats", () => {
    const input = [
      "# Title",
      "",
      "## Section",
      "",
      "Text with **bold**, *italic*, ~~strike~~, `code`, <u>underline</u>, and [a link](https://example.com).",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves lists and checks", () => {
    const input = [
      "- first",
      "- second",
      "",
      "1. one",
      "2. two",
      "",
      "- [ ] todo",
      "- [x] done",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves quote, callout, divider, and code", () => {
    const input = [
      "> quoted text",
      "",
      "> [!warning] careful",
      "",
      "---",
      "",
      "```ts",
      "const answer = 42;",
      "```",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves tables and images", () => {
    const input = [
      "| Name | Value |",
      "| --- | --- |",
      "| alpha | **1** |",
      "",
      "![diagram](assets/diagram.png)",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves toggle details", () => {
    const input = [
      "<details>",
      "<summary>Summary</summary>",
      "",
      "Inner text",
      "",
      "</details>",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves alignment through data-align spans", () => {
    const input = [
      "# <span data-align=\"right\">right title</span>",
      "",
      "<span data-align=\"center\">centered</span>",
      "",
    ].join("\n");
    expect(roundTrip(input)).toBe(input);
  });

  it("preserves text colors through span styles", () => {
    const input = '<span style="color: red">red</span> and <span style="background-color: yellow">marked</span>\n';
    expect(roundTrip(input)).toBe(input);
  });
});
