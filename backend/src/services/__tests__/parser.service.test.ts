const mockGetText = jest.fn();
const mockGetScreenshot = jest.fn();
const mockDestroy = jest.fn().mockResolvedValue(undefined);

jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: mockGetText,
    getScreenshot: mockGetScreenshot,
    destroy: mockDestroy,
  })),
}));

import { ParserService } from '../parser.service';

describe('ParserService (PDF v2 extraction, OCR fallback & skill analysis)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDestroy.mockResolvedValue(undefined);
  });

  it('extracts clean text and taxonomy + section skills from a text-based PDF', async () => {
    const parser = new ParserService();
    mockGetText.mockResolvedValueOnce({
      text: [
        'Jane Doe',
        'jane.doe@example.com | +1 415 555 0199 | Austin, TX',
        '5 years experience building enterprise web systems.',
        'Technical Skills: Java, Spring Boot, Hibernate, Docker, PostgreSQL, Redis',
      ].join('\n'),
      total: 1,
      pages: [{ num: 1, text: '...' }],
    });

    const extraction = await parser.extractDetailedFromBuffer(
      Buffer.from('%PDF-1.4\n...'),
      'jane_doe_resume.pdf',
      'application/pdf'
    );

    expect(extraction.extractionMethod).toBe('PDF_TEXT');
    expect(extraction.ocrUsed).toBe(false);
    expect(extraction.pageCount).toBe(1);
    expect(extraction.text).toContain('Jane Doe');
    expect(extraction.text).not.toContain('%PDF-1.4');
    expect(mockDestroy).toHaveBeenCalledTimes(1);

    const parsed = parser.parseResumeText(extraction.text, 'jane_doe_resume.pdf', extraction);
    expect(parsed.firstName).toBe('Jane');
    expect(parsed.lastName).toBe('Doe');
    expect(parsed.email).toBe('jane.doe@example.com');
    expect(parsed.experience).toBe(5);
    expect(parsed.skills).toEqual(
      expect.arrayContaining(['Java', 'Spring Boot', 'Hibernate', 'Docker', 'PostgreSQL', 'Redis'])
    );
  });

  it('invokes OCR fallback via page screenshots when PDF has an empty text layer', async () => {
    const parser = new ParserService();
    mockGetText.mockResolvedValueOnce({
      text: '   \n  ',
      total: 1,
      pages: [],
    });
    mockGetScreenshot.mockResolvedValueOnce({
      pages: [{ data: Buffer.from('fake-png-page-1') }],
    });

    const ocrSpy = jest.spyOn(parser, 'runOcrOnImageBuffers').mockResolvedValueOnce({
      text: 'Arjun Patel\narjun.patel@example.com\nTechnical Skills: Python, FastAPI, TensorFlow, Kubernetes\n4 years of experience',
      confidence: 92,
    });

    const extraction = await parser.extractDetailedFromBuffer(
      Buffer.from('%PDF-1.4\n...'),
      'scanned_resume.pdf',
      'application/pdf'
    );

    expect(mockGetScreenshot).toHaveBeenCalledWith({ scale: 2, imageBuffer: true, first: 1 });
    expect(ocrSpy).toHaveBeenCalledTimes(1);
    expect(extraction.extractionMethod).toBe('PDF_OCR');
    expect(extraction.ocrUsed).toBe(true);
    expect(extraction.ocrConfidence).toBe(92);
    expect(mockDestroy).toHaveBeenCalledTimes(1);

    const parsed = parser.parseResumeText(extraction.text, 'scanned_resume.pdf', extraction);
    expect(parsed.firstName).toBe('Arjun');
    expect(parsed.lastName).toBe('Patel');
    expect(parsed.skills).toEqual(
      expect.arrayContaining(['Python', 'FastAPI', 'TensorFlow', 'Kubernetes'])
    );
  });

  it('extracts text via OCR for image resumes (.png/.jpg)', async () => {
    const parser = new ParserService();
    const ocrSpy = jest.spyOn(parser, 'runOcrOnImageBuffers').mockResolvedValueOnce({
      text: 'Maya Lin\nmaya.lin@example.com\nCore Competencies: React, TypeScript, Next.js, Tailwind CSS\n6 years experience',
      confidence: 88,
    });

    const extraction = await parser.extractDetailedFromBuffer(
      Buffer.from('fake-png-bytes'),
      'maya_lin_resume.png',
      'image/png'
    );

    expect(ocrSpy).toHaveBeenCalledTimes(1);
    expect(extraction.extractionMethod).toBe('IMAGE_OCR');
    expect(extraction.ocrUsed).toBe(true);
    expect(extraction.ocrConfidence).toBe(88);

    const parsed = parser.parseResumeText(extraction.text, 'maya_lin_resume.png', extraction);
    expect(parsed.skills).toEqual(
      expect.arrayContaining(['React', 'TypeScript', 'Next.js', 'Tailwind CSS'])
    );
  });
});
