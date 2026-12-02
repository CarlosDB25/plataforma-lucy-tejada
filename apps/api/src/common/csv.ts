export type CsvValue = string | number | boolean | null | undefined;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => CsvValue;
}

const XML_ILLEGAL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/**
 * Escapa un valor para CSV (RFC 4180) y neutraliza fórmulas de hoja de cálculo.
 * Los valores numéricos no se alteran; solo las cadenas se protegen con apóstrofo.
 */
export function escapeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';

  let text = value.replace(XML_ILLEGAL_CHARACTERS, '');
  if (FORMULA_TRIGGER.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Construye un CSV UTF-8 con BOM (compatible con Excel), encabezados y filas
 * separadas por CRLF. Un conjunto vacío devuelve solo el encabezado.
 */
export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const header = columns.map((column) => escapeCsvValue(column.header)).join(',');
  const body = rows.map((row) =>
    columns.map((column) => escapeCsvValue(column.value(row))).join(','),
  );
  return `\uFEFF${[header, ...body].join('\r\n')}\r\n`;
}
