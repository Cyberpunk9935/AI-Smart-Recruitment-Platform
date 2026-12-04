export interface CsvSection {
  title?: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

export interface PdfReportSection {
  heading: string;
  lines: string[];
}

export interface PdfReportOptions {
  title: string;
  subtitle?: string;
  generatedAt?: string;
  sections: PdfReportSection[];
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(sections: CsvSection[]): string {
  const output: string[] = [];
  for (const section of sections) {
    if (section.title) {
      output.push(escapeCsvCell(section.title));
    }
    if (section.headers.length > 0) {
      output.push(section.headers.map(escapeCsvCell).join(','));
    }
    for (const row of section.rows) {
      output.push(row.map(escapeCsvCell).join(','));
    }
    output.push('');
  }
  return output.join('\r\n');
}

function sanitizePdfAscii(text: string): string {
  return String(text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '-')
    .replace(/([()\\])/g, '\\$1');
}

function wrapText(text: string, maxChars: number): string[] {
  const cleaned = String(text || '').trim();
  if (!cleaned) return [''];
  if (cleaned.length <= maxChars) return [cleaned];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generate a clean multi-page PDF 1.4 document buffer with zero external dependencies
 */
export function buildExecutivePdfBuffer(options: PdfReportOptions): Buffer {
  const generatedLabel = options.generatedAt || new Date().toISOString();
  const renderedLines: Array<{ text: string; bold?: boolean; size?: number; spaceBefore?: number }> = [];

  renderedLines.push({ text: options.title, bold: true, size: 16 });
  if (options.subtitle) {
    for (const sub of wrapText(options.subtitle, 82)) {
      renderedLines.push({ text: sub, size: 10 });
    }
  }
  renderedLines.push({ text: `Generated: ${generatedLabel}`, size: 9, spaceBefore: 4 });
  renderedLines.push({ text: '------------------------------------------------------------------------------------', size: 9, spaceBefore: 4 });

  for (const section of options.sections) {
    renderedLines.push({ text: section.heading, bold: true, size: 12, spaceBefore: 10 });
    for (const line of section.lines) {
      for (const wrapped of wrapText(line, 86)) {
        renderedLines.push({ text: wrapped, size: 10 });
      }
    }
  }

  // Paginate onto Letter (612 x 792) pages
  const topY = 746;
  const bottomY = 56;
  const pages: Array<Array<{ y: number; text: string; bold?: boolean; size: number }>> = [];
  let currentPage: Array<{ y: number; text: string; bold?: boolean; size: number }> = [];
  let cursorY = topY;

  for (const item of renderedLines) {
    const size = item.size || 10;
    const lineHeight = size + 5;
    const needed = lineHeight + (item.spaceBefore || 0);

    if (cursorY - needed < bottomY && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      cursorY = topY;
    }

    cursorY -= item.spaceBefore || 0;
    currentPage.push({
      y: cursorY,
      text: item.text,
      bold: item.bold,
      size,
    });
    cursorY -= lineHeight;
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Font Helvetica (/F1), 4: Font Helvetica-Bold (/F2), then per page: Page obj + Content stream
  const objects: string[] = [];
  const totalPages = pages.length;
  const pageObjNums: number[] = [];

  // Placeholder slots for Catalog & Pages
  objects.push('');
  objects.push('');
  objects.push('3 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj');
  objects.push('4 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>endobj');

  let nextObjNum = 5;
  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const pageObjNum = nextObjNum++;
    const contentObjNum = nextObjNum++;
    pageObjNums.push(pageObjNum);

    const commands: string[] = [];
    for (const line of pages[pIdx]) {
      const font = line.bold ? '/F2' : '/F1';
      commands.push(`BT ${font} ${line.size} Tf 48 ${line.y} Td (${sanitizePdfAscii(line.text)}) Tj ET`);
    }
    commands.push(
      `BT /F1 8 Tf 48 30 Td (${sanitizePdfAscii(`AI Smart Recruitment - Executive Report | Page ${pIdx + 1} of ${totalPages}`)}) Tj ET`
    );

    const streamStr = commands.join('\n');
    const streamLength = Buffer.byteLength(streamStr, 'utf8');

    objects.push(
      `${pageObjNum} 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>endobj`
    );
    objects.push(
      `${contentObjNum} 0 obj<< /Length ${streamLength} >>stream\n${streamStr}\nendstream\nendobj`
    );
  }

  objects[0] = '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj';
  objects[1] = `2 0 obj<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${totalPages} >>endobj`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
}
