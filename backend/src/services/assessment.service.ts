import crypto from 'crypto';
import prisma from '@config/prisma';
import config from '@config/index';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

export type SkillBadgeTier = 'TIER_A' | 'TIER_B' | 'TIER_C' | 'TIER_D';
export const PRE_INTERVIEW_PASS_THRESHOLD = 60;

export function calculateSkillBadgeTier(scorePercentage: number): SkillBadgeTier {
  if (scorePercentage >= 85) return 'TIER_A';
  if (scorePercentage >= 70) return 'TIER_B';
  if (scorePercentage >= 50) return 'TIER_C';
  return 'TIER_D';
}

export function formatTierLabel(tier: SkillBadgeTier | string): string {
  switch (tier) {
    case 'TIER_A':
      return 'Tier A · Expert Mastery';
    case 'TIER_B':
      return 'Tier B · Proficient';
    case 'TIER_C':
      return 'Tier C · Competent';
    default:
      return 'Tier D · Foundational';
  }
}

export interface VoiceResponseInput {
  transcript?: string;
  durationSeconds?: number;
  audioCaptured?: boolean;
}

export interface CodingTestCase {
  id: string;
  description: string;
  inputLabel: string;
  inputArgs: any[];
  expected: any;
}

export interface CodingResponseInput {
  code?: string;
  notes?: string;
  language?: string;
  clientPassedCount?: number;
  clientTotalCount?: number;
}

export interface ProctoringTelemetry {
  cameraGranted?: boolean;
  microphoneGranted?: boolean;
  fullscreenUsed?: boolean;
  tabSwitchCount?: number;
  fullscreenExitCount?: number;
  autoSubmitted?: boolean;
}

export interface AssessmentQuestion {
  id: string;
  skill: string;
  difficulty: 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD';
  category: 'CODING_LOGIC' | 'ARCHITECTURE' | 'CORE_CONCEPT' | 'DEBUGGING' | 'VOICE_COMMUNICATION';
  type?: 'MCQ' | 'VOICE' | 'CODING';
  prompt: string;
  codeSnippet?: string;
  starterCode?: string;
  language?: 'javascript' | 'system_design';
  functionName?: string;
  testCases?: CodingTestCase[];
  rubricCriteria?: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
  expectedKeywords?: string[];
  minDurationSeconds?: number;
}

const CODING_SANDBOX_BANK: Array<{
  id: string;
  skill: string;
  difficulty: 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD';
  prompt: string;
  functionName: string;
  starterCode: string;
  testCases: CodingTestCase[];
  expectedKeywords: string[];
  explanation: string;
}> = [
  {
    id: 'code-rate-limiter',
    skill: 'JavaScript',
    difficulty: 'SENIOR',
    prompt:
      'Coding Sandbox: Implement a sliding-window rate limiter check `canAllowRequests(timestamps, windowMs, maxRequests)`. Given a sorted array of epoch millisecond timestamps `timestamps`, return an array of booleans indicating whether each request timestamp is allowed without exceeding `maxRequests` accepted requests within the inclusive sliding window `[ts - windowMs, ts]`.',
    functionName: 'canAllowRequests',
    starterCode: `function canAllowRequests(timestamps, windowMs, maxRequests) {\n  // Keep track of accepted timestamps inside the active sliding window\n  const result = [];\n  const active = [];\n  // TODO: implement sliding-window filtering\n  return result;\n}`,
    testCases: [
      {
        id: 'tc-1',
        description: 'Allows up to maxRequests in window, rejects burst overflow',
        inputLabel: '([100, 200, 300, 400], 500, 2)',
        inputArgs: [[100, 200, 300, 400], 500, 2],
        expected: [true, true, false, false],
      },
      {
        id: 'tc-2',
        description: 'Allows request again once earliest accepted drops outside window',
        inputLabel: '([100, 200, 650, 700], 500, 2)',
        inputArgs: [[100, 200, 650, 700], 500, 2],
        expected: [true, true, true, false],
      },
      {
        id: 'tc-3',
        description: 'Handles empty request list gracefully',
        inputLabel: '([], 1000, 3)',
        inputArgs: [[], 1000, 3],
        expected: [],
      },
    ],
    expectedKeywords: ['while', 'shift', 'push', 'length', 'return'],
    explanation:
      'Maintain a queue of accepted timestamps; evict entries `< ts - windowMs` before checking `active.length < maxRequests`.',
  },
  {
    id: 'code-merge-intervals',
    skill: 'Algorithms',
    difficulty: 'MID',
    prompt:
      'Coding Sandbox: Implement `mergeTimeSlots(intervals)` to merge overlapping `[start, end]` interview availability windows and return them sorted by start time.',
    functionName: 'mergeTimeSlots',
    starterCode: `function mergeTimeSlots(intervals) {\n  if (!Array.isArray(intervals) || intervals.length === 0) return [];\n  // TODO: sort intervals and merge overlapping ranges\n  return [];\n}`,
    testCases: [
      {
        id: 'tc-1',
        description: 'Merges overlapping and touching windows cleanly',
        inputLabel: '([[9, 11], [10, 12], [13, 15], [15, 16]])',
        inputArgs: [[[9, 11], [10, 12], [13, 15], [15, 16]]],
        expected: [[9, 12], [13, 16]],
      },
      {
        id: 'tc-2',
        description: 'Handles unsorted input intervals',
        inputLabel: '([[14, 17], [8, 10], [9, 12]])',
        inputArgs: [[[14, 17], [8, 10], [9, 12]]],
        expected: [[8, 12], [14, 17]],
      },
      {
        id: 'tc-3',
        description: 'Handles empty array',
        inputLabel: '([])',
        inputArgs: [[]],
        expected: [],
      },
    ],
    expectedKeywords: ['sort', 'push', 'max', 'return'],
    explanation:
      'Sort intervals by start time, then extend the last merged interval end via Math.max when nextStart <= prevEnd.',
  },
  {
    id: 'code-retry-backoff',
    skill: 'Node.js',
    difficulty: 'MID',
    prompt:
      'Coding Sandbox: Implement `computeBackoffDelays(retries, baseMs, maxMs)` returning an array of length `retries` where attempt `i` (0-indexed) delay is `Math.min(maxMs, baseMs * (2 ** i))`.',
    functionName: 'computeBackoffDelays',
    starterCode: `function computeBackoffDelays(retries, baseMs, maxMs) {\n  const delays = [];\n  // TODO: compute capped exponential backoff delays\n  return delays;\n}`,
    testCases: [
      {
        id: 'tc-1',
        description: 'Doubles delay each retry and caps at maxMs',
        inputLabel: '(4, 100, 500)',
        inputArgs: [4, 100, 500],
        expected: [100, 200, 400, 500],
      },
      {
        id: 'tc-2',
        description: 'Returns empty list when retries <= 0',
        inputLabel: '(0, 100, 500)',
        inputArgs: [0, 100, 500],
        expected: [],
      },
      {
        id: 'tc-3',
        description: 'Respects maxMs smaller than initial baseMs',
        inputLabel: '(2, 300, 250)',
        inputArgs: [2, 300, 250],
        expected: [250, 250],
      },
    ],
    expectedKeywords: ['for', 'min', 'push', 'return'],
    explanation:
      'Iterate `i` from `0` to `retries - 1` and push `Math.min(maxMs, baseMs * Math.pow(2, i))` to prevent unbounded retry spikes.',
  },
];

const QUESTION_BANK: AssessmentQuestion[] = [
  {
    id: 'js-event-loop',
    skill: 'JavaScript',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What is the output order of the following JavaScript snippet?',
    codeSnippet: `console.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => console.log('C'));\nconsole.log('D');`,
    options: ['A, B, C, D', 'A, D, C, B', 'A, D, B, C', 'C, A, D, B'],
    correctIndex: 1,
    explanation: 'Synchronous logs (A, D) run first, then microtasks (Promise -> C), then macrotasks (setTimeout -> B).',
  },
  {
    id: 'ts-discriminated-union',
    skill: 'TypeScript',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Which TypeScript feature allows exhaustive compile-time checking of every branch in a union type switch statement?',
    options: [
      'Assigning the default branch variable to the `never` type',
      'Using `any` in the switch default branch',
      'Enabling `suppressImplicitAnyIndexErrors`',
      'Replacing unions with `Record<string, unknown>`',
    ],
    correctIndex: 0,
    explanation: 'Assigning an unhandled discriminated union case to `never` causes a compile error whenever a union member is missed.',
  },
  {
    id: 'react-stale-closure',
    skill: 'React',
    difficulty: 'MID',
    category: 'DEBUGGING',
    prompt: 'In React, calling `setCount(count + 1)` three times inside the same click handler updates `count` by 1 instead of 3. What fixes this?',
    options: [
      'Pass a functional updater: `setCount(prev => prev + 1)`',
      'Wrap the calls inside `useMemo`',
      'Move `useState` outside the component',
      'Add `count` to `React.memo`',
    ],
    correctIndex: 0,
    explanation: 'Functional state updates queue transformations against the latest pending state rather than the stale render closure.',
  },
  {
    id: 'node-backpressure',
    skill: 'Node.js',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'When streaming a 2 GB file from disk to an HTTP response in Node.js, why is `stream.pipe(res)` preferred over reading into memory?',
    options: [
      'It compiles chunks ahead of time with V8',
      'It respects backpressure so slow consumers do not exhaust server heap memory',
      'It bypasses TCP congestion control',
      'It converts Buffers automatically into JSON',
    ],
    correctIndex: 1,
    explanation: '`pipe()` pauses reading from the source stream whenever the writable destination buffer is full.',
  },
  {
    id: 'sql-index-selectivity',
    skill: 'PostgreSQL',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'For frequent queries filtering `WHERE status = ? AND created_at >= ? ORDER BY created_at DESC`, which composite index order is optimal?',
    options: [
      '`(created_at, status)` because range columns always come first',
      '`(status, created_at DESC)` placing equality predicates before range/sort columns',
      'Two separate single-column indexes are always faster than one composite index',
      'Hash index on `created_at` only',
    ],
    correctIndex: 1,
    explanation: 'In B-tree composite indexes, equality columns (`status`) precede range/order columns (`created_at`) to narrow the scan range.',
  },
  {
    id: 'sql-n-plus-one',
    skill: 'SQL',
    difficulty: 'ENTRY',
    category: 'DEBUGGING',
    prompt: 'What causes the "N+1 query problem" in ORM-backed APIs and how is it best resolved?',
    options: [
      'Missing HTTPS headers; resolved via CORS middleware',
      'Fetching a parent list (1 query) and looping per row to fetch children (N queries); resolved with eager `JOIN` / `include` batching',
      'Storing JSON strings in VARCHAR columns; resolved by switching to SQLite',
      'Using connection pooling with > 10 connections',
    ],
    correctIndex: 1,
    explanation: 'Batching child lookups with `IN (...)` or `JOIN` collapses N+1 round trips into 1–2 queries.',
  },
  {
    id: 'python-mutable-default',
    skill: 'Python',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What happens when `def add_item(x, items=[]): items.append(x); return items` is called twice: `add_item(1)` then `add_item(2)`?',
    options: [
      'Returns `[1]` then `[2]`',
      'Raises `TypeError` on the second call',
      'Returns `[1]` then `[1, 2]` because default list objects are created once at function definition time',
      'Returns `[2]` both times',
    ],
    correctIndex: 2,
    explanation: 'Python evaluates default mutable arguments once when `def` executes; use `items=None` and initialize inside the function.',
  },
  {
    id: 'java-spring-transactional',
    skill: 'Java',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'In Spring Boot, calling a `@Transactional` method from another method inside the **same** bean (`this.saveAudit()`) fails to open a new transaction. Why?',
    options: [
      'Spring proxies wrap external calls through the proxy instance; self-invocation bypasses the AOP proxy',
      '`@Transactional` only works on `static` methods',
      'JVM garbage collection clears transaction locks inside the same class',
      'Hibernate disables transactions on void methods',
    ],
    correctIndex: 0,
    explanation: 'Spring AOP uses dynamic proxies; internal `this.` calls invoke the target directly rather than going through the proxy.',
  },
  {
    id: 'docker-multistage',
    skill: 'Docker',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'What is the primary benefit of using a multi-stage Dockerfile (`AS builder` -> slim runtime image) for Node/Java/Go services?',
    options: [
      'Allows running multiple kernels inside one container',
      'Excludes build toolchains and dev dependencies from the final image, cutting size and attack surface',
      'Eliminates the need for environment variables',
      'Automatically scales replicas without Kubernetes',
    ],
    correctIndex: 1,
    explanation: 'Copying only compiled artifacts into a minimal runtime stage keeps container images lean and secure.',
  },
  {
    id: 'k8s-readiness-liveness',
    skill: 'Kubernetes',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'When should a Kubernetes `readinessProbe` fail while `livenessProbe` continues passing?',
    options: [
      'When the process deadlocked permanently and must be killed',
      'When a pod is temporarily overloaded or waiting on a downstream dependency and should stop receiving Service traffic without restarting',
      'Never; both probes must always share the same endpoint and fail together',
      'Only during Docker image pull',
    ],
    correctIndex: 1,
    explanation: 'Failing readiness removes the pod from Service endpoints gracefully while avoiding unnecessary container restarts.',
  },
  {
    id: 'aws-idempotency',
    skill: 'AWS',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'How do you prevent duplicate charges or duplicate records when an HTTP client or SQS consumer retries a `POST` request?',
    options: [
      'Disable retries completely at the load balancer',
      'Require a client-generated `Idempotency-Key` stored atomically with the operation result',
      'Increase CPU limits on the API gateway',
      'Use HTTP GET for state-changing mutations',
    ],
    correctIndex: 1,
    explanation: 'Storing an idempotency key alongside a unique constraint ensures retries safely return the original outcome.',
  },
  {
    id: 'dsa-complexity',
    skill: 'System Design',
    difficulty: 'ENTRY',
    category: 'CODING_LOGIC',
    prompt: 'Which data structure gives O(1) average lookup AND O(1) eviction of the least-recently-used item for an LRU cache?',
    options: [
      'Singly linked list alone',
      'Hash Map combined with a Doubly Linked List',
      'Binary Search Tree only',
      'Min-Heap without index references',
    ],
    correctIndex: 1,
    explanation: 'A Hash Map provides O(1) node lookup while a Doubly Linked List allows O(1) move-to-front and tail eviction.',
  },
  {
    id: 'security-jwt-cookie',
    skill: 'Security & Auth',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Why are `HttpOnly`, `SameSite=Lax`, and short expiration recommended when issuing authentication session cookies?',
    options: [
      'They make cookies readable by `document.cookie` analytics scripts',
      'They prevent client-side JavaScript (XSS) from exfiltrating tokens and mitigate cross-site request forgery (CSRF)',
      'They compress JSON payloads automatically',
      'They allow tokens to bypass TLS encryption',
    ],
    correctIndex: 1,
    explanation: '`HttpOnly` blocks JS access to the token, and `SameSite` restricts cross-origin state-changing cookie transmission.',
  },
  {
    id: 'nextjs-server-client',
    skill: 'Next.js',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'In Next.js App Router, why should `' + `'use client'` + '` be kept near interactive leaf components rather than root layouts?',
    options: [
      'Client components cannot render HTML elements',
      'Keeping parent pages as Server Components minimizes client JS bundle size and keeps server-only logic off the browser',
      'Server Components automatically enable WebSockets',
      '`' + `'use client'` + '` disables CSS styles on child elements',
    ],
    correctIndex: 1,
    explanation: 'Pushing client boundaries down keeps static markup rendered on the server and shrinks client hydration bundles.',
  },
  {
    id: 'html-css-a11y',
    skill: 'HTML/CSS',
    difficulty: 'ENTRY',
    category: 'CORE_CONCEPT',
    prompt: 'What is the minimum WCAG 2.1 AA color contrast ratio required for normal body text against its background?',
    options: ['2.0 : 1', '3.0 : 1', '4.5 : 1', '7.5 : 1'],
    correctIndex: 2,
    explanation: 'WCAG 2.1 AA requires at least 4.5:1 contrast for normal text and 3.0:1 for large text.',
  },
  {
    id: 'rest-api-status',
    skill: 'REST APIs',
    difficulty: 'ENTRY',
    category: 'CORE_CONCEPT',
    prompt: 'Which HTTP status code is most appropriate when an authenticated user lacks permission to access a resource?',
    options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
    correctIndex: 2,
    explanation: '401 indicates missing/invalid authentication, while 403 indicates valid authentication without required authorization.',
  },
  {
    id: 'mongodb-index',
    skill: 'MongoDB',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'In MongoDB, what does the ESR rule recommend when ordering keys in a compound index?',
    options: [
      'Sort -> Range -> Equality',
      'Equality -> Sort -> Range',
      'Range -> Equality -> Sort',
      'Always index `_id` last',
    ],
    correctIndex: 1,
    explanation: 'Placing Equality fields first, Sort fields second, and Range filters last minimizes index scan size and in-memory sorting.',
  },
  {
    id: 'ml-overfitting',
    skill: 'Machine Learning',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'A classification model achieves 99% training accuracy but 62% validation accuracy. Which issue does this indicate?',
    options: [
      'Underfitting (high bias)',
      'Overfitting (high variance)',
      'Zero gradient vanishing',
      'Perfect generalization',
    ],
    correctIndex: 1,
    explanation: 'A large gap between training and validation accuracy indicates overfitting to training noise.',
  },
  {
    id: 'git-rebase-merge',
    skill: 'Git',
    difficulty: 'ENTRY',
    category: 'CORE_CONCEPT',
    prompt: 'Why should you avoid `git rebase` on commits already pushed to a shared main branch?',
    options: [
      'It deletes uncommitted untracked files automatically',
      'It rewrites commit hashes, diverging history for collaborators who already pulled those commits',
      'Git blocks rebasing any branch with more than two commits',
      'It disables `.gitignore` rules',
    ],
    correctIndex: 1,
    explanation: 'Rebasing re-creates commits with new SHA hashes, causing history conflicts on shared branches.',
  },
  {
    id: 'graphql-overfetch',
    skill: 'GraphQL',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Which problem was GraphQL primarily designed to solve compared to fixed-shape REST endpoints?',
    options: [
      'Replacing TLS certificates in browsers',
      'Eliminating client over-fetching and under-fetching by letting queries specify exact fields',
      'Compiling SQL directly inside CSS',
      'Bypassing server-side authentication',
    ],
    correctIndex: 1,
    explanation: 'GraphQL lets clients request the exact fields and nested relations needed in a single round trip.',
  },
];

const EXTRA_QUESTION_BANK: AssessmentQuestion[] = [
  {
    id: 'js-closure-loop',
    skill: 'JavaScript',
    difficulty: 'SENIOR',
    category: 'CODING_LOGIC',
    prompt: 'Why does `let` inside a `for (let i = 0; i < 3; i++)` loop preserve the per-iteration value in asynchronous callbacks?',
    options: [
      'It hoists `i` to the global window object automatically',
      'It creates a fresh block-scoped lexical binding for each loop iteration',
      'JavaScript pauses the loop until every callback finishes',
      '`let` automatically deep-clones all callback functions',
    ],
    correctIndex: 1,
    explanation: 'Using `let` in a `for` header binds a new lexical variable per iteration, unlike function-scoped `var`.',
  },
  {
    id: 'ts-generics-constraint',
    skill: 'TypeScript',
    difficulty: 'SENIOR',
    category: 'CODING_LOGIC',
    prompt: 'What does `function pickValue<T, K extends keyof T>(obj: T, key: K): T[K]` guarantee at compile time?',
    options: [
      'That `key` is guaranteed to be a valid property key of `obj` and the return type matches that exact property',
      'That `obj` is deeply frozen at runtime',
      'That `K` can be any arbitrary string regardless of `obj`',
      'That `T[K]` always resolves to `string | undefined`',
    ],
    correctIndex: 0,
    explanation: '`K extends keyof T` constrains `key` to existing keys of `T`, and `T[K]` preserves the indexed access return type.',
  },
  {
    id: 'react-key-prop',
    skill: 'React',
    difficulty: 'MID',
    category: 'DEBUGGING',
    prompt: 'Why is using the array index as a React `key` discouraged when list items can be reordered, inserted, or deleted?',
    options: [
      'React throws a fatal syntax error on numeric keys',
      'Indices shift when items move, causing React to reuse wrong component state and DOM nodes',
      'Numeric keys disable CSS Grid layout rules',
      'Array indices prevent `useEffect` from ever mounting',
    ],
    correctIndex: 1,
    explanation: 'Keys identify items across renders; mutable indices misalign local state and inputs during insertions or reordering.',
  },
  {
    id: 'react-memo-callback',
    skill: 'React',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'When wrapping a heavy child list item with `React.memo`, why might passing an inline arrow function prop defeat memoization?',
    options: [
      'Arrow functions throw inside JSX props',
      'A new function reference is created every parent render, failing shallow prop equality unless stabilized with `useCallback`',
      '`React.memo` ignores primitive props and only checks children',
      'Arrow functions force synchronous server rendering',
    ],
    correctIndex: 1,
    explanation: 'Shallow comparison sees a fresh function reference on every render; stabilizing handlers preserves `React.memo` hits.',
  },
  {
    id: 'nextjs-server-components',
    skill: 'Next.js',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'What is a key benefit of Next.js App Router React Server Components (RSC) by default?',
    options: [
      'Server-only component code and data-fetching dependencies are kept out of the client JS bundle',
      'Every component automatically stores state in `localStorage`',
      'RSC disables CSS modules globally',
      'Client event handlers (`onClick`) execute directly on the database server',
    ],
    correctIndex: 0,
    explanation: 'Server Components render on the server without shipping their component code or server-side libraries to the browser.',
  },
  {
    id: 'node-stream-backpressure',
    skill: 'Node.js',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'Why should large file transfers in Node.js use `.pipe()` or `stream.pipeline()` instead of `fs.readFile()`?',
    options: [
      '`fs.readFile()` cannot read UTF-8 files over 1 KB',
      'Streams process chunks with bounded memory and respect backpressure between fast readers and slow writers',
      '`stream.pipeline()` bypasses OS file descriptors completely',
      'Streams automatically compress data into ZIP archives',
    ],
    correctIndex: 1,
    explanation: 'Buffering entire files in memory risks OOM crashes; streaming bounds memory usage and handles backpressure.',
  },
  {
    id: 'python-gil-concurrency',
    skill: 'Python',
    difficulty: 'SENIOR',
    category: 'CORE_CONCEPT',
    prompt: 'For CPU-bound numerical work in standard CPython, why is `multiprocessing` typically chosen over `threading`?',
    options: [
      'Python threads cannot share global memory',
      'The Global Interpreter Lock (GIL) allows only one thread to execute Python bytecode per process at a time',
      '`multiprocessing` automatically compiles bytecode into GPU shaders',
      '`threading` only runs on Linux kernels',
    ],
    correctIndex: 1,
    explanation: 'The CPython GIL serializes bytecode execution across threads in one process; separate processes utilize multiple CPU cores.',
  },
  {
    id: 'python-generator-memory',
    skill: 'Python',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What advantage does `(x * 2 for x in range(1_000_000))` have over `[x * 2 for x in range(1_000_000)]`?',
    options: [
      'It evaluates lazily one item at a time in O(1) memory instead of materializing all 1,000,000 values in RAM',
      'It sorts all values in ascending order automatically',
      'It allows random indexing via `[500]` in constant time',
      'It caches every yielded value on disk',
    ],
    correctIndex: 0,
    explanation: 'A generator expression yields values on demand without allocating the full million-element list upfront.',
  },
  {
    id: 'sql-n-plus-one',
    skill: 'SQL',
    difficulty: 'MID',
    category: 'DEBUGGING',
    prompt: 'How do you eliminate an N+1 query bottleneck when loading 200 orders and their customer records?',
    options: [
      'Add a `SLEEP(1)` between queries',
      'Fetch customer records with a `JOIN` or a batched `WHERE customer_id IN (...)` query',
      'Remove the primary key index on the customers table',
      'Convert every foreign key column to `TEXT`',
    ],
    correctIndex: 1,
    explanation: 'Replacing per-row queries with a single `JOIN` or batched `IN` query cuts 201 round trips down to 1-2.',
  },
  {
    id: 'postgres-btree-index',
    skill: 'PostgreSQL',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'Given a composite B-tree index on `(organization_id, created_at)`, which filter pattern best utilizes the index?',
    options: [
      'Filtering on `created_at` alone while ignoring `organization_id`',
      'Filtering with `organization_id = $1` ordered by `created_at DESC`',
      'Applying `LOWER(organization_id::text)` in the `WHERE` clause without an expression index',
      'Using `LIKE \'%abc%\'` with leading wildcards on `organization_id`',
    ],
    correctIndex: 1,
    explanation: 'B-tree composite indexes satisfy leftmost prefix predicates cleanly (`organization_id`, then `created_at`).',
  },
  {
    id: 'mysql-acid-isolation',
    skill: 'MySQL',
    difficulty: 'SENIOR',
    category: 'CORE_CONCEPT',
    prompt: 'Which anomaly does InnoDB prevent at the default `REPEATABLE READ` / `SERIALIZABLE` levels when reading consistent snapshots?',
    options: [
      'Dirty reads (reading uncommitted writes rolled back by another transaction)',
      'Syntax errors inside stored triggers',
      'Disk fragmentation across partitions',
      'DNS resolution timeouts',
    ],
    correctIndex: 0,
    explanation: 'MVCC snapshots prevent transactions from seeing uncommitted changes made by concurrent in-flight transactions.',
  },
  {
    id: 'mongodb-embedding-vs-ref',
    skill: 'MongoDB',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'In MongoDB schema design, when should you reference another collection instead of embedding documents inside an array?',
    options: [
      'When the nested items grow unboundedly (e.g., thousands of logs or comments) and risk hitting the 16 MB document limit',
      'Whenever a document has more than two fields',
      'Only when storing boolean flags',
      'Whenever read latency does not matter',
    ],
    correctIndex: 0,
    explanation: 'Unbounded array growth bloats documents, harms index updates, and can hit MongoDB’s 16 MB BSON limit.',
  },
  {
    id: 'redis-cache-stampede',
    skill: 'Redis',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'What is a cache stampede (thundering herd) in Redis, and how is it commonly mitigated?',
    options: [
      'When a hot key expires and hundreds of concurrent requests miss and hammer the origin DB simultaneously; mitigated with mutex locks or staggered TTLs',
      'When Redis runs out of string keys after 256 entries',
      'When TTL is set to a negative integer',
      'When clients use TLS connections on port 6379',
    ],
    correctIndex: 0,
    explanation: 'Coordinated single-flight locks, probabilistic early expiration, or jittered TTLs stop concurrent misses from overwhelming the DB.',
  },
  {
    id: 'docker-multistage',
    skill: 'Docker',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'Why do production Dockerfiles use multi-stage builds?',
    options: [
      'To compile binaries in a build stage and copy only runtime artifacts into a slim final image, reducing image size and attack surface',
      'To force containers to run as PID 0 root',
      'To disable layer caching completely',
      'To merge multiple databases into a single layer',
    ],
    correctIndex: 0,
    explanation: 'Multi-stage builds discard compilers, SDKs, and dev dependencies so the final production image stays minimal and secure.',
  },
  {
    id: 'k8s-readiness-vs-liveness',
    skill: 'Kubernetes',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'What happens in Kubernetes when a Pod fails its `readinessProbe` vs. failing its `livenessProbe`?',
    options: [
      '`readinessProbe` removes the Pod IP from Service endpoints; `livenessProbe` triggers kubelet to restart the container',
      'Both probes immediately delete the entire Deployment',
      '`livenessProbe` only runs once at cluster creation',
      '`readinessProbe` scales the node pool to zero',
    ],
    correctIndex: 0,
    explanation: 'Readiness controls traffic routing, while liveness detects deadlocked processes needing container restart.',
  },
  {
    id: 'aws-least-privilege-iam',
    skill: 'AWS',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Why should an application running on AWS EC2/ECS use an IAM Role rather than hardcoded `AWS_ACCESS_KEY_ID` secrets?',
    options: [
      'IAM Roles provide short-lived, automatically rotated credentials via instance/task metadata without embedding static keys in code or env files',
      'IAM Roles eliminate VPC routing tables',
      'IAM Roles make S3 buckets public automatically',
      'Static keys cannot access DynamoDB',
    ],
    correctIndex: 0,
    explanation: 'Role-based temporary STS credentials reduce blast radius and eliminate manual key rotation.',
  },
  {
    id: 'ml-data-leakage',
    skill: 'Machine Learning',
    difficulty: 'SENIOR',
    category: 'DEBUGGING',
    prompt: 'Which mistake introduces subtle data leakage before training a classification model?',
    options: [
      'Fitting feature scalers (`StandardScaler`) or target encoders on the combined train+test dataset before splitting',
      'Stratifying the train/test split by class frequency',
      'Shuffling rows with a fixed random seed prior to splitting',
      'Evaluating accuracy and F1 on a held-out test set',
    ],
    correctIndex: 0,
    explanation: 'Computing normalization statistics across test samples leaks test distribution information into training.',
  },
  {
    id: 'ml-imbalanced-metric',
    skill: 'Machine Learning',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'If a fraud dataset has only 1% positive cases, why is raw accuracy misleading compared to PR-AUC or F1-score?',
    options: [
      'A dummy classifier predicting "not fraud" 100% of the time still achieves 99% accuracy while catching 0% of fraud',
      'Accuracy cannot be calculated on binary labels',
      'F1-score ignores false negatives completely',
      'PR-AUC doubles the training set size',
    ],
    correctIndex: 0,
    explanation: 'Heavy class imbalance makes overall accuracy reflect the majority class; Precision, Recall, F1, and PR-AUC expose minority performance.',
  },
  {
    id: 'pandas-vectorization',
    skill: 'Pandas',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'Why is `df["net"] = df["gross"] - df["tax"]` dramatically faster than iterating with `df.iterrows()` in Pandas?',
    options: [
      'Vectorized column arithmetic delegates contiguous array operations to compiled C/NumPy loops instead of Python row boxing',
      '`iterrows()` runs over HTTP by default',
      'Column operations skip floating-point precision checks',
      '`iterrows()` sorts the DataFrame on every row',
    ],
    correctIndex: 0,
    explanation: 'Vectorized NumPy/Pandas operations avoid per-row Python object creation overhead and execute in native C.',
  },
  {
    id: 'fastapi-async-blocking',
    skill: 'FastAPI',
    difficulty: 'SENIOR',
    category: 'DEBUGGING',
    prompt: 'What happens if you call a synchronous blocking HTTP/DB client (`requests.get`) inside an `async def` FastAPI endpoint?',
    options: [
      'It stalls the single asyncio event loop thread, blocking concurrent requests until the call returns',
      'FastAPI automatically moves `async def` endpoints into separate Docker containers',
      'Python converts `requests.get` into non-blocking I/O at runtime',
      'It speeds up throughput by skipping event loop scheduling',
    ],
    correctIndex: 0,
    explanation: 'Blocking calls inside an `async def` coroutine freeze the event loop; use async clients (e.g., `httpx.AsyncClient`) or standard `def` threadpool routes.',
  },
  {
    id: 'java-equals-hashcode',
    skill: 'Java',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'If you override `equals()` on a Java domain class used as a `HashMap` key without overriding `hashCode()`, what bug occurs?',
    options: [
      'Two logically equal objects can produce different hash codes, causing `HashMap.get()` to miss existing keys',
      'The JVM refuses to compile any class implementing `Map`',
      'All instances become immutable singletons',
      'Garbage collection leaks static strings',
    ],
    correctIndex: 0,
    explanation: 'Java’s general contract requires equal objects (`a.equals(b)`) to share identical `hashCode()` values so hash buckets align.',
  },
  {
    id: 'security-csrf-samesite',
    skill: 'Cybersecurity',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'Which combination best defends browser cookie-based sessions against Cross-Site Request Forgery (CSRF) and XSS cookie theft?',
    options: [
      '`HttpOnly`, `Secure`, `SameSite=Lax/Strict` cookies paired with anti-CSRF tokens on state-changing requests',
      'Storing session IDs in URL query parameters (`?token=...`)',
      'Using `Access-Control-Allow-Origin: *` with `Allow-Credentials: true`',
      'Encoding cookies in Base64 only',
    ],
    correctIndex: 0,
    explanation: '`HttpOnly` blocks JS cookie reads (mitigating XSS exfiltration), while `SameSite` and CSRF tokens stop forged cross-origin requests.',
  },
  {
    id: 'system-design-rate-limit',
    skill: 'System Design',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'Why is the Sliding Window Log / Token Bucket algorithm preferred over Fixed Window Counters for API rate limiting?',
    options: [
      'Fixed windows allow up to 2x burst traffic across boundary seconds (e.g., end of minute 1 and start of minute 2)',
      'Fixed windows require SQL joins on every packet',
      'Token buckets guarantee 0 ms network latency',
      'Sliding windows disable HTTP 429 responses',
    ],
    correctIndex: 0,
    explanation: 'Fixed window resets allow boundary spikes; token bucket and sliding window smooth traffic fairly across rolling intervals.',
  },
  {
    id: 'testing-mock-boundary',
    skill: 'Testing',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'In automated testing, what is the primary downside of mocking every internal helper inside a unit test?',
    options: [
      'Tests couple tightly to implementation details rather than observable behavior, producing false confidence during refactoring',
      'Mocks prevent assertions from running in parallel',
      'Mocks double the compiled production bundle size',
      'HTTP status codes become randomized',
    ],
    correctIndex: 0,
    explanation: 'Over-mocking tests how collaborators are called rather than verifying real outcomes; reserve doubles for external I/O boundaries.',
  },
  {
    id: 'css-tailwind-layer',
    skill: 'HTML/CSS',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'In modern CSS layouts, when is `min-height: 0` needed on a flex/grid child containing a scrollable `overflow-y: auto` list?',
    options: [
      'Because flex/grid items default to `min-height: auto`, allowing long children to expand past their container instead of scrolling internally',
      'Because `overflow-y: auto` only activates on `<table>` elements',
      'Because browsers ignore `height` unless `min-height: 0` is set on `<body>`',
      'To convert CSS Grid tracks into inline spans',
    ],
    correctIndex: 0,
    explanation: 'Setting `min-height: 0` overrides implicit minimum sizing so flex/grid containers clamp child height and enable inner scrollbars.',
  },
  {
    id: 'dsa-binary-search',
    skill: 'Algorithms',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What precondition must hold to locate a target element in O(log n) using standard binary search?',
    options: [
      'The search space must be ordered/monotonic with respect to the predicate and support O(1) random access',
      'All values must be distinct prime numbers',
      'The data must live in a singly linked list',
      'The array length must be an exact power of 10',
    ],
    correctIndex: 0,
    explanation: 'Binary search halves a contiguous random-access range based on monotonic ordering.',
  },
  {
    id: 'rest-idempotent-put',
    skill: 'REST APIs',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Why is HTTP `PUT` considered idempotent whereas standard `POST` is generally not?',
    options: [
      'Repeating the identical `PUT` request produces the same target resource state, while repeating `POST` typically creates duplicate resources',
      '`PUT` requests cannot carry JSON bodies',
      '`POST` bypasses TLS encryption',
      '`PUT` is automatically cached indefinitely by CDNs',
    ],
    correctIndex: 0,
    explanation: 'Idempotent methods leave server state identical after 1 or N identical replays (barring concurrent external writes).',
  },
  {
    id: 'cicd-canary-deploy',
    skill: 'DevOps',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'What is the goal of a canary deployment compared to an all-at-once rolling cutover?',
    options: [
      'Routing a small percentage (e.g., 5%) of live traffic to the new release to validate error rates/latency before full rollout',
      'Deleting database backups prior to schema migration',
      'Running unit tests directly inside user browsers',
      'Compiling source code on production nodes during peak traffic',
    ],
    correctIndex: 0,
    explanation: 'Canary releases limit blast radius by monitoring live telemetry on a small slice before shifting 100% of traffic.',
  },
];

const ALL_BASE_QUESTIONS: AssessmentQuestion[] = [...QUESTION_BANK, ...EXTRA_QUESTION_BANK];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function shuffleWithRemappedAnswer(q: AssessmentQuestion): AssessmentQuestion {
  const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
  const shuffled = shuffleArray(indexed);
  const nextCorrect = shuffled.findIndex((o) => o.isCorrect);
  return {
    ...q,
    options: shuffled.map((o) => o.text),
    correctIndex: nextCorrect >= 0 ? nextCorrect : 0,
  };
}

function generateParameterizedQuestions(skills: string[], desiredCount: number): AssessmentQuestion[] {
  const normalizedSkills = skills.map((s) => s.trim()).filter(Boolean);
  const lowerSkills = normalizedSkills.map((s) => s.toLowerCase());
  const hasSkill = (keywords: string[]) =>
    lowerSkills.some((s) => keywords.some((kw) => s.includes(kw) || kw.includes(s)));

  const generated: AssessmentQuestion[] = [];
  const seedTag = crypto.randomBytes(3).toString('hex');

  // 1. Dynamic JS / TS / Frontend array pipeline question with fresh numbers every session
  if (hasSkill(['javascript', 'typescript', 'react', 'next', 'node', 'frontend', 'full stack'])) {
    const baseA = crypto.randomInt(2, 6);
    const baseB = crypto.randomInt(3, 8);
    const threshold = crypto.randomInt(6, 13);
    const nums = [baseA, baseA + 2, baseB, baseB + 4, baseA + baseB];
    const mapped = nums.map((n) => n * 2).filter((n) => n > threshold);
    const ans = mapped.reduce((acc, v) => acc + v, 0);
    const d1 = ans + 2;
    const d2 = Math.max(0, ans - 4);
    const d3 = nums.reduce((acc, v) => acc + v, 0) * 2;
    generated.push({
      id: `dyn-js-reduce-${seedTag}`,
      skill: hasSkill(['typescript']) ? 'TypeScript' : 'JavaScript',
      difficulty: 'MID',
      category: 'CODING_LOGIC',
      prompt: `What value does \`result\` evaluate to in this ${hasSkill(['typescript']) ? 'TypeScript' : 'JavaScript'} expression?`,
      codeSnippet: `const items = [${nums.join(', ')}];\nconst result = items\n  .map((n) => n * 2)\n  .filter((n) => n > ${threshold})\n  .reduce((sum, n) => sum + n, 0);`,
      options: [String(ans), String(d1), String(d2), String(d3)],
      correctIndex: 0,
      explanation: `Doubling yields [${nums.map((n) => n * 2).join(', ')}]; keeping values > ${threshold} yields [${mapped.join(', ')}], summing to ${ans}.`,
    });
  }

  // 2. Dynamic Python comprehension with randomized multiplier & modulus
  if (hasSkill(['python', 'django', 'fastapi', 'machine learning', 'data', 'pandas', 'ai'])) {
    const limit = crypto.randomInt(5, 9);
    const mult = crypto.randomInt(2, 5);
    const mod = crypto.randomInt(2, 4);
    const out = Array.from({ length: limit }, (_, idx) => idx)
      .filter((x) => x % mod === 0)
      .map((x) => x * mult);
    const correctStr = `[${out.join(', ')}]`;
    const wrong1 = `[${Array.from({ length: limit }, (_, idx) => idx * mult).slice(0, out.length).join(', ')}]`;
    const wrong2 = `[${out.map((v) => v + 1).join(', ')}]`;
    const wrong3 = `[${Array.from({ length: limit }, (_, idx) => idx).filter((x) => x % mod !== 0).map((x) => x * mult).slice(0, 4).join(', ')}]`;
    generated.push({
      id: `dyn-py-comp-${seedTag}`,
      skill: 'Python',
      difficulty: 'MID',
      category: 'CODING_LOGIC',
      prompt: 'What list is produced by the following Python list comprehension?',
      codeSnippet: `values = [x * ${mult} for x in range(${limit}) if x % ${mod} == 0]\nprint(values)`,
      options: Array.from(new Set([correctStr, wrong1, wrong2, wrong3, `[${out.join(', ')}, ${limit * mult}]`])).slice(0, 4),
      correctIndex: 0,
      explanation: `Indices in range(${limit}) divisible by ${mod} are multiplied by ${mult}, giving ${correctStr}.`,
    });
  }

  // 3. Dynamic SQL GROUP BY / HAVING scenario with randomized threshold
  if (hasSkill(['sql', 'postgres', 'mysql', 'database', 'mongodb', 'backend', 'data'])) {
    const minSpend = crypto.randomInt(4, 9) * 100;
    const minOrders = crypto.randomInt(3, 6);
    generated.push({
      id: `dyn-sql-having-${seedTag}`,
      skill: 'SQL',
      difficulty: 'MID',
      category: 'CODING_LOGIC',
      prompt: `A query filters rows with \`WHERE status = 'PAID'\`, groups by \`customer_id\`, and applies \`HAVING COUNT(*) >= ${minOrders} AND SUM(amount) > ${minSpend}\`. What does \`HAVING\` evaluate?`,
      options: [
        `Aggregate groups meeting at least ${minOrders} paid orders totaling strictly over ${minSpend}`,
        'Individual rows prior to applying the `WHERE status = \'PAID\'` predicate',
        'Only the first customer alphabetically before aggregation runs',
        'Table schema constraints enforced during `INSERT`',
      ],
      correctIndex: 0,
      explanation: '`WHERE` filters raw rows before grouping; `HAVING` filters grouped aggregates after `GROUP BY` completes.',
    });
  }

  // 4. Dynamic ML Precision / Recall numeric question
  if (hasSkill(['machine learning', 'ai', 'data', 'pandas', 'tensorflow', 'pytorch', 'scikit'])) {
    const tp = crypto.randomInt(3, 7) * 10;
    const fp = crypto.randomInt(1, 4) * 10;
    const fn = crypto.randomInt(1, 3) * 10;
    const precision = Math.round((tp / (tp + fp)) * 100);
    const recall = Math.round((tp / (tp + fn)) * 100);
    generated.push({
      id: `dyn-ml-precision-${seedTag}`,
      skill: 'Machine Learning',
      difficulty: 'MID',
      category: 'CODING_LOGIC',
      prompt: `A binary classifier produces TP=${tp}, FP=${fp}, FN=${fn} on a validation split. What are its Precision and Recall (rounded to nearest integer percent)?`,
      options: [
        `Precision ${precision}%, Recall ${recall}%`,
        `Precision ${recall}%, Recall ${precision}%`,
        `Precision ${Math.min(99, precision + 12)}%, Recall ${Math.max(10, recall - 12)}%`,
        `Precision ${Math.round((tp / (tp + fp + fn)) * 100)}%, Recall 100%`,
      ],
      correctIndex: 0,
      explanation: `Precision = TP/(TP+FP) = ${tp}/${tp + fp} (${precision}%), and Recall = TP/(TP+FN) = ${tp}/${tp + fn} (${recall}%).`,
    });
  }

  // 5. Dynamic Distributed Systems exponential backoff calculation
  const baseMs = crypto.randomInt(1, 5) * 100;
  const attempt = crypto.randomInt(3, 5); // 3 or 4
  const expectedDelay = baseMs * Math.pow(2, attempt - 1);
  generated.push({
    id: `dyn-backoff-${seedTag}`,
    skill: normalizedSkills[0] || 'System Design',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: `An API client implements pure exponential backoff starting at ${baseMs}ms on retry #1 (doubling each attempt). Excluding jitter, what is the wait delay before retry #${attempt}?`,
    options: [
      `${expectedDelay}ms`,
      `${baseMs * attempt}ms`,
      `${expectedDelay * 2}ms`,
      `${Math.round(expectedDelay / 2)}ms`,
    ],
    correctIndex: 0,
    explanation: `Retry #${attempt} waits ${baseMs}ms * 2^(${attempt}-1) = ${expectedDelay}ms.`,
  });

  // 6. Generate varied skill-specific scenario MCQs for each chosen/custom skill (rotating angles so no repeat!)
  const angles: Array<{
    key: string;
    category: AssessmentQuestion['category'];
    difficulty: AssessmentQuestion['difficulty'];
    build: (skillName: string) => Omit<AssessmentQuestion, 'id' | 'skill' | 'category' | 'difficulty'>;
  }> = [
    {
      key: 'perf',
      category: 'ARCHITECTURE',
      difficulty: 'SENIOR',
      build: (sk) => ({
        prompt: `When profiling a latency spike in a ${sk} workload under concurrent load, what should you inspect first?`,
        options: [
          `P95/P99 latency traces, lock/I/O wait bottlenecks, and hot-path allocation counts around ${sk}`,
          `Renaming local variables inside ${sk} modules to shorter strings`,
          'Disabling TLS encryption between clients and load balancers',
          'Doubling client retry timeouts without fixing slow downstream calls',
        ],
        correctIndex: 0,
        explanation: `Latency percentiles and I/O/lock flamegraphs reveal the real bottleneck in ${sk} before premature micro-optimizations.`,
      }),
    },
    {
      key: 'debug',
      category: 'DEBUGGING',
      difficulty: 'MID',
      build: (sk) => ({
        prompt: `A ${sk} integration works locally but fails intermittently in production CI/CD. Which diagnostic step isolates root cause fastest?`,
        options: [
          `Reproduce with structured correlation logs, pinned dependency versions, and environment parity checks around ${sk}`,
          'Wrap the failing handler in an empty `catch` block that returns HTTP 200',
          'Re-run the deploy job randomly until it happens to pass once',
          'Delete existing unit tests covering that module',
        ],
        correctIndex: 0,
        explanation: `Environment parity, deterministic dependency locking, and contextual telemetry expose non-deterministic ${sk} failures reliably.`,
      }),
    },
    {
      key: 'sec',
      category: 'CORE_CONCEPT',
      difficulty: 'MID',
      build: (sk) => ({
        prompt: `Which security practice is essential before exposing a new ${sk}-backed endpoint to untrusted external input?`,
        options: [
          `Strict schema validation, least-privilege permissions, and parameterized boundaries for all ${sk} inputs`,
          'Trusting client-supplied role flags from JSON payloads directly',
          'Logging raw secrets to stdout to inspect failing tokens faster',
          'Validating payload fields exclusively in frontend CSS/HTML attributes',
        ],
        correctIndex: 0,
        explanation: `Server-side validation, least-privilege access, and sanitization protect ${sk} boundaries from injection and privilege escalation.`,
      }),
    },
    {
      key: 'maint',
      category: 'CORE_CONCEPT',
      difficulty: 'ENTRY',
      build: (sk) => ({
        prompt: `When designing reusable ${sk} components or modules for a multi-engineer team, what yields the cleanest API boundary?`,
        options: [
          `Explicit typed contracts, isolated side effects, and automated regression tests for ${sk} edge cases`,
          'Sharing mutable global singletons across unrelated features',
          'Coupling presentation markup directly to raw database credentials',
          'Omitting error states from return contracts',
        ],
        correctIndex: 0,
        explanation: `Explicit interfaces and regression coverage let teams evolve ${sk} internals safely without breaking callers.`,
      }),
    },
  ];

  const shuffledSkills = shuffleArray(normalizedSkills);
  const shuffledAngles = shuffleArray(angles);
  let idx = 0;
  while (generated.length < desiredCount && shuffledSkills.length > 0 && idx < shuffledSkills.length * shuffledAngles.length) {
    const skillName = shuffledSkills[idx % shuffledSkills.length];
    const angle = shuffledAngles[Math.floor(idx / shuffledSkills.length) % shuffledAngles.length];
    const built = angle.build(skillName);
    generated.push({
      id: `dyn-${skillName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${angle.key}-${seedTag}-${idx}`,
      skill: skillName,
      difficulty: angle.difficulty,
      category: angle.category,
      ...built,
    });
    idx += 1;
  }

  return generated;
}

async function generateAIMcqsForSkills(
  skills: string[],
  count: number,
  excludePrompts: string[] = []
): Promise<AssessmentQuestion[]> {
  const geminiKey = config.GEMINI_API_KEY;
  const openaiKey = config.OPENAI_API_KEY;
  if (!geminiKey && !openaiKey) {
    return [];
  }

  const nonce = crypto.randomBytes(4).toString('hex');
  const systemPrompt =
    'You are a senior technical interviewer generating rigorous, unambiguous multiple-choice questions (MCQs). Output ONLY valid JSON (an array of objects) with zero markdown commentary.';
  const userPrompt = `Generate ${count} unique technical MCQs tailored specifically to these candidate skills: ${skills.join(', ')}.
Variety seed: ${nonce} (create fresh scenarios, different numbers/snippets than standard trivia).
${excludePrompts.length > 0 ? `Avoid repeating these previously asked prompts:\n- ${excludePrompts.slice(0, 12).join('\n- ')}` : ''}

Return a strict JSON array of ${count} objects, each with:
{
  "skill": "<one of the candidate skills>",
  "difficulty": "ENTRY" | "MID" | "SENIOR",
  "category": "CODING_LOGIC" | "ARCHITECTURE" | "CORE_CONCEPT" | "DEBUGGING",
  "prompt": "<clear question stem>",
  "codeSnippet": "<optional short code snippet or null>",
  "options": ["<opt0>", "<opt1>", "<opt2>", "<opt3>"],
  "correctIndex": <0|1|2|3>,
  "explanation": "<1 sentence why correct>"
}`;

  const parseAiJson = (rawText: string): AssessmentQuestion[] => {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned);
    const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
    const valid: AssessmentQuestion[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const q = items[i];
      if (
        q &&
        typeof q.prompt === 'string' &&
        q.prompt.trim().length > 15 &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((opt: any) => typeof opt === 'string' && opt.trim().length > 0) &&
        typeof q.correctIndex === 'number' &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
      ) {
        valid.push({
          id: `ai-${nonce}-${i}`,
          skill: typeof q.skill === 'string' && q.skill.trim() ? q.skill.trim() : skills[0] || 'Engineering',
          difficulty: ['ENTRY', 'MID', 'SENIOR', 'LEAD'].includes(q.difficulty) ? q.difficulty : 'MID',
          category: ['CODING_LOGIC', 'ARCHITECTURE', 'CORE_CONCEPT', 'DEBUGGING'].includes(q.category)
            ? q.category
            : 'CORE_CONCEPT',
          prompt: q.prompt.trim(),
          ...(typeof q.codeSnippet === 'string' && q.codeSnippet.trim() ? { codeSnippet: q.codeSnippet } : {}),
          options: q.options.map((o: string) => o.trim()),
          correctIndex: q.correctIndex,
          explanation: typeof q.explanation === 'string' && q.explanation.trim()
            ? q.explanation.trim()
            : 'Verified against production engineering principles.',
        });
      }
    }
    return valid;
  };

  try {
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
          }),
          signal: AbortSignal.timeout(5500),
        }
      );
      if (res.ok) {
        const data: any = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === 'string') {
          const parsed = parseAiJson(text);
          if (parsed.length > 0) return parsed;
        }
      }
    }

    if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.9,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(5500),
      });
      if (res.ok) {
        const data: any = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === 'string') {
          const parsed = parseAiJson(text);
          if (parsed.length > 0) return parsed;
        }
      }
    }
  } catch {
    // Gracefully fall back to multi-variety dynamic + curated generator
  }

  return [];
}

function parseSkillList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return String(raw)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export class AssessmentService {
  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Build a varied, shuffled skill-matched MCQ test directly from candidate-selected/custom skills.
   */
  buildQuestionsForSkills(
    skills: string[],
    count: number = 17,
    excludeIds: string[] = []
  ): AssessmentQuestion[] {
    const normalized = skills.map((s) => s.trim()).filter(Boolean);
    const lowerSkills = normalized.map((s) => s.toLowerCase());
    const excludedSet = new Set(excludeIds);

    const isMatched = (q: AssessmentQuestion) => {
      const qSkill = q.skill.toLowerCase();
      return lowerSkills.some(
        (s) =>
          s.includes(qSkill) ||
          qSkill.includes(s) ||
          (qSkill === 'html/css' && (s.includes('html') || s.includes('css') || s.includes('tailwind'))) ||
          (qSkill === 'algorithms' && (s.includes('dsa') || s.includes('algorithm')))
      );
    };

    const matchedPool = ALL_BASE_QUESTIONS.filter(isMatched);
    const unseenMatched = shuffleArray(matchedPool.filter((q) => !excludedSet.has(q.id)));
    const seenMatched = shuffleArray(matchedPool.filter((q) => excludedSet.has(q.id)));

    const dynamicQuestions = shuffleArray(generateParameterizedQuestions(normalized, Math.max(8, count)));

    const generalPool = ALL_BASE_QUESTIONS.filter((q) => !isMatched(q));
    const unseenGeneral = shuffleArray(generalPool.filter((q) => !excludedSet.has(q.id)));
    const seenGeneral = shuffleArray(generalPool.filter((q) => excludedSet.has(q.id)));

    const combined: AssessmentQuestion[] = [];
    const seenPrompts = new Set<string>();
    const pushUnique = (q: AssessmentQuestion) => {
      if (combined.length >= count) return;
      const key = q.prompt.trim().toLowerCase();
      if (combined.some((c) => c.id === q.id) || seenPrompts.has(key)) return;
      seenPrompts.add(key);
      combined.push(shuffleWithRemappedAnswer(q));
    };

    // Ensure every requested skill gets fair initial coverage (exact skill match first)
    const findQuestionForSkill = (pool: AssessmentQuestion[], sl: string) =>
      pool.find((q) => q.skill.toLowerCase() === sl) ||
      pool.find((q) => {
        const qs = q.skill.toLowerCase();
        return sl.includes(qs) || qs.includes(sl);
      });

    for (const rawSkill of normalized) {
      const sl = rawSkill.toLowerCase();
      const firstForSkill =
        findQuestionForSkill(unseenMatched, sl) ||
        findQuestionForSkill(dynamicQuestions, sl) ||
        findQuestionForSkill(seenMatched, sl);
      if (firstForSkill) pushUnique(firstForSkill);
    }

    // Blend dynamic randomized challenges + matched unseen curated + general unseen
    const halfDynamic = Math.min(dynamicQuestions.length, Math.max(4, Math.ceil(count * 0.4)));
    for (let i = 0; i < halfDynamic; i += 1) pushUnique(dynamicQuestions[i]);
    for (const q of unseenMatched) pushUnique(q);
    for (let i = halfDynamic; i < dynamicQuestions.length; i += 1) pushUnique(dynamicQuestions[i]);
    for (const q of unseenGeneral) pushUnique(q);
    for (const q of seenMatched) pushUnique(q);
    for (const q of seenGeneral) pushUnique(q);

    return combined.slice(0, Math.max(4, Math.min(count, combined.length)));
  }

  /**
   * Generate a candidate self-verification MCQ session (15-20 AI/varied MCQs, 60-min limit).
   * Enforces one-time skill confirmation lock & blocks retakes unless Admin approves.
   */
  async startSelfSkillTest(input: {
    candidateId?: string | null;
    userEmail?: string;
    skills: string[];
    questionCount?: number;
  }) {
    let cleanSkills = Array.from(new Set(input.skills.map((s) => s.trim()).filter(Boolean)));
    let candidate: any = null;
    let excludeIds: string[] = [];
    let excludePrompts: string[] = [];

    if (input.candidateId) {
      candidate = await prisma.candidate.findUnique({ where: { id: input.candidateId } });
      if (candidate) {
        if (candidate.skillTestCompleted && !candidate.canRetakeSkillTest) {
          throw new Error(
            'You have already completed the skill verification test. Request Admin approval to update skills and retake the test.'
          );
        }

        // If skills are already locked and candidate does not have an active retake unlock, enforce stored locked skills
        const storedSkills = parseSkillList(candidate.skills);
        if (candidate.skillsLocked && !candidate.canRetakeSkillTest && storedSkills.length > 0) {
          cleanSkills = Array.from(new Set(storedSkills));
        }

        try {
          const parsedSeen = candidate.skillTestQuestionsSeen
            ? JSON.parse(candidate.skillTestQuestionsSeen)
            : [];
          if (Array.isArray(parsedSeen)) {
            excludeIds = parsedSeen.map(String);
          }
        } catch {
          excludeIds = [];
        }
      }
    }

    if (cleanSkills.length === 0) {
      throw new Error('Select or write at least one skill before starting the test.');
    }

    // Also inspect recent sessions from other candidates to avoid giving the exact same opening set
    const recentSessions = await ((prisma as any).skillTestSession?.findMany?.({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { questionsJson: true },
    }) ?? Promise.resolve([]));

    for (const sess of recentSessions || []) {
      try {
        const qs = JSON.parse(sess.questionsJson || '[]');
        if (Array.isArray(qs)) {
          for (const q of qs) {
            if (q?.id && excludeIds.length < 40) excludeIds.push(String(q.id));
            if (q?.prompt && excludePrompts.length < 15) excludePrompts.push(String(q.prompt));
          }
        }
      } catch {
        // Ignore malformed session json
      }
    }

    // Strictly calibrate between 15 and 20 questions
    const targetCount =
      typeof input.questionCount === 'number' && !Number.isNaN(input.questionCount)
        ? Math.max(15, Math.min(20, input.questionCount))
        : 15 + crypto.randomInt(0, 6);

    // Attempt live AI synthesis for half to two-thirds of the exam, blended with multi-variety algorithmic + curated MCQs
    const aiBatchSize = Math.min(12, Math.max(8, Math.floor(targetCount * 0.6)));
    const aiQuestionsRaw = await generateAIMcqsForSkills(cleanSkills, aiBatchSize, excludePrompts);
    const aiQuestions = aiQuestionsRaw.map((q) => shuffleWithRemappedAnswer(q));

    const remainingNeeded = Math.max(0, targetCount - aiQuestions.length);
    const localQuestions =
      remainingNeeded > 0
        ? this.buildQuestionsForSkills(cleanSkills, targetCount, excludeIds).filter(
            (lq) => !aiQuestions.some((aq) => aq.prompt.toLowerCase() === lq.prompt.toLowerCase())
          )
        : [];

    const finalQuestions = shuffleArray([...aiQuestions, ...localQuestions]).slice(0, targetCount);

    // Auto-confirm & lock skills when starting test if not already locked
    if (candidate) {
      await prisma.candidate.update({
        where: { id: candidate.id },
        data: {
          skills: JSON.stringify(cleanSkills),
          skillsLocked: true,
          skillsLockedAt: candidate.skillsLockedAt || new Date(),
        },
      });
    }

    const durationMinutes = 60;
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    const fallbackSessionId = `SELF-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    const createdSession = await ((prisma as any).skillTestSession?.create?.({
      data: {
        candidateId: candidate?.id || input.candidateId,
        skillsSnapshot: JSON.stringify(cleanSkills),
        durationMinutes,
        questionsJson: JSON.stringify(finalQuestions),
        totalQuestions: finalQuestions.length,
        status: 'IN_PROGRESS',
        startedAt: new Date(),
        expiresAt,
      },
    }) ?? Promise.resolve(null));

    const sessionId = createdSession?.id || fallbackSessionId;

    await auditService.log({
      userEmail: input.userEmail || null,
      role: 'CANDIDATE',
      event: 'SKILL_SELF_TEST_STARTED',
      endpoint: '/api/assessments/self-test/start',
      method: 'POST',
      statusCode: 200,
      reason: `Started 60-min proctored MCQ test (${finalQuestions.length} questions, aiGenerated=${aiQuestions.length}) for skills: ${cleanSkills.join(', ')}`,
    });

    return {
      sessionId,
      title: `Skill Verification Test (${cleanSkills.slice(0, 3).join(', ')}${cleanSkills.length > 3 ? ` +${cleanSkills.length - 3}` : ''})`,
      durationMinutes,
      expiresAt,
      skills: cleanSkills,
      skillsLocked: true,
      aiGeneratedCount: aiQuestions.length,
      totalQuestions: finalQuestions.length,
      questions: finalQuestions.map((q) => ({
        id: q.id,
        skill: q.skill,
        difficulty: q.difficulty,
        category: q.category,
        prompt: q.prompt,
        codeSnippet: q.codeSnippet,
        options: q.options,
      })),
    };
  }

  /**
   * Grade and record a candidate self-verification MCQ test, lock result, and assign Tier A-D badge.
   */
  async submitSelfSkillTest(input: {
    candidateId?: string | null;
    userEmail?: string;
    sessionId: string;
    skills: string[];
    questionIds: string[];
    answers: Record<string, number>;
    proctoring?: {
      cameraGranted?: boolean;
      fullscreenUsed?: boolean;
      tabSwitchCount?: number;
      fullscreenExitCount?: number;
      autoSubmitted?: boolean;
    };
  }) {
    let candidate: any = null;
    if (input.candidateId) {
      candidate = await prisma.candidate.findUnique({
        where: { id: input.candidateId },
        include: { linkedUser: { select: { id: true } } },
      });
      if (candidate && candidate.skillTestCompleted && !candidate.canRetakeSkillTest) {
        throw new Error(
          'Your skill test result is locked. Request Admin approval to update skills and retake.'
        );
      }
    }

    // Load authoritative server-side questions from SkillTestSession when persisted
    const storedSession = await ((prisma as any).skillTestSession?.findUnique?.({
      where: { id: input.sessionId },
    }) ?? Promise.resolve(null));

    if (storedSession && storedSession.status === 'COMPLETED') {
      throw new Error('This skill test session has already been submitted.');
    }

    const cleanSkills = Array.from(new Set(input.skills.map((s) => s.trim()).filter(Boolean)));
    let evaluatedQuestions: AssessmentQuestion[] = [];

    if (storedSession?.questionsJson) {
      try {
        const parsedSessionQuestions = JSON.parse(storedSession.questionsJson);
        if (Array.isArray(parsedSessionQuestions)) {
          evaluatedQuestions = parsedSessionQuestions;
        }
      } catch {
        evaluatedQuestions = [];
      }
    }

    if (evaluatedQuestions.length === 0) {
      const pool = this.buildQuestionsForSkills(
        cleanSkills,
        Math.max(input.questionIds.length, ALL_BASE_QUESTIONS.length + 10)
      );
      const questionMap = new Map(pool.map((q) => [q.id, q]));
      evaluatedQuestions = input.questionIds
        .map((id) => questionMap.get(id))
        .filter((q): q is AssessmentQuestion => Boolean(q));
    }

    if (evaluatedQuestions.length === 0) {
      throw new Error('No valid test questions were found for this session.');
    }

    let correctCount = 0;
    const breakdown = evaluatedQuestions.map((q) => {
      const selected = typeof input.answers?.[q.id] === 'number' ? input.answers[q.id] : -1;
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correctCount += 1;
      return {
        id: q.id,
        skill: q.skill,
        prompt: q.prompt,
        options: q.options,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = evaluatedQuestions.length;
    const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
    const badgeTier = calculateSkillBadgeTier(scorePercentage);
    const badgeLabel = formatTierLabel(badgeTier);
    const completedAt = new Date();
    const title = `Skill Verification Test (${cleanSkills.slice(0, 3).join(', ')}${cleanSkills.length > 3 ? ` +${cleanSkills.length - 3}` : ''})`;

    if (storedSession) {
      await ((prisma as any).skillTestSession?.update?.({
        where: { id: storedSession.id },
        data: {
          answersJson: JSON.stringify(input.answers || {}),
          scorePercentage,
          correctCount,
          totalQuestions,
          badgeTier,
          tabSwitchCount: input.proctoring?.tabSwitchCount ?? 0,
          status: 'COMPLETED',
          completedAt,
        },
      }) ?? Promise.resolve(null));
    }

    let savedAssessmentId: string | null = null;
    if (candidate) {
      let existingSeen: string[] = [];
      try {
        const parsedSeen = candidate.skillTestQuestionsSeen
          ? JSON.parse(candidate.skillTestQuestionsSeen)
          : [];
        if (Array.isArray(parsedSeen)) existingSeen = parsedSeen.map(String);
      } catch {
        existingSeen = [];
      }
      const nextSeen = Array.from(
        new Set([...existingSeen, ...evaluatedQuestions.map((q) => q.id)])
      ).slice(-120);

      await prisma.candidate.update({
        where: { id: candidate.id },
        data: {
          score: scorePercentage,
          skillsLocked: true,
          skillsLockedAt: candidate.skillsLockedAt || completedAt,
          skillTestCompleted: true,
          canRetakeSkillTest: false,
          skillBadgeTier: badgeTier,
          skillTestScore: scorePercentage,
          skillTestTakenAt: completedAt,
          skillTestQuestionsSeen: JSON.stringify(nextSeen),
        },
      });

      // Mark any approved skill update request as fulfilled cleanly
      await ((prisma as any).skillUpdateRequest?.updateMany?.({
        where: { candidateId: candidate.id, status: 'APPROVED' },
        data: { status: 'FULFILLED' },
      }) ?? Promise.resolve(null));

      const referenceJob = await prisma.job.findFirst({ orderBy: { createdAt: 'desc' } });
      if (referenceJob) {
        const tokenHash = this.hashToken(input.sessionId);
        const created = await prisma.skillAssessment.create({
          data: {
            candidateId: candidate.id,
            jobId: referenceJob.id,
            tokenHash,
            title,
            difficulty: 'MID',
            durationMinutes: 60,
            questionsJson: JSON.stringify(evaluatedQuestions),
            answersJson: JSON.stringify(input.answers || {}),
            scorePercentage,
            correctCount,
            totalQuestions,
            status: 'COMPLETED',
            invitedBy: 'Candidate Self-Verification',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            startedAt: storedSession?.startedAt || completedAt,
            completedAt,
          },
        });
        savedAssessmentId = created.id;
      }

      if (candidate.linkedUser?.id) {
        await notificationService
          .createNotification({
            userId: candidate.linkedUser.id,
            title: `Skill Badge Earned: ${badgeLabel}`,
            message: `You scored ${scorePercentage}% (${correctCount}/${totalQuestions}) on your verified skill test and earned ${badgeLabel}.`,
            type: 'SUCCESS',
            link: '/dashboard/candidate',
          })
          .catch(() => {});
      }
    }

    await auditService.log({
      userEmail: input.userEmail || null,
      role: 'CANDIDATE',
      event: 'SKILL_SELF_TEST_COMPLETED',
      endpoint: '/api/assessments/self-test/submit',
      method: 'POST',
      statusCode: 200,
      reason: `Completed skill verification test (${scorePercentage}%, ${correctCount}/${totalQuestions}, ${badgeTier}). Camera=${Boolean(input.proctoring?.cameraGranted)}, TabSwitches=${input.proctoring?.tabSwitchCount ?? 0}, FullscreenExits=${input.proctoring?.fullscreenExitCount ?? 0}`,
    });

    return {
      id: savedAssessmentId || input.sessionId,
      title,
      skills: cleanSkills,
      scorePercentage,
      correctCount,
      totalQuestions,
      badgeTier,
      badgeLabel,
      skillsLocked: true,
      skillTestCompleted: true,
      canRetakeSkillTest: false,
      completedAt,
      proctoring: input.proctoring || {},
      breakdown,
    };
  }

  /**
   * Select up to `count` varied questions calibrated to the job's required, preferred & requirement skills
   */
  buildQuestionsForJob(
    job: {
      title: string;
      skills?: string | null;
      preferredSkills?: string | null;
      requirements?: string | null;
      level?: string | null;
    },
    count: number = 18,
    excludeIds: string[] = []
  ): AssessmentQuestion[] {
    const jobSkills = Array.from(
      new Set([
        ...parseSkillList(job.skills),
        ...parseSkillList(job.preferredSkills),
        ...parseSkillList(job.requirements),
      ])
    );
    const seedSkills = jobSkills.length > 0 ? jobSkills : [job.title || 'Software Engineering'];
    return this.buildQuestionsForSkills(seedSkills, Math.max(3, count), excludeIds);
  }

  async assignAssessment(input: {
    candidateId: string;
    jobId: string;
    applicationId?: string;
    title?: string;
    durationMinutes?: number;
    questionCount?: number;
    expiresInDays?: number;
    invitedBy?: string;
  }) {
    const [candidate, job] = await Promise.all([
      prisma.candidate.findUnique({
        where: { id: input.candidateId },
        include: { linkedUser: { select: { id: true } } },
      }),
      prisma.job.findUnique({ where: { id: input.jobId } }),
    ]);

    if (!candidate) throw new Error('Candidate not found.');
    if (!job) throw new Error('Job not found.');

    const targetCount =
      typeof input.questionCount === 'number' && !Number.isNaN(input.questionCount)
        ? Math.max(3, input.questionCount)
        : 18 + crypto.randomInt(0, 3); // 18-20 questions by default

    const jobSkillPool = Array.from(
      new Set([
        ...parseSkillList(job.skills),
        ...parseSkillList((job as any).preferredSkills),
        ...parseSkillList(job.requirements),
      ])
    );
    const effectiveSkills =
      jobSkillPool.length > 0 ? jobSkillPool : [job.title || 'Software Engineering'];

    // Inspect recent assessments for this job so each candidate receives non-identical MCQs
    const recentJobAssessments = await ((prisma as any).skillAssessment?.findMany?.({
      where: { jobId: job.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { questionsJson: true },
    }) ?? Promise.resolve([]));

    const excludeIds: string[] = [];
    const excludePrompts: string[] = [];
    for (const prev of recentJobAssessments || []) {
      try {
        const parsed = JSON.parse(prev.questionsJson || '[]');
        if (Array.isArray(parsed)) {
          for (const q of parsed) {
            if (q?.id && excludeIds.length < 45) excludeIds.push(String(q.id));
            if (q?.prompt && excludePrompts.length < 15) excludePrompts.push(String(q.prompt));
          }
        }
      } catch {
        // Ignore malformed json
      }
    }

    const aiBatch = targetCount >= 10 ? Math.min(12, Math.max(8, Math.ceil(targetCount * 0.6))) : 0;
    const aiQuestionsRaw =
      aiBatch > 0 ? await generateAIMcqsForSkills(effectiveSkills, aiBatch, excludePrompts) : [];
    const aiQuestions = aiQuestionsRaw.map((q) => shuffleWithRemappedAnswer(q));

    const localQuestions = this.buildQuestionsForJob(job as any, targetCount, excludeIds).filter(
      (lq) => !aiQuestions.some((aq) => aq.prompt.toLowerCase() === lq.prompt.toLowerCase())
    );
    const mcqQuestions = shuffleArray([...aiQuestions, ...localQuestions])
      .slice(0, targetCount)
      .map((q) => ({ ...q, type: 'MCQ' as const }));

    // Append 2 unique voice-only questions tailored to job role & skills alongside the 18-20 MCQs
    const voiceTemplates: Array<(sk: string, secondSk: string, seedNum: number) => AssessmentQuestion> = [
      (sk, secondSk, seedNum) => ({
        id: `voice-arch-${crypto.randomBytes(4).toString('hex')}`,
        skill: sk,
        difficulty: (job.level as any) || 'MID',
        category: 'VOICE_COMMUNICATION',
        type: 'VOICE',
        prompt: `Voice Question: Explain verbally how you would architect a scalable ${job.title} module using ${sk}${secondSk ? ` and ${secondSk}` : ''} to handle ${seedNum * 1000} requests/minute, including fault tolerance and observability.`,
        options: [],
        correctIndex: -1,
        expectedKeywords: [sk.toLowerCase(), secondSk?.toLowerCase(), 'cache', 'retry', 'monitor', 'scale', 'latency', 'error', 'database'].filter(Boolean) as string[],
        minDurationSeconds: 8,
        explanation: 'Evaluates spoken architectural reasoning, fault-tolerance tradeoffs, and observability depth.',
      }),
      (sk, secondSk, seedNum) => ({
        id: `voice-debug-${crypto.randomBytes(4).toString('hex')}`,
        skill: secondSk || sk,
        difficulty: (job.level as any) || 'MID',
        category: 'VOICE_COMMUNICATION',
        type: 'VOICE',
        prompt: `Voice Question: Describe a production outage or severe bug involving ${secondSk || sk} under ${seedNum * 250} concurrent users—walk through your root-cause diagnosis steps, hotfix strategy, and preventive tests.`,
        options: [],
        correctIndex: -1,
        expectedKeywords: [sk.toLowerCase(), secondSk?.toLowerCase(), 'log', 'reproduce', 'rollback', 'test', 'root', 'metric', 'fix'].filter(Boolean) as string[],
        minDurationSeconds: 8,
        explanation: 'Evaluates real-world debugging methodology, incident triage communication, and prevention.',
      }),
      (sk, secondSk, seedNum) => ({
        id: `voice-tradeoff-${crypto.randomBytes(4).toString('hex')}`,
        skill: sk,
        difficulty: (job.level as any) || 'MID',
        category: 'VOICE_COMMUNICATION',
        type: 'VOICE',
        prompt: `Voice Question: Compare performance vs. maintainability tradeoffs when scaling a ${sk}-based workflow by ${seedNum}x in a ${job.department || 'production'} team—what would you optimize first and why?`,
        options: [],
        correctIndex: -1,
        expectedKeywords: [sk.toLowerCase(), secondSk?.toLowerCase(), 'performance', 'latency', 'complexity', 'index', 'profile', 'cache', 'team'].filter(Boolean) as string[],
        minDurationSeconds: 8,
        explanation: 'Evaluates senior engineering tradeoff articulation and prioritization in speech.',
      }),
    ];

    const shuffledVoiceBuilders = shuffleArray(voiceTemplates);
    const voiceQuestions: AssessmentQuestion[] =
      targetCount >= 10
        ? [0, 1].map((idx) => {
            const primarySkill = effectiveSkills[idx % effectiveSkills.length] || job.title;
            const secondarySkill = effectiveSkills[(idx + 1) % effectiveSkills.length] || primarySkill;
            const seedNum = crypto.randomInt(2, 9);
            return shuffledVoiceBuilders[idx](primarySkill, secondarySkill, seedNum);
          })
        : [];

    // Append 1 interactive Coding Sandbox challenge + 1 System Design Architecture sandbox challenge for full assessments
    const sandboxQuestions: AssessmentQuestion[] = [];
    if (targetCount >= 10) {
      const codingPick =
        CODING_SANDBOX_BANK[crypto.randomInt(0, CODING_SANDBOX_BANK.length)];
      sandboxQuestions.push({
        id: `code-${codingPick.id}-${crypto.randomBytes(3).toString('hex')}`,
        skill: codingPick.skill,
        difficulty: codingPick.difficulty,
        category: 'CODING_LOGIC',
        type: 'CODING',
        language: 'javascript',
        functionName: codingPick.functionName,
        prompt: codingPick.prompt,
        starterCode: codingPick.starterCode,
        testCases: codingPick.testCases,
        expectedKeywords: codingPick.expectedKeywords,
        options: [],
        correctIndex: -1,
        explanation: codingPick.explanation,
      });

      const primaryArchSkill = effectiveSkills[0] || job.title;
      const secondaryArchSkill = effectiveSkills[1] || 'Distributed Systems';
      sandboxQuestions.push({
        id: `sysdesign-${crypto.randomBytes(4).toString('hex')}`,
        skill: primaryArchSkill,
        difficulty: (job.level as any) || 'MID',
        category: 'ARCHITECTURE',
        type: 'CODING',
        language: 'system_design',
        prompt: `System Design Sandbox: Architect an end-to-end production workflow for a ${job.title} module handling high-throughput ${primaryArchSkill} and ${secondaryArchSkill} workloads. Outline your APIs, storage/indexing strategy, caching/queueing layer, and failure recovery.`,
        starterCode: [
          `# System Design Blueprint (${job.title})`,
          ``,
          `## 1. Core APIs & Request Flow`,
          `- Endpoints & auth boundary:`,
          ``,
          `## 2. Data Model, Storage & Indexing`,
          `- Primary database tables/indexes & retention:`,
          ``,
          `## 3. Scaling, Caching & Async Queues`,
          `- Bottlenecks, Redis cache invalidation, worker queues:`,
          ``,
          `## 4. Fault Tolerance & Observability`,
          `- Retries/circuit-breakers, SLO metrics, alerting:`,
        ].join('\n'),
        rubricCriteria: [
          'Clear API contract & tenant/auth isolation',
          'Database schema + index design for high read/write throughput',
          'Caching / async queue decoupling strategy',
          'Graceful degradation, idempotency, and observability metrics',
        ],
        expectedKeywords: [
          'api',
          'database',
          'index',
          'cache',
          'queue',
          'retry',
          'latency',
          'monitor',
          primaryArchSkill.toLowerCase(),
        ],
        options: [],
        correctIndex: -1,
        explanation:
          'Evaluates structured system architecture reasoning across data modeling, scaling bottlenecks, fault tolerance, and observability.',
      });
    }

    const questions = [...mcqQuestions, ...voiceQuestions, ...sandboxQuestions];

    const rawToken = `ASSESS-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const tokenHash = this.hashToken(rawToken);
    const expiresInDays = input.expiresInDays ?? 7;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    const durationMinutes = input.durationMinutes ?? 60;
    const title = input.title?.trim() || `${job.title} — Pre-Interview Skill Assessment`;

    const assessment = await prisma.skillAssessment.create({
      data: {
        candidateId: candidate.id,
        jobId: job.id,
        applicationId: input.applicationId || null,
        tokenHash,
        title,
        difficulty: job.level || 'MID',
        durationMinutes,
        questionsJson: JSON.stringify(questions),
        totalQuestions: questions.length,
        status: 'PENDING',
        invitedBy: input.invitedBy || 'Recruitment Team',
        expiresAt,
      },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true } },
      },
    });

    const appBaseUrl = (config.APP_URL || config.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );
    const assessmentUrl = `${appBaseUrl}/assessment/${rawToken}`;

    const subject = `Pre-Interview Skill Assessment & Key: ${job.title}`;
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 32px; border-radius: 14px; border: 1px solid #334155;">
        <div style="font-size: 12px; font-weight: 700; color: #818cf8; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 8px;">Pre-Interview Technical Assessment</div>
        <h1 style="margin: 0 0 12px 0; font-size: 20px; color: #f8fafc;">Hello ${candidate.firstName},</h1>
        <p style="margin: 0 0 16px 0; font-size: 14px; color: #cbd5e1; line-height: 1.6;">
          You have been invited to complete the <strong>${title}</strong> for the <strong>${job.title}</strong> (${job.department}) position. Your score determines eligibility for the next interview round (minimum ${PRE_INTERVIEW_PASS_THRESHOLD}% required).
        </p>
        <div style="background: #111827; border: 1px solid #C89B3C; border-radius: 10px; padding: 14px 16px; margin: 16px 0;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #C89B3C; font-weight: 700;">Your Assessment Key (Enter on Candidate Dashboard)</div>
          <div style="margin-top: 6px; font-family: monospace; font-size: 16px; font-weight: 700; color: #f8fafc; letter-spacing: 0.5px;">${rawToken}</div>
        </div>
        <div style="background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; margin: 18px 0; font-size: 13px;">
          <div><strong>Format:</strong> ${mcqQuestions.length} Job-Skill MCQs${voiceQuestions.length > 0 ? ` + ${voiceQuestions.length} Voice-Only Questions` : ''}</div>
          <div style="margin-top: 4px;"><strong>Proctoring:</strong> Camera, Microphone &amp; Fullscreen Tab-Lock required</div>
          <div style="margin-top: 4px;"><strong>Time Limit:</strong> ${durationMinutes} minutes</div>
          <div style="margin-top: 4px;"><strong>Pass Threshold:</strong> ${PRE_INTERVIEW_PASS_THRESHOLD}% for Interview Round Eligibility</div>
          <div style="margin-top: 4px;"><strong>Expires:</strong> ${expiresAt.toDateString()}</div>
        </div>
        <p style="margin: 22px 0;">
          <a href="${assessmentUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">Start Skill Assessment &rarr;</a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">You can also sign in to your Candidate Dashboard and paste your Assessment Key <strong>${rawToken}</strong>, or open: ${assessmentUrl}</p>
      </div>
    `;

    const emailResult = await emailService
      .sendEmail({
        to: candidate.email,
        subject,
        html,
        text: `Hello ${candidate.firstName}, complete your ${title} (${questions.length} questions, ${durationMinutes} mins, pass score ${PRE_INTERVIEW_PASS_THRESHOLD}%). Assessment Key: ${rawToken}. Enter this key in your Candidate Dashboard or open: ${assessmentUrl}`,
        templateType: 'CUSTOM',
        candidateId: candidate.id,
        applicationId: input.applicationId,
        jobId: job.id,
      })
      .catch(() => ({ success: false, status: 'FAILED' as const, error: 'Email delivery error' }));

    if (candidate.linkedUser?.id) {
      await notificationService
        .createNotification({
          userId: candidate.linkedUser.id,
          title: `Skill Assessment Assigned: ${job.title}`,
          message: `Key: ${rawToken} · Complete your ${durationMinutes}-minute assessment (${questions.length} job-skill MCQs) to qualify for the interview round.`,
          type: 'ACTION',
          link: `/assessment/${rawToken}`,
        })
        .catch(() => {});
    }

    await auditService.log({
      userEmail: input.invitedBy || null,
      event: 'SKILL_ASSESSMENT_ASSIGNED',
      endpoint: '/api/assessments/assign',
      method: 'POST',
      statusCode: 201,
      reason: `Assigned ${questions.length}-question assessment "${title}" (AI=${aiQuestions.length}) to ${candidate.email}`,
    });

    return {
      assessment: this.sanitizeAssessmentForStaff(assessment),
      assessmentUrl,
      token: rawToken,
      assessmentKey: rawToken,
      emailDelivery: {
        sent: emailResult.success && emailResult.status !== 'FAILED',
        status: emailResult.status,
      },
    };
  }

  private sanitizeAssessmentForStaff(a: any) {
    const { tokenHash: _th, questionsJson: _qj, answersJson, ...rest } = a;
    const isCompleted = a.status === 'COMPLETED';
    const eligibleForInterview =
      isCompleted && typeof a.scorePercentage === 'number'
        ? a.scorePercentage >= PRE_INTERVIEW_PASS_THRESHOLD
        : null;

    let proctoring: ProctoringTelemetry | null = null;
    let voiceResponsesCount = 0;
    let codingResponsesCount = 0;
    if (answersJson) {
      try {
        const parsed = JSON.parse(answersJson);
        if (parsed && typeof parsed === 'object') {
          if (parsed.proctoring) proctoring = parsed.proctoring;
          if (parsed.voiceResponses && typeof parsed.voiceResponses === 'object') {
            voiceResponsesCount = Object.keys(parsed.voiceResponses).length;
          }
          if (parsed.codingResponses && typeof parsed.codingResponses === 'object') {
            codingResponsesCount = Object.keys(parsed.codingResponses).length;
          }
        }
      } catch {
        // Ignore legacy format
      }
    }

    return {
      ...rest,
      eligibleForInterview,
      passThreshold: PRE_INTERVIEW_PASS_THRESHOLD,
      proctoring,
      voiceResponsesCount,
      codingResponsesCount,
    };
  }

  async listAssessmentsForStaff(filters?: {
    jobId?: string;
    candidateId?: string;
    status?: string;
  }) {
    const where: any = {};
    if (filters?.jobId && filters.jobId !== 'ALL') where.jobId = filters.jobId;
    if (filters?.candidateId) where.candidateId = filters.candidateId;
    if (filters?.status && filters.status !== 'ALL') where.status = filters.status;

    const list = await prisma.skillAssessment.findMany({
      where,
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((item) => this.sanitizeAssessmentForStaff(item));
  }

  async listAssessmentsForCandidate(candidateId?: string | null) {
    if (!candidateId) return [];
    const list = await prisma.skillAssessment.findMany({
      where: { candidateId },
      include: {
        job: { select: { id: true, title: true, department: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((item) => this.sanitizeAssessmentForStaff(item));
  }

  /**
   * Load tokenized assessment portal session (strips answer keys while active)
   */
  async getPortalSession(rawToken: string) {
    const tokenHash = this.hashToken(rawToken.trim());
    const assessment = await prisma.skillAssessment.findUnique({
      where: { tokenHash },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true, company: true, level: true } },
      },
    });

    if (!assessment) {
      throw new Error('Assessment link is invalid or not found.');
    }

    if (assessment.status !== 'COMPLETED' && assessment.expiresAt <= new Date()) {
      await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: { status: 'EXPIRED' },
      });
      throw new Error('This assessment invitation has expired.');
    }

    let current = assessment;
    if (assessment.status === 'PENDING') {
      current = await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: {
          status: 'IN_PROGRESS',
          startedAt: new Date(),
        },
        include: {
          candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
          job: { select: { id: true, title: true, department: true, company: true, level: true } },
        },
      });
    }

    const parsedQuestions: AssessmentQuestion[] = JSON.parse(current.questionsJson || '[]');
    const isCompleted = current.status === 'COMPLETED';
    let parsedMcqAnswers: Record<string, number> = {};
    let parsedVoiceResponses: Record<string, VoiceResponseInput> = {};
    let parsedCodingResponses: Record<string, CodingResponseInput> = {};
    let parsedProctoring: ProctoringTelemetry | undefined;

    if (current.answersJson) {
      try {
        const rawAnswers = JSON.parse(current.answersJson);
        if (rawAnswers && typeof rawAnswers === 'object' && 'mcqAnswers' in rawAnswers) {
          parsedMcqAnswers = rawAnswers.mcqAnswers || {};
          parsedVoiceResponses = rawAnswers.voiceResponses || {};
          parsedCodingResponses = rawAnswers.codingResponses || {};
          parsedProctoring = rawAnswers.proctoring;
        } else if (rawAnswers && typeof rawAnswers === 'object') {
          parsedMcqAnswers = rawAnswers;
        }
      } catch {
        parsedMcqAnswers = {};
      }
    }

    const mcqCount = parsedQuestions.filter((q) => (q.type || 'MCQ') === 'MCQ').length;
    const voiceCount = parsedQuestions.filter((q) => q.type === 'VOICE').length;
    const codingCount = parsedQuestions.filter((q) => q.type === 'CODING').length;

    return {
      id: current.id,
      title: current.title,
      difficulty: current.difficulty,
      durationMinutes: current.durationMinutes,
      totalQuestions: current.totalQuestions,
      mcqCount,
      voiceCount,
      codingCount,
      status: current.status,
      expiresAt: current.expiresAt,
      startedAt: current.startedAt,
      completedAt: current.completedAt,
      scorePercentage: isCompleted ? current.scorePercentage : undefined,
      correctCount: isCompleted ? current.correctCount : undefined,
      proctoring: isCompleted ? parsedProctoring : undefined,
      candidate: current.candidate,
      job: current.job,
      questions: parsedQuestions.map((q) => ({
        id: q.id,
        skill: q.skill,
        difficulty: q.difficulty,
        category: q.category,
        type: q.type || 'MCQ',
        minDurationSeconds: q.minDurationSeconds,
        prompt: q.prompt,
        codeSnippet: q.codeSnippet,
        starterCode: q.starterCode,
        language: q.language,
        functionName: q.functionName,
        testCases: q.testCases,
        rubricCriteria: q.rubricCriteria,
        options: q.options || [],
        ...(isCompleted
          ? {
              correctIndex: q.correctIndex,
              selectedIndex: parsedMcqAnswers[q.id],
              voiceResponse: parsedVoiceResponses[q.id],
              codingResponse: parsedCodingResponses[q.id],
              explanation: q.explanation,
            }
          : {}),
      })),
    };
  }

  /**
   * Grade and submit tokenized skill assessment (MCQs + Voice-only + Live Coding/System Design Sandbox + Proctoring)
   */
  async submitPortalAssessment(
    rawToken: string,
    answers: Record<string, number>,
    voiceResponses: Record<string, VoiceResponseInput> = {},
    proctoring: ProctoringTelemetry = {},
    codingResponses: Record<string, CodingResponseInput> = {}
  ) {
    const tokenHash = this.hashToken(rawToken.trim());
    const assessment = await prisma.skillAssessment.findUnique({
      where: { tokenHash },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true } },
      },
    });

    if (!assessment) {
      throw new Error('Assessment link is invalid or not found.');
    }
    if (assessment.status === 'COMPLETED') {
      throw new Error('This assessment has already been submitted.');
    }
    if (assessment.expiresAt <= new Date()) {
      await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: { status: 'EXPIRED' },
      });
      throw new Error('This assessment invitation has expired.');
    }

    const questions: AssessmentQuestion[] = JSON.parse(assessment.questionsJson || '[]');
    let earnedScoreUnits = 0;

    const breakdown = questions.map((q) => {
      if (q.type === 'VOICE') {
        const vr = voiceResponses?.[q.id] || {};
        const transcript = (vr.transcript || '').trim();
        const duration = Number(vr.durationSeconds || 0);
        const audioCaptured = Boolean(vr.audioCaptured || duration >= 2 || transcript.length > 0);
        const lowerTranscript = transcript.toLowerCase();
        const keywords = q.expectedKeywords || [q.skill.toLowerCase()];
        const keywordHits = keywords.filter((kw) => kw && lowerTranscript.includes(kw.toLowerCase())).length;

        let voicePassed = false;
        let voiceScoreRatio = 0;
        if (transcript.length >= 25 && (keywordHits >= 1 || duration >= 8)) {
          voicePassed = true;
          voiceScoreRatio = 1;
        } else if (transcript.length >= 10 || (audioCaptured && duration >= 4)) {
          voicePassed = true;
          voiceScoreRatio = 0.8;
        }
        earnedScoreUnits += voiceScoreRatio;

        return {
          id: q.id,
          type: 'VOICE' as const,
          skill: q.skill,
          prompt: q.prompt,
          selectedIndex: -1,
          correctIndex: -1,
          isCorrect: voicePassed,
          voiceResponse: {
            transcript: transcript || (audioCaptured ? `[Voice audio recorded · ${Math.round(duration)}s]` : ''),
            durationSeconds: duration,
            audioCaptured,
            keywordHits,
          },
          explanation: q.explanation,
        };
      }

      if (q.type === 'CODING') {
        const cr = codingResponses?.[q.id] || {};
        const submittedCode = (cr.code || '').trim();
        const submittedNotes = (cr.notes || '').trim();
        const combinedLower = `${submittedCode}\n${submittedNotes}`.toLowerCase();
        const starterTrimmed = (q.starterCode || '').trim();
        const hasModifiedCode =
          submittedCode.length > 20 &&
          submittedCode !== starterTrimmed &&
          !submittedCode.includes('// TODO:');
        const keywords = q.expectedKeywords || [q.skill.toLowerCase()];
        const keywordHits = keywords.filter(
          (kw) => kw && combinedLower.includes(kw.toLowerCase())
        ).length;

        let codingUnits = 0;
        let codingPassed = false;

        if (q.language === 'system_design') {
          const substantiveAdded =
            submittedCode.length - starterTrimmed.length >= 60 ||
            submittedNotes.length >= 60;
          if (substantiveAdded && keywordHits >= 3) {
            codingUnits = 1;
            codingPassed = true;
          } else if (
            (substantiveAdded || submittedNotes.length >= 30) &&
            keywordHits >= 1
          ) {
            codingUnits = 0.75;
            codingPassed = true;
          } else if (submittedCode !== starterTrimmed || submittedNotes.length >= 20) {
            codingUnits = 0.4;
          }
        } else {
          const totalCases = Array.isArray(q.testCases) ? q.testCases.length : 0;
          const verifiedClientPassed =
            hasModifiedCode && totalCases > 0 && typeof cr.clientPassedCount === 'number'
              ? Math.max(0, Math.min(totalCases, cr.clientPassedCount))
              : 0;
          const hasReturnStatement = /\breturn\b/.test(submittedCode);
          if (hasModifiedCode && totalCases > 0 && verifiedClientPassed === totalCases && hasReturnStatement) {
            codingUnits = 1;
            codingPassed = true;
          } else if (
            hasModifiedCode &&
            hasReturnStatement &&
            (verifiedClientPassed > 0 || keywordHits >= 2)
          ) {
            codingUnits = Math.max(0.6, totalCases > 0 ? verifiedClientPassed / totalCases : 0.7);
            codingPassed = true;
          } else if (submittedCode !== starterTrimmed && submittedCode.length > starterTrimmed.length * 0.6) {
            codingUnits = 0.35;
          }
        }

        earnedScoreUnits += codingUnits;
        return {
          id: q.id,
          type: 'CODING' as const,
          language: q.language,
          skill: q.skill,
          prompt: q.prompt,
          selectedIndex: -1,
          correctIndex: -1,
          isCorrect: codingPassed,
          codingResponse: {
            code: submittedCode,
            notes: submittedNotes,
            language: q.language || cr.language || 'javascript',
            clientPassedCount: cr.clientPassedCount,
            clientTotalCount: cr.clientTotalCount ?? q.testCases?.length ?? 0,
            keywordHits,
          },
          explanation: q.explanation,
        };
      }

      const selected = typeof answers?.[q.id] === 'number' ? answers[q.id] : -1;
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) earnedScoreUnits += 1;
      return {
        id: q.id,
        type: 'MCQ' as const,
        skill: q.skill,
        prompt: q.prompt,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const correctCount = Math.round(earnedScoreUnits);
    const totalQuestions = questions.length || 1;
    const scorePercentage = Math.round((earnedScoreUnits / totalQuestions) * 100);
    const eligibleForInterview = scorePercentage >= PRE_INTERVIEW_PASS_THRESHOLD;
    const completedAt = new Date();

    const storedPayload = {
      mcqAnswers: answers || {},
      voiceResponses: voiceResponses || {},
      codingResponses: codingResponses || {},
      proctoring: proctoring || {},
    };

    await prisma.skillAssessment.update({
      where: { id: assessment.id },
      data: {
        answersJson: JSON.stringify(storedPayload),
        scorePercentage,
        correctCount,
        totalQuestions,
        status: 'COMPLETED',
        completedAt,
      },
    });

    // Sync score and promote application when threshold met
    await (prisma.candidate.update?.({
      where: { id: assessment.candidateId },
      data: { score: scorePercentage },
    }) ?? Promise.resolve(null)).catch(() => {});

    if (assessment.applicationId) {
      await (prisma.application?.update?.({
        where: { id: assessment.applicationId },
        data: {
          ...(eligibleForInterview ? { status: 'SCREENED' } : {}),
          notes: `[PRE-INTERVIEW SKILL ASSESSMENT] ${scorePercentage}% (${correctCount}/${totalQuestions}) — ${
            eligibleForInterview
              ? 'ELIGIBLE FOR INTERVIEW ROUND'
              : `BELOW ${PRE_INTERVIEW_PASS_THRESHOLD}% THRESHOLD`
          }`,
        },
      }) ?? Promise.resolve(null)).catch(() => {});
    }

    await notificationService
      .notifyRoles(['HR', 'RECRUITER', 'ADMIN'], {
        title: `Assessment Completed: ${assessment.candidate.firstName} ${assessment.candidate.lastName}`,
        message: `Scored ${scorePercentage}% (${correctCount}/${totalQuestions}) on "${assessment.title}" — ${
          eligibleForInterview
            ? 'Eligible for Interview Round'
            : `Not Eligible (< ${PRE_INTERVIEW_PASS_THRESHOLD}%)`
        }.`,
        type: eligibleForInterview ? 'SUCCESS' : 'WARNING',
        link: '/assessments',
      })
      .catch(() => {});

    await auditService.log({
      userEmail: assessment.candidate.email,
      role: 'CANDIDATE',
      event: 'SKILL_ASSESSMENT_COMPLETED',
      endpoint: `/api/assessments/portal/${rawToken.slice(0, 10)}.../submit`,
      method: 'POST',
      statusCode: 200,
      reason: `Completed ${assessment.title} with score ${scorePercentage}% (eligibleForInterview=${eligibleForInterview}). Camera=${Boolean(proctoring?.cameraGranted)}, Mic=${Boolean(proctoring?.microphoneGranted)}, TabSwitches=${proctoring?.tabSwitchCount ?? 0}, FullscreenExits=${proctoring?.fullscreenExitCount ?? 0}`,
    });

    return {
      id: assessment.id,
      title: assessment.title,
      scorePercentage,
      correctCount,
      totalQuestions,
      eligibleForInterview,
      passThreshold: PRE_INTERVIEW_PASS_THRESHOLD,
      proctoring,
      completedAt,
      breakdown,
    };
  }
}

export default new AssessmentService();
