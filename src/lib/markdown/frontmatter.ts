export type FrontmatterValues = Record<string, string | number | boolean>;

function parseValue(raw: string): string | number | boolean {
  const value = raw.trim();
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  if (/^-?\d+$/.test(value)) {
    return Number(value);
  }
  return value;
}

export function parseFrontmatter(text: string): { meta: FrontmatterValues; body: string } {
  const normalized = text.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: {}, body: normalized };
  }
  const closing = normalized.indexOf("\n---\n", 4);
  if (closing === -1) {
    return { meta: {}, body: normalized };
  }
  const rawMeta = normalized.slice(4, closing);
  const body = normalized.slice(closing + 5);
  const meta: FrontmatterValues = {};
  for (const line of rawMeta.split("\n")) {
    const match = /^([^:\s][^:]*?)\s*:\s*(.*)$/.exec(line);
    if (match) {
      meta[match[1]!.trim()] = parseValue(match[2]!);
    }
  }
  return { meta, body };
}

const FIELD_ORDER = [
  "id",
  "title",
  "icon",
  "cover",
  "full_width",
  "small_text",
  "font",
  "favorite",
  "created",
  "updated",
] as const;

export function composeFrontmatter(meta: FrontmatterValues, body: string): string {
  const keys = [
    ...FIELD_ORDER.filter((key) => meta[key] !== undefined),
    ...Object.keys(meta).filter(
      (key) => !(FIELD_ORDER as readonly string[]).includes(key) && meta[key] !== undefined,
    ),
  ];
  const lines = keys.map((key) => `${key} : ${String(meta[key])}`);
  const bodyText = body.startsWith("\n") ? body : `\n${body}`;
  return `---\n${lines.join("\n")}\n---\n${bodyText}`;
}
