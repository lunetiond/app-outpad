import type { BlockLike } from "./blocks";
import { inlinePlainText, serializeInline } from "./inline";
import type { Inline } from "./inline";

function contentText(block: BlockLike): string {
  if (typeof block.content === "string") {
    return block.content;
  }
  if (Array.isArray(block.content)) {
    return serializeInline(block.content as Inline[]);
  }
  return "";
}

function indentLines(text: string, depth: number): string {
  if (depth === 0) {
    return text;
  }
  const prefix = "  ".repeat(depth);
  return text
    .split("\n")
    .map((line) => `${prefix}${line}`)
    .join("\n");
}

function applyAlignment(block: BlockLike, inlineText: string): string {
  const alignment = block.props?.textAlignment;
  if (alignment === "center" || alignment === "right" || alignment === "justify") {
    return `<span data-align="${alignment}">${inlineText}</span>`;
  }
  return inlineText;
}

function serializeBlock(block: BlockLike, depth: number, numberedCounter: { value: number }): string {
  let main = "";
  let childrenText = "";

  switch (block.type) {
    case "heading": {
      const levelValue = block.props?.level;
      const level =
        typeof levelValue === "number"
          ? Math.min(3, Math.max(1, levelValue))
          : Math.min(3, Math.max(1, Number(levelValue ?? 1) || 1));
      main = `${"#".repeat(level)} ${applyAlignment(block, contentText(block))}`;
      break;
    }
    case "bulletListItem":
      main = `- ${applyAlignment(block, contentText(block))}`;
      break;
    case "numberedListItem":
      numberedCounter.value += 1;
      main = `${numberedCounter.value}. ${applyAlignment(block, contentText(block))}`;
      break;
    case "checkListItem":
      main = `- [${block.props?.checked ? "x" : " "}] ${applyAlignment(block, contentText(block))}`;
      break;
    case "quote": {
      const callout = /^callout-(note|tip|warning)$/.exec(block.id ?? "");
      main = callout
        ? `> [!${callout[1]}] ${contentText(block)}`
        : `> ${contentText(block)}`;
      break;
    }
    case "divider":
      main = "---";
      break;
    case "codeBlock": {
      const language =
        typeof block.props?.language === "string" && block.props.language
          ? block.props.language
          : "text";
      const code =
        typeof block.content === "string"
          ? block.content
          : inlinePlainText(Array.isArray(block.content) ? (block.content as Inline[]) : undefined);
      main = `\`\`\`${language}\n${code}\n\`\`\``;
      break;
    }
    case "image": {
      const url = typeof block.props?.url === "string" ? block.props.url : "";
      const name = typeof block.props?.name === "string" ? block.props.name : "";
      main = `![${name}](${url})`;
      break;
    }
    case "table": {
      const content = block.content;
      if (content && typeof content === "object" && "rows" in content) {
        const rows = content.rows.map((row) =>
          row.cells
            .map((cell) => serializeInline(cell.content).replace(/\|/g, "\\|"))
            .join(" | "),
        );
        const columnCount = content.rows[0]?.cells.length ?? 0;
        const separator = Array.from({ length: columnCount }, () => "---").join(" | ");
        const formattedHeader = rows[0] ? `| ${rows[0]} |` : "";
        const formattedSeparator = `| ${separator} |`;
        const formattedRows = rows.slice(1).map((row) => `| ${row} |`);
        main = [formattedHeader, formattedSeparator, ...formattedRows].join("\n");
      }
      break;
    }
    case "toggleListItem": {
      const childCounter = { value: 0 };
      const inner = (block.children ?? [])
        .map((child) => serializeBlock(child, 0, childCounter))
        .join("\n\n");
      main = `<details>\n<summary>${applyAlignment(block, contentText(block))}</summary>\n\n${inner}\n\n</details>`;
      break;
    }
    default:
      main = applyAlignment(block, contentText(block));
      break;
  }

  if (block.type !== "numberedListItem") {
    numberedCounter.value = 0;
  }

  if (block.children && block.children.length > 0 && block.type !== "toggleListItem") {
    const childCounter = { value: 0 };
    childrenText = block.children
      .map((child) => serializeBlock(child, depth + 1, childCounter))
      .join("\n\n");
  }

  const combined = childrenText ? `${main}\n\n${childrenText}` : main;
  return indentLines(combined, depth);
}

const LIST_TYPES = new Set(["bulletListItem", "numberedListItem", "checkListItem"]);

export function serializeBlocksToMarkdown(blocks: BlockLike[]): string {
  const counter = { value: 0 };
  let joined = "";
  let previousType: string | null = null;
  for (const block of blocks) {
    const part = serializeBlock(block, 0, counter);
    if (part.length === 0) {
      continue;
    }
    if (joined.length > 0) {
      const sameListGroup =
        previousType === block.type && LIST_TYPES.has(block.type);
      joined += sameListGroup ? "\n" : "\n\n";
    }
    joined += part;
    previousType = block.type;
  }
  return joined ? `${joined}\n` : "";
}
