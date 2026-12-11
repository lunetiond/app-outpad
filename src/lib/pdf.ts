function stripFrontmatter(text: string): string {
  if (!text.startsWith("---\n") && !text.startsWith("---\r\n")) {
    return text;
  }
  const closing = text.indexOf("\n---\n", 4);
  if (closing === -1) {
    return text;
  }
  return text.slice(closing + 5);
}

function escapePdfText(line: string): string {
  let escaped = "";
  for (const ch of line) {
    if (ch === "\\") {
      escaped += "\\\\";
    } else if (ch === "(") {
      escaped += "\\(";
    } else if (ch === ")") {
      escaped += "\\)";
    } else if (ch === "\t") {
      escaped += "    ";
    } else {
      const code = ch.codePointAt(0) ?? 63;
      escaped += code >= 32 && code <= 126 ? ch : "?";
    }
  }
  return escaped;
}

function wrapLine(line: string, maxLength: number): string[] {
  if (line.length <= maxLength) {
    return [line];
  }
  const wrapped: string[] = [];
  let rest = line;
  while (rest.length > maxLength) {
    const slice = rest.slice(0, maxLength);
    const lastSpace = slice.lastIndexOf(" ");
    if (lastSpace > Math.floor(maxLength * 0.6)) {
      wrapped.push(slice.slice(0, lastSpace));
      rest = rest.slice(lastSpace + 1);
    } else {
      wrapped.push(slice);
      rest = rest.slice(maxLength);
    }
  }
  if (rest.length > 0) {
    wrapped.push(rest);
  }
  return wrapped;
}

export function downloadTextAsPdf(fileTitle: string, text: string): void {
  const body = stripFrontmatter(text.replace(/\r\n/g, "\n"));
  const wrappedLines = body.split("\n").flatMap((line) => wrapLine(line, 95));
  const linesPerPage = 45;
  const pageCount = Math.max(1, Math.ceil(wrappedLines.length / linesPerPage));

  const pageObjectIds: number[] = [];
  const contentObjectIds: number[] = [];
  for (let page = 0; page < pageCount; page += 1) {
    pageObjectIds.push(3 + page * 2);
    contentObjectIds.push(4 + page * 2);
  }
  const fontObjectId = 3 + pageCount * 2;

  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>`;

  for (let page = 0; page < pageCount; page += 1) {
    const pageLines = wrappedLines.slice(page * linesPerPage, (page + 1) * linesPerPage);
    const streamLines = ["BT /F1 11 Tf 14 TL 56 786 Td"];
    for (const line of pageLines) {
      streamLines.push(`(${escapePdfText(line)}) Tj T*`);
    }
    streamLines.push("ET");
    const stream = streamLines.join("\n");
    const pageObjectId = 3 + page * 2;
    const contentObjectId = 4 + page * 2;
    objects[pageObjectId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${contentObjectId} 0 R /Resources << /Font << /F1 ${fontObjectId} 0 R >> >> >>`;
    objects[contentObjectId] =
      `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`;
  }
  objects[fontObjectId] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += "0000000000 65535 f \n";
  for (let id = 1; id < objects.length; id += 1) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const bytes = new TextEncoder().encode(pdf);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const baseName = fileTitle.replace(/\.(md|txt)$/i, "").trim() || "untitled";
  anchor.href = url;
  anchor.download = `${baseName}.pdf`;
  anchor.click();
  URL.revokeObjectURL(url);
}
