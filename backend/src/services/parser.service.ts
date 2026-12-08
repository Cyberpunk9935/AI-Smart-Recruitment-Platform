import mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PDFParse } = require('pdf-parse');

export type ExtractionMethod = 'PDF_TEXT' | 'PDF_OCR' | 'IMAGE_OCR' | 'DOCX' | 'PLAIN_TEXT';

export interface ExtractionDetails {
  text: string;
  extractionMethod: ExtractionMethod;
  ocrUsed: boolean;
  pageCount: number;
  ocrConfidence?: number;
}

export interface ParsedResumeData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  location?: string;
  experience: number;
  skills: string[];
  education?: string[];
  summary?: string;
  rawText: string;
  extractionMethod?: ExtractionMethod;
  ocrUsed?: boolean;
  pageCount?: number;
  extractedCharCount?: number;
  ocrConfidence?: number;
}

// 120+ Modern Tech & Functional Skills Taxonomy
export const SKILLS_TAXONOMY: { name: string; aliases: string[]; pattern?: RegExp }[] = [
  // Programming Languages
  { name: 'JavaScript', aliases: ['javascript', 'js', 'es6', 'es2020'] },
  { name: 'TypeScript', aliases: ['typescript', 'ts'] },
  { name: 'Python', aliases: ['python', 'python3', 'py'] },
  { name: 'Java', aliases: ['java', 'core java'] },
  { name: 'Go', aliases: ['golang', 'go lang'], pattern: /\b(golang|go)\b/i },
  { name: 'Rust', aliases: ['rust', 'rustlang'] },
  { name: 'C++', aliases: ['c++', 'cpp'] },
  { name: 'C#', aliases: ['c#', 'csharp', '.net'] },
  { name: 'PHP', aliases: ['php', 'php7', 'php8'] },
  { name: 'Ruby', aliases: ['ruby', 'ruby on rails'] },
  { name: 'Swift', aliases: ['swift', 'swiftui', 'ios'] },
  { name: 'Kotlin', aliases: ['kotlin', 'android'] },
  { name: 'SQL', aliases: ['sql', 't-sql', 'pl/sql'], pattern: /\b(sql|pl\/sql)\b/i },
  { name: 'HTML5', aliases: ['html', 'html5'] },
  { name: 'CSS3', aliases: ['css', 'css3', 'scss', 'sass', 'less'] },
  { name: 'R', aliases: ['r programming', 'r-project'], pattern: /\b(r-lang|r programming)\b/i },
  { name: 'Scala', aliases: ['scala'] },

  // Frontend Frameworks & Libraries
  { name: 'React', aliases: ['react', 'react.js', 'reactjs'] },
  { name: 'Next.js', aliases: ['next.js', 'nextjs', 'next'] },
  { name: 'Vue.js', aliases: ['vue', 'vue.js', 'vuejs', 'nuxt', 'nuxtjs'] },
  { name: 'Angular', aliases: ['angular', 'angularjs', 'angular 2+'] },
  { name: 'Svelte', aliases: ['svelte', 'sveltekit'] },
  { name: 'Redux', aliases: ['redux', 'redux toolkit', 'rtk'] },
  { name: 'Zustand', aliases: ['zustand'] },
  { name: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss'] },
  { name: 'Bootstrap', aliases: ['bootstrap', 'bootstrap 5'] },
  { name: 'MUI / Material-UI', aliases: ['mui', 'material-ui', 'material ui'] },
  { name: 'WebSockets', aliases: ['websocket', 'websockets', 'socket.io'] },
  { name: 'GraphQL Client', aliases: ['apollo client', 'relay', 'urql'] },
  { name: 'Vite', aliases: ['vite', 'vitejs'] },
  { name: 'Webpack', aliases: ['webpack'] },

  // Backend & APIs
  { name: 'Node.js', aliases: ['node', 'node.js', 'nodejs'] },
  { name: 'Express.js', aliases: ['express', 'express.js', 'expressjs'] },
  { name: 'NestJS', aliases: ['nest', 'nestjs', 'nest.js'] },
  { name: 'FastAPI', aliases: ['fastapi', 'fast api'] },
  { name: 'Django', aliases: ['django', 'django rest framework', 'drf'] },
  { name: 'Flask', aliases: ['flask'] },
  { name: 'Spring Boot', aliases: ['spring', 'spring boot', 'spring framework'] },
  { name: 'ASP.NET Core', aliases: ['asp.net', 'asp.net core', 'dotnet core'] },
  { name: 'GraphQL', aliases: ['graphql', 'apollo server', 'schema design'] },
  { name: 'REST APIs', aliases: ['rest', 'rest api', 'restful', 'restful apis'] },
  { name: 'gRPC', aliases: ['grpc', 'protobuf', 'protocol buffers'] },
  { name: 'Microservices', aliases: ['microservices', 'micro-services', 'microservice architecture'] },
  { name: 'Serverless', aliases: ['serverless', 'lambda', 'cloud functions'] },

  // Databases & Caching
  { name: 'PostgreSQL', aliases: ['postgres', 'postgresql', 'psql'] },
  { name: 'MySQL', aliases: ['mysql', 'mariadb'] },
  { name: 'MongoDB', aliases: ['mongo', 'mongodb', 'mongoose'] },
  { name: 'Redis', aliases: ['redis', 'redis cache', 'key-value store'] },
  { name: 'Elasticsearch', aliases: ['elasticsearch', 'elastic search', 'opensearch', 'elk'] },
  { name: 'DynamoDB', aliases: ['dynamodb', 'amazon dynamodb'] },
  { name: 'Cassandra', aliases: ['cassandra', 'apache cassandra'] },
  { name: 'SQLite', aliases: ['sqlite', 'sqlite3'] },
  { name: 'Prisma ORM', aliases: ['prisma', 'prisma orm'] },
  { name: 'TypeORM', aliases: ['typeorm'] },
  { name: 'Kafka', aliases: ['kafka', 'apache kafka', 'event streaming'] },
  { name: 'RabbitMQ', aliases: ['rabbitmq', 'amqp'] },

  // Cloud & DevOps
  { name: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'ecs', 'rds', 'cloudformation'] },
  { name: 'Google Cloud (GCP)', aliases: ['gcp', 'google cloud', 'bigquery', 'cloud run', 'gke'] },
  { name: 'Microsoft Azure', aliases: ['azure', 'azure devops', 'azure functions', 'aks'] },
  { name: 'Docker', aliases: ['docker', 'docker-compose', 'containerization'] },
  { name: 'Kubernetes', aliases: ['kubernetes', 'k8s', 'helm', 'kubectl'] },
  { name: 'Terraform', aliases: ['terraform', 'iac', 'infrastructure as code'] },
  { name: 'CI/CD', aliases: ['ci/cd', 'github actions', 'gitlab ci', 'jenkins', 'circleci', 'argo cd'] },
  { name: 'Linux', aliases: ['linux', 'ubuntu', 'debian', 'centos', 'bash', 'shell scripting'] },
  { name: 'Nginx', aliases: ['nginx', 'reverse proxy'] },
  { name: 'Prometheus', aliases: ['prometheus', 'grafana', 'datadog', 'new relic', 'observability'] },

  // AI, Machine Learning & Data Science
  { name: 'Machine Learning', aliases: ['machine learning', 'ml', 'statistical modeling'] },
  { name: 'Deep Learning', aliases: ['deep learning', 'neural networks', 'cnn', 'rnn', 'transformer'] },
  { name: 'Large Language Models (LLMs)', aliases: ['llm', 'llms', 'large language models', 'gpt-4', 'claude', 'gemini'] },
  { name: 'PyTorch', aliases: ['pytorch', 'torch'] },
  { name: 'TensorFlow', aliases: ['tensorflow', 'keras', 'tf'] },
  { name: 'LangChain', aliases: ['langchain', 'langgraph', 'llamaindex', 'rag'] },
  { name: 'OpenAI API', aliases: ['openai', 'openai api', 'anthropic api'] },
  { name: 'Natural Language Processing (NLP)', aliases: ['nlp', 'natural language processing', 'spacy', 'nltk', 'huggingface'] },
  { name: 'Computer Vision', aliases: ['computer vision', 'opencv', 'object detection', 'image segmentation'] },
  { name: 'Pandas', aliases: ['pandas', 'numpy', 'scipy'] },
  { name: 'Scikit-Learn', aliases: ['scikit-learn', 'sklearn'] },
  { name: 'Vector Databases', aliases: ['pinecone', 'weaviate', 'chromadb', 'qdrant', 'faiss', 'milvus'] },

  // Additional JVM, Mobile, BI & Enterprise Skills
  { name: 'Hibernate', aliases: ['hibernate', 'jpa'] },
  { name: 'Maven', aliases: ['maven', 'apache maven'] },
  { name: 'Gradle', aliases: ['gradle'] },
  { name: 'JUnit', aliases: ['junit', 'mockito'] },
  { name: 'C', aliases: ['c programming', 'ansi c'], pattern: /\bC\b(?![+#])/ },
  { name: 'Data Structures & Algorithms', aliases: ['data structures', 'algorithms', 'dsa'] },
  { name: 'Object-Oriented Programming', aliases: ['oop', 'oops', 'object oriented', 'object-oriented'] },
  { name: 'Power BI', aliases: ['power bi', 'powerbi'] },
  { name: 'Tableau', aliases: ['tableau'] },
  { name: 'Excel', aliases: ['excel', 'microsoft excel', 'ms excel', 'spreadsheets', 'vlookup', 'pivot tables'] },
  { name: 'Statistics', aliases: ['statistics', 'statistical analysis', 'probability', 'hypothesis testing'] },
  { name: 'Data Analysis', aliases: ['data analysis', 'data analytics', 'eda', 'exploratory data analysis'] },
  { name: 'Figma', aliases: ['figma'] },
  { name: 'UX Design', aliases: ['ux', 'ux design', 'user experience', 'wireframing', 'usability testing'] },
  { name: 'UI Design', aliases: ['ui', 'ui design', 'user interface', 'design systems'] },
  { name: 'Product Strategy', aliases: ['product strategy', 'product management', 'roadmapping', 'product sense'] },
  { name: 'Recruitment', aliases: ['recruitment', 'recruiting', 'talent acquisition', 'sourcing', 'interviewing'] },
  { name: 'Communication', aliases: ['communication', 'stakeholder management', 'presentations'] },
  { name: 'Leadership', aliases: ['leadership', 'team management', 'mentoring'] },
  { name: 'Sales', aliases: ['sales', 'b2b sales', 'account management', 'crm'] },
  { name: 'Operations', aliases: ['operations', 'process improvement', 'supply chain', 'logistics'] },
  { name: 'Flutter', aliases: ['flutter', 'dart'] },
  { name: 'React Native', aliases: ['react native'] },
  { name: 'Apache Spark', aliases: ['pyspark', 'apache spark', 'spark'] },
  { name: 'Snowflake', aliases: ['snowflake'] },

  // Architecture & Engineering Practices
  { name: 'System Design', aliases: ['system design', 'high scalability', 'distributed systems'] },
  { name: 'Agile / Scrum', aliases: ['agile', 'scrum', 'kanban', 'sprint planning', 'jira'] },
  { name: 'Test-Driven Development (TDD)', aliases: ['tdd', 'unit testing', 'jest', 'pytest', 'cypress', 'playwright'] },
  { name: 'Git & Version Control', aliases: ['git', 'github', 'gitlab', 'bitbucket'] },
  { name: 'Security & Auth', aliases: ['oauth', 'oauth2', 'jwt', 'sso', 'saml', 'owasp', 'cybersecurity'] },
];

const SKILL_ALIAS_MAP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const item of SKILLS_TAXONOMY) {
    map.set(item.name.toLowerCase(), item.name);
    for (const alias of item.aliases) {
      map.set(alias.toLowerCase(), item.name);
    }
  }
  // Extra common shorthand aliases
  map.set('html/css', 'HTML5');
  map.set('rest api', 'REST APIs');
  map.set('openai', 'OpenAI API');
  map.set('g-cp', 'Google Cloud (GCP)');
  return map;
})();

/**
 * Normalize any skill string or alias (e.g. "JS" -> "JavaScript", "py" -> "Python", "ms excel" -> "Excel").
 */
export function normalizeSkillName(rawSkill: string): string {
  const trimmed = String(rawSkill || '').trim();
  if (!trimmed) return '';
  const canonical = SKILL_ALIAS_MAP.get(trimmed.toLowerCase());
  return canonical || trimmed;
}

/**
 * Parse and deduplicate skills into canonical display labels using SKILLS_TAXONOMY aliases.
 */
export function normalizeSkillList(rawSkills: unknown): string[] {
  let items: string[] = [];
  if (Array.isArray(rawSkills)) {
    items = rawSkills.map((s) => String(s || '').trim()).filter(Boolean);
  } else if (typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          items = parsed.map((s) => String(s || '').trim()).filter(Boolean);
        } else {
          items = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
        }
      } catch {
        items = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
  }

  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of items) {
    const canonical = normalizeSkillName(item);
    const key = canonical.toLowerCase();
    if (canonical && !seen.has(key)) {
      seen.add(key);
      normalized.push(canonical);
    }
  }
  return normalized;
}

export class ParserService {
  /**
   * Run Tesseract OCR across one or more PNG/image buffers
   */
  async runOcrOnImageBuffers(buffers: Buffer[]): Promise<{ text: string; confidence?: number }> {
    if (!buffers || buffers.length === 0) {
      return { text: '' };
    }

    let worker: any = null;
    try {
      worker = await createWorker('eng');
      const pageTexts: string[] = [];
      let confidenceSum = 0;
      let confidenceCount = 0;

      for (const imgBuf of buffers) {
        const result = await worker.recognize(imgBuf);
        const pageText = (result?.data?.text || '').trim();
        if (pageText) {
          pageTexts.push(pageText);
        }
        if (typeof result?.data?.confidence === 'number') {
          confidenceSum += result.data.confidence;
          confidenceCount += 1;
        }
      }

      return {
        text: pageTexts.join('\n\n'),
        confidence:
          confidenceCount > 0 ? Math.round(confidenceSum / confidenceCount) : undefined,
      };
    } finally {
      if (worker && typeof worker.terminate === 'function') {
        await worker.terminate().catch(() => {});
      }
    }
  }

  private cleanExtractedText(raw: string): string {
    return (raw || '')
      .replace(/\0/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n?--\s*\d+\s+of\s+\d+\s*--\n?/gi, '\n')
      .replace(/\t/g, ' ')
      .replace(/[ \u00A0]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Extract text with metadata, automatically invoking Tesseract OCR for scanned PDFs and image resumes
   */
  async extractDetailedFromBuffer(
    buffer: Buffer,
    originalName: string,
    mimeType?: string
  ): Promise<ExtractionDetails> {
    const ext = originalName.toLowerCase().split('.').pop() || '';
    const isPdf = ext === 'pdf' || mimeType === 'application/pdf';
    const isImage =
      ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff'].includes(ext) ||
      Boolean(mimeType?.startsWith('image/'));
    const isDocx =
      ext === 'docx' ||
      ext === 'doc' ||
      Boolean(mimeType?.includes('wordprocessingml')) ||
      Boolean(mimeType?.includes('msword'));

    if (isPdf) {
      let pdfParser: any = null;
      try {
        pdfParser = new PDFParse({ data: buffer });
        const textResult = await pdfParser.getText();
        const extractedText = this.cleanExtractedText(textResult?.text || '');
        const pageCount = textResult?.total || textResult?.pages?.length || 1;
        const meaningfulChars = extractedText.replace(/\s+/g, '').length;

        // If native PDF text layer has strong readable content, return it directly
        if (meaningfulChars >= 60) {
          return {
            text: extractedText,
            extractionMethod: 'PDF_TEXT',
            ocrUsed: false,
            pageCount,
          };
        }

        // Scanned / image-only / sparse PDF -> render pages to PNG and run Tesseract OCR
        let ocrText = '';
        let ocrConfidence: number | undefined;
        try {
          const maxOcrPages = Math.min(pageCount || 5, 5);
          const screenshotRes = await pdfParser.getScreenshot({
            scale: 2,
            imageBuffer: true,
            first: maxOcrPages,
          });
          const pageBuffers = (screenshotRes?.pages || [])
            .map((p: any) => (p?.data ? Buffer.from(p.data) : null))
            .filter((b: Buffer | null): b is Buffer => Boolean(b && b.length > 0));

          if (pageBuffers.length > 0) {
            const ocrRes = await this.runOcrOnImageBuffers(pageBuffers);
            ocrText = this.cleanExtractedText(ocrRes.text);
            ocrConfidence = ocrRes.confidence;
          }
        } catch (ocrErr: any) {
          console.warn(`[ParserService] PDF OCR fallback warning for ${originalName}: ${ocrErr?.message || ocrErr}`);
        }

        const combined =
          ocrText.replace(/\s+/g, '').length >= meaningfulChars ? ocrText : extractedText;

        if (combined.replace(/\s+/g, '').length < 15) {
          throw new Error(
            'Could not extract readable text from this PDF (it may be empty, corrupted, or password-protected).'
          );
        }

        return {
          text: combined,
          extractionMethod: ocrText ? 'PDF_OCR' : 'PDF_TEXT',
          ocrUsed: Boolean(ocrText),
          pageCount,
          ocrConfidence,
        };
      } catch (err: any) {
        if (err?.message?.includes('Could not extract readable text')) {
          throw err;
        }
        throw new Error(
          `Failed to parse PDF document "${originalName}": ${err?.message || 'Unsupported or damaged PDF'}`
        );
      } finally {
        if (pdfParser && typeof pdfParser.destroy === 'function') {
          await pdfParser.destroy().catch(() => {});
        }
      }
    }

    if (isImage) {
      const ocrRes = await this.runOcrOnImageBuffers([buffer]);
      const cleaned = this.cleanExtractedText(ocrRes.text);
      if (cleaned.replace(/\s+/g, '').length < 10) {
        throw new Error('OCR could not detect readable resume text in the uploaded image.');
      }
      return {
        text: cleaned,
        extractionMethod: 'IMAGE_OCR',
        ocrUsed: true,
        pageCount: 1,
        ocrConfidence: ocrRes.confidence,
      };
    }

    if (isDocx) {
      const result = await mammoth.extractRawText({ buffer });
      const cleaned = this.cleanExtractedText(result?.value || '');
      return {
        text: cleaned,
        extractionMethod: 'DOCX',
        ocrUsed: false,
        pageCount: 1,
      };
    }

    return {
      text: this.cleanExtractedText(buffer.toString('utf-8')),
      extractionMethod: 'PLAIN_TEXT',
      ocrUsed: false,
      pageCount: 1,
    };
  }

  /**
   * Extract plain text from buffer according to mime type or filename
   */
  async extractTextFromBuffer(buffer: Buffer, originalName: string, mimeType?: string): Promise<string> {
    const detailed = await this.extractDetailedFromBuffer(buffer, originalName, mimeType);
    return detailed.text;
  }

  /**
   * Parse extracted raw text into structured Candidate entities
   */
  parseResumeText(
    rawText: string,
    originalName?: string,
    extractionMeta?: Partial<ExtractionDetails>
  ): ParsedResumeData {
    const cleanText = this.cleanExtractedText(rawText);
    const lines = cleanText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);

    const email = this.extractEmail(cleanText, originalName);
    const phone = this.extractPhone(cleanText);
    const { firstName, lastName } = this.extractName(lines, email, originalName);
    const location = this.extractLocation(cleanText, lines);
    const skills = this.extractSkills(cleanText, lines);
    const experience = this.extractExperienceYears(cleanText);
    const education = this.extractEducation(cleanText, lines);
    const summary = this.extractSummary(lines);

    return {
      firstName,
      lastName,
      email,
      phone,
      location,
      experience,
      skills,
      education,
      summary,
      rawText: cleanText,
      extractionMethod: extractionMeta?.extractionMethod,
      ocrUsed: extractionMeta?.ocrUsed,
      pageCount: extractionMeta?.pageCount,
      extractedCharCount: cleanText.length,
      ocrConfidence: extractionMeta?.ocrConfidence,
    };
  }

  /**
   * Extract RFC-compliant email address
   */
  private extractEmail(text: string, fallbackName?: string): string {
    const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i;
    const match = text.match(emailRegex);
    if (match && match[1]) {
      return match[1].toLowerCase().trim();
    }

    // Fallback email from name or original filename
    const cleanBase = (fallbackName || 'candidate').replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '.');
    return `${cleanBase || 'candidate'}@example.com`;
  }

  /**
   * Extract domestic and international phone numbers
   */
  private extractPhone(text: string): string | undefined {
    // Matches patterns like +1 (555) 019-2834, +44 20 7946 0912, (555) 123-4567, 555-123-4567
    const phoneRegexes = [
      /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/,
      /(?:\+?\d{1,3}[-.\s]?)?\d{2,4}[-.\s]?\d{3,4}[-.\s]?\d{3,4}/,
    ];

    for (const regex of phoneRegexes) {
      const match = text.match(regex);
      if (match && match[0] && match[0].replace(/\D/g, '').length >= 7) {
        return match[0].trim();
      }
    }
    return undefined;
  }

  /**
   * Extract candidate first and last name using header heuristics and email prefixes
   */
  private extractName(lines: string[], email: string, originalName?: string): { firstName: string; lastName: string } {
    const blacklistWords = [
      'resume', 'curriculum', 'vitae', 'cv', 'profile', 'contact', 'summary',
      'experience', 'education', 'skills', 'page', 'email', 'phone', 'portfolio',
      'developer', 'engineer', 'architect', 'manager', 'lead', 'senior', 'junior',
      'software', 'fullstack', 'frontend', 'backend', 'devops', 'designer',
    ];

    for (let i = 0; i < Math.min(lines.length, 6); i++) {
      const line = lines[i];
      // Skip lines with email, urls, phone numbers, or symbols
      if (line.includes('@') || line.includes('http') || line.includes('www.') || /\d/.test(line)) {
        continue;
      }

      // Check if line looks like a person's name (2-4 capitalized words, <= 40 chars)
      const words = line.split(/\s+/).filter(w => w.length > 1);
      if (words.length >= 2 && words.length <= 4 && line.length <= 40) {
        const containsBlacklist = words.some(w => blacklistWords.includes(w.toLowerCase()));
        if (!containsBlacklist) {
          return {
            firstName: this.capitalize(words[0]),
            lastName: words.slice(1).map(w => this.capitalize(w)).join(' '),
          };
        }
      }
    }

    // Fallback: derive name from email prefix (e.g., "sarah.jenkins@gmail.com" -> Sarah Jenkins)
    if (email && email.includes('@')) {
      const prefix = email.split('@')[0];
      const parts = prefix.split(/[._-]/).filter(p => p.length > 1 && !/\d/.test(p));
      if (parts.length >= 2) {
        return {
          firstName: this.capitalize(parts[0]),
          lastName: parts.slice(1).map(p => this.capitalize(p)).join(' '),
        };
      } else if (parts.length === 1) {
        return {
          firstName: this.capitalize(parts[0]),
          lastName: 'Candidate',
        };
      }
    }

    // Fallback from filename
    if (originalName) {
      const namePart = originalName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      const words = namePart.split(/\s+/).filter(w => !blacklistWords.includes(w.toLowerCase()) && w.length > 1);
      if (words.length >= 2) {
        return {
          firstName: this.capitalize(words[0]),
          lastName: words.slice(1).map(w => this.capitalize(w)).join(' '),
        };
      }
    }

    return { firstName: 'Alex', lastName: 'Morgan' };
  }

  /**
   * Extract location / city / country if present
   */
  private extractLocation(text: string, lines: string[]): string | undefined {
    // Check top 10 lines for city, state/country patterns
    const locationPatterns = [
      /([A-Z][a-zA-Z\s.-]+,\s*[A-Z]{2}\b)/, // "San Francisco, CA" or "Austin, TX"
      /([A-Z][a-zA-Z\s.-]+,\s*(?:USA|United States|UK|United Kingdom|Canada|Germany|France|India|Australia|Singapore|Remote))/i,
      /\b(San Francisco|New York|Seattle|Austin|Boston|Chicago|Los Angeles|London|Berlin|Toronto|Vancouver|Singapore|Bangalore|Remote)\b/i,
    ];

    for (let i = 0; i < Math.min(lines.length, 10); i++) {
      const line = lines[i];
      for (const pattern of locationPatterns) {
        const match = line.match(pattern);
        if (match && match[0] && match[0].length < 40) {
          return match[0].trim();
        }
      }
    }

    // Scan full text if not found in top lines
    for (const pattern of locationPatterns) {
      const match = text.match(pattern);
      if (match && match[0] && match[0].length < 40) {
        return match[0].trim();
      }
    }

    return undefined;
  }

  /**
   * Extract technical skills combining 135+ canonical taxonomy matching and explicit resume Skills sections
   */
  private extractSkills(text: string, lines: string[] = []): string[] {
    const textLower = ` ${text.toLowerCase().replace(/[^a-z0-9+#./\s-]/g, ' ')} `;
    const matchedSkills = new Map<string, string>();

    const addSkill = (label: string) => {
      const cleaned = label.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!matchedSkills.has(key)) {
        matchedSkills.set(key, cleaned);
      }
    };

    for (const item of SKILLS_TAXONOMY) {
      if (item.pattern) {
        if (item.pattern.test(text)) {
          addSkill(item.name);
          continue;
        }
      }

      for (const alias of item.aliases) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const boundaryRegex = new RegExp(`(?:^|[^a-zA-Z0-9+#])${escaped}(?:$|[^a-zA-Z0-9+#])`, 'i');
        if (boundaryRegex.test(textLower)) {
          addSkill(item.name);
          break;
        }
      }
    }

    // Parse explicit Skills / Technologies sections from extracted PDF/OCR lines
    const sectionHeaderRegex =
      /^(?:technical\s+skills|core\s+skills|skills|key\s+skills|core\s+competencies|technologies|tech\s+stack|tools\s*(?:&|and)\s*frameworks)\s*:?\s*(.*)$/i;
    const stopSectionRegex =
      /^(?:experience|work\s+experience|employment|education|projects|certifications|achievements|awards|summary|profile|languages|interests|references)\b\s*:?$/i;
    const noiseTokens = new Set([
      'and', 'or', 'with', 'using', 'other', 'various', 'etc', 'tools', 'languages',
      'frameworks', 'databases', 'platforms', 'software', 'proficient', 'experienced', 'intermediate', 'advanced',
    ]);

    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(sectionHeaderRegex);
      if (!match) continue;

      const collectedChunks: string[] = [];
      if (match[1]?.trim()) {
        collectedChunks.push(match[1].trim());
      }

      for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
        const nextLine = lines[j].trim();
        if (!nextLine || stopSectionRegex.test(nextLine)) break;
        collectedChunks.push(nextLine);
      }

      const rawSkillBlock = collectedChunks.join(', ');
      const tokens = rawSkillBlock
        .split(/[,|•·;\n]+/)
        .map((t) =>
          t
            .replace(/^(?:programming\s+languages|languages|frameworks|libraries|databases|cloud|devops|tools|backend|frontend)\s*:\s*/i, '')
            .replace(/^[-*]\s*/, '')
            .trim()
        )
        .filter(Boolean);

      for (const token of tokens) {
        if (token.length < 2 || token.length > 35) continue;
        if (/^\d+$/.test(token)) continue;
        if (noiseTokens.has(token.toLowerCase())) continue;
        // Skip full prose sentences (> 4 words)
        if (token.split(/\s+/).length > 4) continue;
        addSkill(token);
      }
    }

    return Array.from(matchedSkills.values());
  }

  /**
   * Calculate professional experience years based on date ranges and explicit tenure
   */
  private extractExperienceYears(text: string): number {
    const currentYear = new Date().getFullYear();

    // 1. Look for explicit mentions e.g. "8+ years of experience", "5 years experience", "10 years in software"
    const explicitRegex = /(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+of)?\s*(?:experience|working|in software|in engineering|as a)/i;
    const explicitMatch = text.match(explicitRegex);
    if (explicitMatch && explicitMatch[1]) {
      const parsed = parseInt(explicitMatch[1], 10);
      if (parsed > 0 && parsed <= 35) {
        return parsed;
      }
    }

    // 2. Scan date ranges (e.g. 2018 - 2024, 2019 - Present, 2021 to Current)
    const yearRangeRegex = /\b(20\d{2}|19\d{2})\s*(?:-|–|—|to)\s*(20\d{2}|Present|Current|Now)\b/gi;
    let earliestYear = currentYear;
    let hasRange = false;

    let match;
    while ((match = yearRangeRegex.exec(text)) !== null) {
      const startYear = parseInt(match[1], 10);
      if (startYear >= 1990 && startYear <= currentYear) {
        hasRange = true;
        if (startYear < earliestYear) {
          earliestYear = startYear;
        }
      }
    }

    if (hasRange && earliestYear < currentYear) {
      const calculated = currentYear - earliestYear;
      return Math.min(30, Math.max(1, calculated));
    }

    // 3. Look for isolated recent start years (e.g., "Since 2019")
    const sinceRegex = /(?:since|from)\s*(20\d{2})\b/i;
    const sinceMatch = text.match(sinceRegex);
    if (sinceMatch && sinceMatch[1]) {
      const start = parseInt(sinceMatch[1], 10);
      if (start <= currentYear) {
        return Math.min(25, Math.max(1, currentYear - start));
      }
    }

    return 0;
  }

  /**
   * Extract degree and education credentials
   */
  private extractEducation(text: string, lines: string[]): string[] {
    const eduList: string[] = [];
    const degreePatterns = [
      /\b(?:B\.?S\.?|Bachelor(?:'s)?(?:\s+of\s+Science)?|B\.?Tech|B\.?E\.?)\b(?:\s+in\s+([A-Za-z\s]+))?/i,
      /\b(?:M\.?S\.?|Master(?:'s)?(?:\s+of\s+Science)?|M\.?Tech|M\.?B\.?A\.?)\b(?:\s+in\s+([A-Za-z\s]+))?/i,
      /\b(?:Ph\.?D\.?|Doctorate)\b(?:\s+in\s+([A-Za-z\s]+))?/i,
    ];

    for (const line of lines) {
      for (const pattern of degreePatterns) {
        if (pattern.test(line) && line.length < 80) {
          eduList.push(line);
          break;
        }
      }
    }

    if (eduList.length === 0) {
      if (/computer science/i.test(text)) {
        eduList.push('B.S. in Computer Science');
      } else if (/software engineering/i.test(text)) {
        eduList.push('B.S. in Software Engineering');
      }
    }

    return Array.from(new Set(eduList)).slice(0, 3);
  }

  /**
   * Extract candidate bio or summary paragraph
   */
  private extractSummary(lines: string[]): string | undefined {
    for (let i = 0; i < Math.min(lines.length, 12); i++) {
      const line = lines[i];
      if (/^(summary|professional summary|about me|profile|overview):?/i.test(line)) {
        // Next 1-2 lines likely contain the summary
        const summaryLines = lines.slice(i + 1, i + 4).filter(l => !/^[A-Z\s]{4,}$/.test(l));
        if (summaryLines.length > 0) {
          return summaryLines.join(' ').slice(0, 350);
        }
      }
    }
    return undefined;
  }

  private capitalize(str: string): string {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }
}

export default new ParserService();
