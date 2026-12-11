/**
 * CSV reading and writing for the admin templates (KPIs, Transaction Registers).
 * Files open in Excel, Google Sheets and Numbers.
 */

/** File types offered in the picker. Android apps label CSV files in several ways. */
export const CSV_MIME_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
];

/** Spreadsheets run cells that start with these as formulas; a leading ' keeps them as text. */
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) || safe !== safe.trim() ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Rows of cells → CSV text. The BOM makes Excel read it as UTF-8 (accents, ₹, …). */
export function toCsv(rows: string[][]): string {
  return `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/**
 * Splits CSV text into rows of cells: quoted cells, "" inside quotes, and
 * CRLF / LF line ends. Excel in some regions saves with ';', so that is
 * detected from the header line.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Undoes csvCell's leading ' on cells that start like a spreadsheet formula. */
const unprotect = (value: string) => (value.startsWith("'") && FORMULA_START.test(value.slice(1)) ? value.slice(1) : value);

/** Lower-case, trimmed, single-spaced: for comparing names and headers. */
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export type CsvRow<C extends string> = {
  /** Row number as the spreadsheet shows it (header = row 1 when it's the first line). */
  rowNumber: number;
  /** Trimmed cell for a column; '' when the column isn't in the file. */
  get: (column: C) => string;
};

export type CsvTable<C extends string> =
  | { ok: true; rows: CsvRow<C>[]; has: (column: C) => boolean }
  | { ok: false; error: string };

/**
 * Reads a template: finds the header row, matches columns by their header
 * names (ignoring case and spacing), and returns the non-blank rows after it.
 */
export function readCsvTable<C extends string>(
  text: string,
  headers: Record<C, string>,
  required: C[],
  templateName: string,
): CsvTable<C> {
  const rows = parseCsv(text);
  const isBlank = (r: string[]) => r.every((c) => !c.trim());
  const headerIndex = rows.findIndex((r) => !isBlank(r));
  if (headerIndex === -1) return { ok: false, error: 'The file is empty.' };

  const header = rows[headerIndex].map(norm);
  const at = {} as Record<C, number>;
  for (const c of Object.keys(headers) as C[]) at[c] = header.indexOf(norm(headers[c]));

  const missing = required.filter((c) => at[c] === -1).map((c) => headers[c]);
  if (missing.length) {
    return {
      ok: false,
      error: `This doesn't look like the ${templateName} template: the ${missing.join(' and ')} column${
        missing.length > 1 ? 's are' : ' is'
      } missing. Download the template and fill that in.`,
    };
  }

  const out: CsvRow<C>[] = [];
  rows.slice(headerIndex + 1).forEach((cells, i) => {
    if (isBlank(cells)) return;
    out.push({
      rowNumber: headerIndex + i + 2,
      get: (c) => (at[c] === -1 ? '' : unprotect((cells[at[c]] ?? '').trim())),
    });
  });
  return { ok: true, rows: out, has: (c) => at[c] !== -1 };
}
