import { escapeCsvValue, toCsv } from './csv';

describe('csv', () => {
  const columns = [
    { header: 'Nombre', value: (row: { name: string; total: number }) => row.name },
    { header: 'Total', value: (row: { name: string; total: number }) => row.total },
  ];

  it('writes a UTF-8 BOM, the header and CRLF rows', () => {
    const csv = toCsv([{ name: 'Danza', total: 12 }], columns);
    expect(csv).toBe('\uFEFFNombre,Total\r\nDanza,12\r\n');
  });

  it('writes only the header when there are no rows', () => {
    expect(toCsv([], columns)).toBe('\uFEFFNombre,Total\r\n');
  });

  it('renders null and undefined as empty fields', () => {
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue(undefined)).toBe('');
  });

  it('quotes values with commas, quotes or line breaks', () => {
    expect(escapeCsvValue('Danza, teatro')).toBe('"Danza, teatro"');
    expect(escapeCsvValue('Dijo "hola"')).toBe('"Dijo ""hola"""');
    expect(escapeCsvValue('Línea 1\nLínea 2')).toBe('"Línea 1\nLínea 2"');
  });

  it('serializes numbers and booleans without quotes', () => {
    expect(escapeCsvValue(0)).toBe('0');
    expect(escapeCsvValue(12.5)).toBe('12.5');
    expect(escapeCsvValue(true)).toBe('true');
    expect(escapeCsvValue(false)).toBe('false');
  });

  it('neutralizes spreadsheet formulas in text values', () => {
    expect(escapeCsvValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvValue('+123')).toBe("'+123");
    expect(escapeCsvValue('-123')).toBe("'-123");
    expect(escapeCsvValue('@import')).toBe("'@import");
    expect(escapeCsvValue('Danza, =1+1')).toBe('"Danza, =1+1"');
  });

  it('removes control characters that are invalid in XML documents', () => {
    expect(escapeCsvValue('Danza\u0000Teatro')).toBe('DanzaTeatro');
  });
});
