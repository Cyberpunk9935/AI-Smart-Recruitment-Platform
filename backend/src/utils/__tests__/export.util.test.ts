import { buildCsv, buildExecutivePdfBuffer } from '../export.util';

describe('export.util (CSV & Executive PDF Generator)', () => {
  it('builds RFC-4180 escaped CSV with formula-injection neutralization', () => {
    const csv = buildCsv([
      {
        title: 'CANDIDATE METRICS',
        headers: ['Name', 'Department', 'Note'],
        rows: [
          ['Jane, Doe', 'Engineering', '=CMD|"/c calc"!A0'],
          ['Alex "Al" Morgan', 'Product', 'Strong fit\nNext step'],
        ],
      },
    ]);

    expect(csv).toContain('CANDIDATE METRICS');
    expect(csv).toContain('"Jane, Doe",Engineering,"\'=CMD|""/c calc""!A0"');
    expect(csv).toContain('"Alex ""Al"" Morgan",Product,"Strong fit\nNext step"');
  });

  it('builds a valid multi-page PDF 1.4 buffer containing sections and footer page numbers', () => {
    const longLines = Array.from({ length: 70 }, (_, i) => `Metric row #${i + 1}: Score 95% in Engineering`);
    const pdfBuf = buildExecutivePdfBuffer({
      title: 'AI Smart Recruitment - Executive Report',
      subtitle: 'Q4 Hiring Summary',
      generatedAt: '2026-12-04T00:00:00Z',
      sections: [
        {
          heading: 'Funnel Overview',
          lines: longLines,
        },
      ],
    });

    const raw = pdfBuf.toString('utf8');
    expect(raw.startsWith('%PDF-1.4')).toBe(true);
    expect(raw).toContain('/Type /Catalog');
    expect(raw).toContain('/Count 2');
    expect(raw).toContain('Page 1 of 2');
    expect(raw).toContain('Page 2 of 2');
    expect(raw.trim().endsWith('%%EOF')).toBe(true);
  });
});
