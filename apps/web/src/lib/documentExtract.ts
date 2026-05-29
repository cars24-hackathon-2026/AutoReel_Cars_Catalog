const DOC_LIMIT_BYTES = 5 * 1024 * 1024;

export async function extractDocumentText(file: File) {
  if (file.size > DOC_LIMIT_BYTES) {
    throw new Error("Attach one document under 5 MB.");
  }
  const extension = file.name.split(".").pop()?.toLowerCase();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (file.type.startsWith("text/") || extension === "csv" || extension === "tsv") {
    return new TextDecoder().decode(bytes);
  }

  if (["docx", "xlsx", "pptx"].includes(extension || "")) {
    return extractOfficeText(bytes, extension!);
  }

  if (extension === "pdf" || file.type === "application/pdf") {
    return extractPdfText(bytes);
  }

  return extractReadableStrings(bytes);
}

async function extractOfficeText(bytes: Uint8Array, extension: string) {
  const entries = await readZipEntries(bytes);
  const candidates = entries
    .filter((entry) => {
      if (extension === "docx") return entry.name === "word/document.xml";
      if (extension === "pptx") return /^ppt\/slides\/slide\d+\.xml$/.test(entry.name);
      if (extension === "xlsx") return entry.name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name);
      return false;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const xml = candidates.map((entry) => decodeXml(entry.text)).join("\n");
  return xml || extractReadableStrings(bytes);
}

async function readZipEntries(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findSignature(view, 0x06054b50, Math.max(0, bytes.length - 70000), bytes.length - 4);
  if (eocd < 0) return [];

  const totalEntries = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  const entries: Array<{ name: string; text: string }> = [];
  let cursor = centralOffset;

  for (let index = 0; index < totalEntries; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(bytes.slice(cursor + 46, cursor + 46 + fileNameLength));

    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    const inflated = method === 0 ? compressed : method === 8 ? await inflateRaw(compressed).catch(() => new Uint8Array()) : new Uint8Array();
    if (inflated.length) entries.push({ name, text: new TextDecoder().decode(inflated) });

    cursor += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function findSignature(view: DataView, signature: number, start: number, end: number) {
  for (let offset = end; offset >= start; offset -= 1) {
    if (view.getUint32(offset, true) === signature) return offset;
  }
  return -1;
}

async function inflateRaw(bytes: Uint8Array) {
  if (!("DecompressionStream" in window)) return new Uint8Array();
  const part = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const stream = new Blob([part]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function extractPdfText(bytes: Uint8Array) {
  const raw = new TextDecoder("latin1").decode(bytes);
  const literalText = [...raw.matchAll(/\(([^()]{2,})\)\s*Tj/g)]
    .map((match) => match[1].replace(/\\([()\\])/g, "$1"))
    .join(" ");
  return `${literalText}\n${extractReadableStrings(bytes)}`.trim();
}

function extractReadableStrings(bytes: Uint8Array) {
  return new TextDecoder("latin1")
    .decode(bytes)
    .replace(/[^\x20-\x7E\n\r\t]+/g, " ")
    .split(/\s{2,}|\n|\r/)
    .map((part) => part.trim())
    .filter((part) => part.length > 3)
    .join("\n");
}

function decodeXml(xml: string) {
  return xml
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
