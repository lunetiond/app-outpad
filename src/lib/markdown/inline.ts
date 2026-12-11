export type TextStyles = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  textColor?: string;
  backgroundColor?: string;
};

export type TextInline = {
  type: "text";
  text: string;
  styles: TextStyles;
};

export type LinkInline = {
  type: "link";
  href: string;
  content: TextInline[];
};

export type Inline = TextInline | LinkInline;

type SpanMatch = {
  end: number;
  kind: "code" | "link" | "bold" | "strike" | "italic" | "underline" | "span";
  inner: string;
  href?: string;
  textColor?: string;
  backgroundColor?: string;
};

function matchAt(text: string, start: number): SpanMatch | null {
  const rest = text.slice(start);

  const code = /^`([^`]+)`/.exec(rest);
  if (code) {
    return { end: start + code[0].length, kind: "code", inner: code[1]! };
  }

  const link = /^\[([^\]]+)\]\(([^)]+)\)/.exec(rest);
  if (link) {
    return { end: start + link[0].length, kind: "link", inner: link[1]!, href: link[2]! };
  }

  const span = /^<span style="([^"]+)">([\s\S]*?)<\/span>/.exec(rest);
  if (span) {
    const textColor = /(?:^|;)\s*color:\s*([^;]+)/.exec(span[1]!)?.[1]?.trim();
    const background = /(?:^|;)\s*background(?:-color)?:\s*([^;]+)/.exec(span[1]!)?.[1]?.trim();
    return {
      end: start + span[0].length,
      kind: "span",
      inner: span[2]!,
      textColor,
      backgroundColor: background,
    };
  }

  const underline = /^<u>([\s\S]*?)<\/u>/.exec(rest);
  if (underline) {
    return { end: start + underline[0].length, kind: "underline", inner: underline[1]! };
  }

  const bold = /^\*\*([^*]+)\*\*/.exec(rest);
  if (bold) {
    return { end: start + bold[0].length, kind: "bold", inner: bold[1]! };
  }

  const strike = /^~~([^~]+)~~/.exec(rest);
  if (strike) {
    return { end: start + strike[0].length, kind: "strike", inner: strike[1]! };
  }

  const italic = /^\*([^*]+)\*/.exec(rest);
  if (italic) {
    return { end: start + italic[0].length, kind: "italic", inner: italic[1]! };
  }

  return null;
}

export function parseInline(text: string, baseStyles: TextStyles = {}): Inline[] {
  const result: Inline[] = [];
  let buffer = "";
  let index = 0;

  const flush = () => {
    if (buffer.length > 0) {
      result.push({ type: "text", text: buffer, styles: { ...baseStyles } });
      buffer = "";
    }
  };

  while (index < text.length) {
    const match = matchAt(text, index);
    if (!match) {
      buffer += text[index];
      index += 1;
      continue;
    }
    flush();
    if (match.kind === "link") {
      result.push({
        type: "link",
        href: match.href ?? "",
        content: parseInline(match.inner, baseStyles).filter(
          (node): node is TextInline => node.type === "text",
        ),
      });
    } else if (match.kind === "code") {
      result.push({
        type: "text",
        text: match.inner,
        styles: { ...baseStyles, code: true },
      });
    } else if (match.kind === "span") {
      result.push(
        ...parseInline(match.inner, {
          ...baseStyles,
          textColor: match.textColor ?? baseStyles.textColor,
          backgroundColor: match.backgroundColor ?? baseStyles.backgroundColor,
        }),
      );
    } else if (match.kind === "bold") {
      result.push(...parseInline(match.inner, { ...baseStyles, bold: true }));
    } else if (match.kind === "italic") {
      result.push(...parseInline(match.inner, { ...baseStyles, italic: true }));
    } else if (match.kind === "strike") {
      result.push(...parseInline(match.inner, { ...baseStyles, strike: true }));
    } else {
      result.push(...parseInline(match.inner, { ...baseStyles, underline: true }));
    }
    index = match.end;
  }
  flush();
  return result;
}

function wrapKeepingEdgeSpaces(value: string, wrap: (core: string) => string): string {
  const leading = /^\s*/.exec(value)?.[0] ?? "";
  const trailing = /\s*$/.exec(value)?.[0] ?? "";
  const core = value.slice(leading.length, value.length - trailing.length);
  if (!core) {
    return value;
  }
  return `${leading}${wrap(core)}${trailing}`;
}

function serializeTextInline(node: TextInline): string {
  const { styles } = node;
  if (styles.code) {
    return `\`${node.text}\``;
  }
  let value = node.text;
  if (styles.italic) {
    value = wrapKeepingEdgeSpaces(value, (core) => `*${core}*`);
  }
  if (styles.bold) {
    value = wrapKeepingEdgeSpaces(value, (core) => `**${core}**`);
  }
  if (styles.strike) {
    value = `~~${value}~~`;
  }
  if (styles.underline) {
    value = `<u>${value}</u>`;
  }
  if (styles.textColor || styles.backgroundColor) {
    const declarations: string[] = [];
    if (styles.textColor) {
      declarations.push(`color: ${styles.textColor}`);
    }
    if (styles.backgroundColor) {
      declarations.push(`background-color: ${styles.backgroundColor}`);
    }
    value = `<span style="${declarations.join("; ")}">${value}</span>`;
  }
  return value;
}

export function serializeInline(inline: Inline[] | undefined): string {
  if (!inline) {
    return "";
  }
  return inline
    .map((node) => {
      if (node.type === "link") {
        const inner = node.content.map((child) => serializeTextInline(child)).join("");
        return `[${inner}](${node.href})`;
      }
      return serializeTextInline(node);
    })
    .join("");
}

export function inlinePlainText(inline: Inline[] | undefined): string {
  if (!inline) {
    return "";
  }
  return inline
    .map((node) => (node.type === "link" ? node.content.map((child) => child.text).join("") : node.text))
    .join("");
}
