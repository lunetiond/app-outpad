import type { BlockLike, TableRowLike } from "./blocks";
import { parseInline } from "./inline";

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
}

function extractAlignment(text: string): { alignment?: string; text: string } {
  const match = /^\s*<span data-align="(center|right|justify)">([\s\S]*)<\/span>\s*$/.exec(text);
  if (!match) {
    return { text };
  }
  return { alignment: match[1]!, text: match[2]! };
}

const CALLOUT_COLORS: Record<string, string> = {
  note: "blue",
  tip: "green",
  warning: "orange",
};

export function parseMarkdownToBlocks(markdown: string): BlockLike[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockLike[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const fence = /^```(\S*)\s*$/.exec(line.trim());
    if (fence) {
      const language = fence[1] || "text";
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test((lines[index] ?? "").trim())) {
        codeLines.push(lines[index] ?? "");
        index += 1;
      }
      index += 1;
      blocks.push({
        type: "codeBlock",
        props: { language },
        content: codeLines.join("\n"),
      });
      continue;
    }

    if (/^\s*<details>\s*$/.test(line)) {
      let summary = "";
      const innerLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*<\/details>\s*$/.test(lines[index] ?? "")) {
        const currentLine = lines[index] ?? "";
        const summaryMatch = /<summary>(.*?)<\/summary>/.exec(currentLine);
        if (summaryMatch) {
          summary = summaryMatch[1]!;
        } else {
          innerLines.push(currentLine);
        }
        index += 1;
      }
      index += 1;
      const alignedSummary = extractAlignment(summary);
      blocks.push({
        type: "toggleListItem",
        props: alignedSummary.alignment
          ? { textAlignment: alignedSummary.alignment }
          : undefined,
        content: parseInline(alignedSummary.text),
        children: parseMarkdownToBlocks(innerLines.join("\n")),
      });
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1] ?? "")) {
      const headerCells = splitTableRow(line);
      const rows: TableRowLike[] = [
        {
          cells: headerCells.map((cell) => ({
            type: "tableCell",
            props: {},
            content: parseInline(cell),
          })),
        },
      ];
      index += 2;
      while (
        index < lines.length &&
        (lines[index] ?? "").includes("|") &&
        (lines[index] ?? "").trim() !== ""
      ) {
        const cells = splitTableRow(lines[index] ?? "");
        rows.push({
          cells: cells.map((cell) => ({
            type: "tableCell",
            props: {},
            content: parseInline(cell),
          })),
        });
        index += 1;
      }
      blocks.push({ type: "table", content: { type: "tableContent", rows } });
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const aligned = extractAlignment(heading[2]!);
      blocks.push({
        type: "heading",
        props: {
          level: String(heading[1]!.length),
          textAlignment: aligned.alignment ?? "left",
        },
        content: parseInline(aligned.text),
      });
      index += 1;
      continue;
    }

    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: "divider" });
      index += 1;
      continue;
    }

    const image = /^!\[([^\]]*)\]\(([^)]+)\)\s*$/.exec(line.trim());
    if (image) {
      blocks.push({
        type: "image",
        props: { url: image[2]!, name: image[1]!, caption: "", textAlignment: "left" },
      });
      index += 1;
      continue;
    }

    const todo = /^\s*-\s+\[( |x|X)\]\s+(.*)$/.exec(line);
    if (todo) {
      const aligned = extractAlignment(todo[2]!);
      blocks.push({
        type: "checkListItem",
        props: {
          checked: todo[1]!.toLowerCase() === "x",
          ...(aligned.alignment ? { textAlignment: aligned.alignment } : {}),
        },
        content: parseInline(aligned.text),
      });
      index += 1;
      continue;
    }

    const numbered = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (numbered) {
      const aligned = extractAlignment(numbered[1]!);
      blocks.push({
        type: "numberedListItem",
        props: aligned.alignment ? { textAlignment: aligned.alignment } : undefined,
        content: parseInline(aligned.text),
      });
      index += 1;
      continue;
    }

    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      const aligned = extractAlignment(bullet[1]!);
      blocks.push({
        type: "bulletListItem",
        props: aligned.alignment ? { textAlignment: aligned.alignment } : undefined,
        content: parseInline(aligned.text),
      });
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index] ?? "")) {
        quoteLines.push((lines[index] ?? "").replace(/^\s*>\s?/, ""));
        index += 1;
      }
      const joined = quoteLines.join(" ");
      const callout = /^\[!(note|tip|warning)\]\s*(.*)$/i.exec(joined);
      if (callout) {
        const kind = callout[1]!.toLowerCase();
        blocks.push({
          id: `callout-${kind}`,
          type: "quote",
          props: { textColor: CALLOUT_COLORS[kind] ?? "default" },
          content: parseInline(callout[2]!),
        });
      } else {
        blocks.push({ type: "quote", content: parseInline(joined) });
      }
      continue;
    }

    const aligned = extractAlignment(line.trim());
    blocks.push({
      type: "paragraph",
      props: aligned.alignment ? { textAlignment: aligned.alignment } : undefined,
      content: parseInline(aligned.text),
    });
    index += 1;
  }

  if (blocks.length === 0) {
    blocks.push({ type: "paragraph", content: [] });
  }

  return blocks;
}
