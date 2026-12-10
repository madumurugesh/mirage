const DANGEROUS_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const GUARDED_FORMULA_PREFIX_RE = /^'([=+\-@\t\r])/;

export function neutralizeFormulaCell(value: string): string {
  if (DANGEROUS_FORMULA_PREFIX_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function stripFormulaGuard(value: string): string {
  const match = GUARDED_FORMULA_PREFIX_RE.exec(value);
  if (match) {
    return value.slice(1);
  }
  return value;
}

export function escapeCsvCell(raw: string | number): string {
  const str = typeof raw === 'number' ? String(raw) : neutralizeFormulaCell(raw);
  if (/[",\r\n;]/.test(str) || /^\s|\s$/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(headers: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  const lines: string[] = [];
  lines.push(headers.map((h) => escapeCsvCell(h)).join(','));
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  // UTF-8 BOM + CRLF for reliable Windows Excel decoding
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function detectCsvDelimiter(text: string): ',' | ';' | '\t' {
  const firstLineEnd = text.search(/\r?\n/);
  const headerLine = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd);
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i += 1) {
    const ch = headerLine[i];
    if (ch === '"') {
      if (inQuotes && headerLine[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      else if (ch === ';') semicolons += 1;
      else if (ch === '\t') tabs += 1;
    }
  }

  if (semicolons > commas && semicolons >= tabs) return ';';
  if (tabs > commas && tabs > semicolons) return '\t';
  return ',';
}

export function parseCsv(rawInput: string): string[][] {
  const input = rawInput.startsWith('\uFEFF') ? rawInput.slice(1) : rawInput;
  if (input.trim().length === 0) {
    return [];
  }

  const delimiter = detectCsvDelimiter(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStart = true;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && fieldStart) {
      inQuotes = true;
      fieldStart = false;
      continue;
    }

    if (ch === delimiter) {
      row.push(field);
      field = '';
      fieldStart = true;
      continue;
    }

    if (ch === '\r') {
      if (input[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      fieldStart = true;
      continue;
    }

    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      fieldStart = true;
      continue;
    }

    field += ch;
    fieldStart = false;
  }

  if (inQuotes) {
    throw new Error(`Malformed CSV: unclosed quotation mark on row ${rows.length + 1}.`);
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}
