'use client';

import React, { useEffect, useState } from 'react';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Code2,
  Cpu,
  Terminal,
  FileCode2,
  Loader2,
} from 'lucide-react';

export interface SandboxTestCase {
  id: string;
  description: string;
  inputLabel: string;
  inputArgs: any[];
  expected: any;
}

export interface CodingSandboxValue {
  code: string;
  notes?: string;
  language?: string;
  clientPassedCount?: number;
  clientTotalCount?: number;
}

interface TestCaseOutcome {
  id: string;
  description: string;
  inputLabel: string;
  passed: boolean;
  expected: string;
  actual: string;
  error?: string;
  durationMs: number;
}

interface CodingSandboxRunnerProps {
  questionId: string;
  language?: 'javascript' | 'system_design';
  functionName?: string;
  starterCode?: string;
  testCases?: SandboxTestCase[];
  rubricCriteria?: string[];
  value?: CodingSandboxValue;
  onChange: (nextValue: CodingSandboxValue) => void;
}

export default function CodingSandboxRunner({
  questionId,
  language = 'javascript',
  functionName,
  starterCode = '',
  testCases = [],
  rubricCriteria = [],
  value,
  onChange,
}: CodingSandboxRunnerProps) {
  const [activeTab, setActiveTab] = useState<'editor' | 'notes'>('editor');
  const [running, setRunning] = useState(false);
  const [testResults, setTestResults] = useState<TestCaseOutcome[] | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [runnerError, setRunnerError] = useState<string | null>(null);

  const code = value?.code !== undefined ? value.code : starterCode;
  const notes = value?.notes || '';
  const isSystemDesign = language === 'system_design';

  useEffect(() => {
    setTestResults(null);
    setConsoleLogs([]);
    setRunnerError(null);
    setActiveTab('editor');
  }, [questionId]);

  const updateValue = (patch: Partial<CodingSandboxValue>) => {
    onChange({
      code,
      notes,
      language,
      clientPassedCount: value?.clientPassedCount,
      clientTotalCount: value?.clientTotalCount ?? testCases.length,
      ...patch,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextCode = code.slice(0, start) + '  ' + code.slice(end);
      updateValue({ code: nextCode });
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handleReset = () => {
    setTestResults(null);
    setConsoleLogs([]);
    setRunnerError(null);
    onChange({
      code: starterCode,
      notes,
      language,
      clientPassedCount: 0,
      clientTotalCount: testCases.length,
    });
  };

  const runSandboxTests = async () => {
    if (isSystemDesign || !functionName || testCases.length === 0) return;
    setRunning(true);
    setRunnerError(null);
    setConsoleLogs([]);

    const workerScript = `
      self.onmessage = function(ev) {
        const { userCode, fnName, cases } = ev.data;
        const logs = [];
        const customConsole = {
          log: function() {
            logs.push(Array.from(arguments).map(function(a) {
              try { return typeof a === 'string' ? a : JSON.stringify(a); } catch (e) { return String(a); }
            }).join(' '));
          }
        };
        try {
          const factory = new Function('console', userCode + '; return typeof ' + fnName + ' === "function" ? ' + fnName + ' : null;');
          const targetFn = factory(customConsole);
          if (typeof targetFn !== 'function') {
            self.postMessage({ fatalError: 'Function "' + fnName + '" must remain defined.', logs: logs });
            return;
          }
          const outcomes = cases.map(function(tc) {
            const t0 = performance.now();
            try {
              const argsCopy = JSON.parse(JSON.stringify(tc.inputArgs || []));
              const actualVal = targetFn.apply(null, argsCopy);
              const passed = JSON.stringify(actualVal) === JSON.stringify(tc.expected);
              return {
                id: tc.id,
                description: tc.description,
                inputLabel: tc.inputLabel,
                passed: passed,
                expected: JSON.stringify(tc.expected),
                actual: actualVal === undefined ? 'undefined' : JSON.stringify(actualVal),
                durationMs: Math.round((performance.now() - t0) * 100) / 100
              };
            } catch (err) {
              return {
                id: tc.id,
                description: tc.description,
                inputLabel: tc.inputLabel,
                passed: false,
                expected: JSON.stringify(tc.expected),
                actual: 'Error',
                error: err && err.message ? err.message : String(err),
                durationMs: Math.round((performance.now() - t0) * 100) / 100
              };
            }
          });
          self.postMessage({ outcomes: outcomes, logs: logs });
        } catch (syntaxErr) {
          self.postMessage({ fatalError: syntaxErr && syntaxErr.message ? syntaxErr.message : String(syntaxErr), logs: logs });
        }
      };
    `;

    let worker: Worker | null = null;
    let blobUrl: string | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timerId) clearTimeout(timerId);
      if (worker) worker.terminate();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      setRunning(false);
    };

    try {
      const blob = new Blob([workerScript], { type: 'application/javascript' });
      blobUrl = URL.createObjectURL(blob);
      worker = new Worker(blobUrl);

      timerId = setTimeout(() => {
        setRunnerError('Execution timed out (1500ms limit). Check for infinite loops.');
        setTestResults([]);
        cleanup();
      }, 1500);

      worker.onmessage = (event) => {
        const data = event.data || {};
        if (Array.isArray(data.logs)) setConsoleLogs(data.logs.slice(0, 20));
        if (data.fatalError) {
          setRunnerError(data.fatalError);
          setTestResults([]);
          updateValue({ clientPassedCount: 0, clientTotalCount: testCases.length });
        } else if (Array.isArray(data.outcomes)) {
          setTestResults(data.outcomes);
          const passedCount = data.outcomes.filter((o: TestCaseOutcome) => o.passed).length;
          updateValue({
            clientPassedCount: passedCount,
            clientTotalCount: data.outcomes.length,
          });
        }
        cleanup();
      };

      worker.onerror = (err) => {
        setRunnerError(err.message || 'Sandbox execution failed');
        cleanup();
      };

      worker.postMessage({
        userCode: code,
        fnName: functionName,
        cases: testCases,
      });
    } catch (err: any) {
      setRunnerError(err?.message || 'Isolated worker could not start');
      cleanup();
    }
  };

  const passedCount = testResults ? testResults.filter((t) => t.passed).length : 0;

  return (
    <div className="rounded-xl border border-white/12 bg-[#080A0E]/95 overflow-hidden text-xs space-y-0">
      {/* Sandbox Toolbar */}
      <div className="px-4 py-2.5 bg-[#0D1017] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
              activeTab === 'editor'
                ? 'bg-[#C89B3C]/20 text-[#F3D792] border border-[#C89B3C]/40'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            {isSystemDesign ? <Cpu className="w-3.5 h-3.5" /> : <FileCode2 className="w-3.5 h-3.5" />}
            {isSystemDesign ? 'Architecture Blueprint' : 'Code Editor (JavaScript)'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
              activeTab === 'notes'
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            {isSystemDesign ? 'Tradeoffs & Notes' : 'Complexity & Approach Notes'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1.5 rounded-lg bg-[#161922] hover:bg-[#1E222D] border border-white/10 text-[#D4D4D8] flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          {!isSystemDesign && testCases.length > 0 && (
            <button
              type="button"
              onClick={runSandboxTests}
              disabled={running}
              className="px-3 py-1.5 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {running ? 'Running...' : 'Run Test Cases'}
            </button>
          )}
        </div>
      </div>

      {/* Editor or Notes View */}
      {activeTab === 'editor' ? (
        <div className="p-3 bg-[#06080B]">
          <textarea
            value={code}
            onChange={(e) => updateValue({ code: e.target.value })}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            rows={isSystemDesign ? 12 : 11}
            className="w-full bg-[#0A0D12] border border-white/10 rounded-lg p-3.5 font-mono text-xs text-[#F1F5F9] leading-relaxed focus:outline-none focus:border-[#C89B3C] select-text resize-y"
            placeholder={
              isSystemDesign
                ? 'Outline your APIs, storage/indexes, caching, and failure modes...'
                : 'Write your JavaScript implementation...'
            }
          />
        </div>
      ) : (
        <div className="p-3 bg-[#06080B] space-y-2">
          <p className="text-[11px] text-[#A1A1AA]">
            Explain time/space complexity, scaling bottlenecks, edge cases, or fault-tolerance tradeoffs.
          </p>
          <textarea
            value={notes}
            onChange={(e) => updateValue({ notes: e.target.value })}
            rows={8}
            className="w-full bg-[#0A0D12] border border-white/10 rounded-lg p-3.5 text-xs text-[#F1F5F9] leading-relaxed focus:outline-none focus:border-indigo-400 select-text resize-y"
            placeholder="e.g. Time complexity O(n), Space O(k) sliding queue; handles empty/burst inputs cleanly..."
          />
        </div>
      )}

      {/* System Design Rubric Checklist OR Coding Test Cases */}
      {isSystemDesign ? (
        rubricCriteria.length > 0 && (
          <div className="px-4 py-3 border-t border-white/10 bg-[#0B0E14] space-y-2">
            <p className="text-[11px] font-semibold text-[#C89B3C] uppercase tracking-wider">
              Architecture Evaluation Rubric
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rubricCriteria.map((criterion, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 p-2 rounded-lg bg-[#11151E] border border-white/8 text-[11px] text-[#D4D4D8]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                  <span>{criterion}</span>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        <div className="px-4 py-3 border-t border-white/10 bg-[#0B0E14] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#D4D4D8] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#4CC38A]" />
              Sandbox Test Cases ({testResults ? `${passedCount}/${testResults.length} passed` : `${testCases.length} ready`})
            </span>
            <span className="text-[10px] font-mono text-[#9898A6]">
              Isolated Web Worker · 1.5s timeout
            </span>
          </div>

          {runnerError && (
            <div className="p-2.5 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-[11px] font-mono">
              {runnerError}
            </div>
          )}

          <div className="space-y-2">
            {(testResults || testCases.map((tc) => ({
              id: tc.id,
              description: tc.description,
              inputLabel: tc.inputLabel,
              passed: undefined as boolean | undefined,
              expected: JSON.stringify(tc.expected),
              actual: '',
              durationMs: 0,
            }))).map((tc, i) => (
              <div
                key={tc.id}
                className={`p-2.5 rounded-lg border text-[11px] font-mono space-y-1 ${
                  tc.passed === true
                    ? 'bg-emerald-950/25 border-emerald-500/35'
                    : tc.passed === false
                      ? 'bg-rose-950/25 border-rose-500/35'
                      : 'bg-[#10131B] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#EDEDED] font-sans font-medium">
                    Case {i + 1}: {tc.description}
                  </span>
                  {tc.passed === true && (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> PASS · {tc.durationMs}ms
                    </span>
                  )}
                  {tc.passed === false && (
                    <span className="inline-flex items-center gap-1 text-rose-300 font-semibold shrink-0">
                      <XCircle className="w-3.5 h-3.5" /> FAIL
                    </span>
                  )}
                </div>
                <div className="text-[#A1A1AA] flex flex-wrap gap-x-4 gap-y-1">
                  <span>Input: {tc.inputLabel}</span>
                  <span>Expected: {tc.expected}</span>
                  {tc.passed !== undefined && (
                    <span className={tc.passed ? 'text-emerald-300' : 'text-rose-300'}>
                      Actual: {(tc as TestCaseOutcome).error || tc.actual}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {consoleLogs.length > 0 && (
            <div className="p-2.5 rounded-lg bg-black/60 border border-white/10 font-mono text-[11px] text-[#D4D4D8] space-y-0.5">
              <p className="text-[10px] text-[#9898A6] uppercase">Console Output</p>
              {consoleLogs.map((log, idx) => (
                <p key={idx}>{log}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
