'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, RotateCcw, Volume2, CheckCircle2, AlertCircle } from 'lucide-react';

export interface VoiceAnswerValue {
  transcript?: string;
  durationSeconds?: number;
  audioCaptured?: boolean;
  audioUrl?: string;
}

interface VoiceAnswerRecorderProps {
  questionId: string;
  mediaStream: MediaStream | null;
  value?: VoiceAnswerValue;
  onChange: (next: VoiceAnswerValue) => void;
  minDurationSeconds?: number;
}

export default function VoiceAnswerRecorder({
  questionId,
  mediaStream,
  value,
  onChange,
  minDurationSeconds = 8,
}: VoiceAnswerRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [spectrumBars, setSpectrumBars] = useState<number[]>(() => Array(16).fill(12));
  const [liveTranscript, setLiveTranscript] = useState(value?.transcript || '');
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const speechRecRef = useRef<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const transcriptRef = useRef(value?.transcript || '');
  const elapsedRef = useRef(0);

  useEffect(() => {
    setLiveTranscript(value?.transcript || '');
    transcriptRef.current = value?.transcript || '';
  }, [questionId, value?.transcript]);

  const cleanupRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore already stopped recognition
      }
      speechRecRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setSpectrumBars(Array(16).fill(12));
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      cleanupRecording();
    };
  }, [questionId]);

  const startRecording = async () => {
    setRecorderError(null);
    try {
      let audioStream: MediaStream;
      const existingAudioTracks = mediaStream?.getAudioTracks().filter((t) => t.readyState === 'live') || [];
      if (existingAudioTracks.length > 0) {
        audioStream = new MediaStream(existingAudioTracks);
      } else {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      chunksRef.current = [];
      transcriptRef.current = '';
      setLiveTranscript('');
      elapsedRef.current = 0;
      setElapsed(0);

      // Start audio level meter
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(audioStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tickMeter = () => {
            analyser.getByteFrequencyData(dataArray);
            const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
            setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
            const bars = Array.from({ length: 16 }, (_, idx) => {
              const binIdx = Math.min(dataArray.length - 1, Math.floor((idx / 16) * (dataArray.length * 0.75)));
              const val = dataArray[binIdx] || 0;
              return Math.max(12, Math.min(100, Math.round((val / 180) * 100)));
            });
            setSpectrumBars(bars);
            rafRef.current = requestAnimationFrame(tickMeter);
          };
          tickMeter();
        }
      } catch {
        // Volume visualization is optional
      }

      // Start MediaRecorder for real voice audio capture
      const recorder = new MediaRecorder(audioStream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = blob.size > 0 ? URL.createObjectURL(blob) : undefined;
        const duration = Math.max(1, elapsedRef.current);
        onChange({
          transcript: transcriptRef.current.trim(),
          durationSeconds: duration,
          audioCaptured: blob.size > 0 || transcriptRef.current.trim().length > 0,
          audioUrl: url,
        });
        cleanupRecording();
        setRecording(false);
      };

      // Optional live Web Speech Recognition alongside audio recording
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const recognition = new SpeechRec();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';
          recognition.onresult = (event: any) => {
            let full = '';
            for (let i = 0; i < event.results.length; i += 1) {
              full += event.results[i][0].transcript + ' ';
            }
            const clean = full.trim();
            transcriptRef.current = clean;
            setLiveTranscript(clean);
          };
          recognition.onerror = () => {
            // Audio blob recording remains active even if cloud speech recognition errors
          };
          recognition.start();
          speechRecRef.current = recognition;
        } catch {
          // SpeechRecognition unsupported or blocked
        }
      }

      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
    } catch (err: any) {
      setRecorderError(
        err?.message || 'Unable to access your microphone. Allow microphone permissions and retry.'
      );
      setRecording(false);
      cleanupRecording();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecording();
      setRecording(false);
    }
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const hasSavedResponse = Boolean(value?.audioCaptured);

  return (
    <div className="p-5 rounded-xl bg-[#090B0E]/95 border border-[#C89B3C]/35 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#F3D792] font-semibold">
          <Mic className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.75} />
          <span>Voice-Only Response Required (Typing disabled)</span>
        </div>
        <span className="text-[11px] font-mono text-[#B4B4BE]">
          Recommended: &ge;{minDurationSeconds}s spoken answer
        </span>
      </div>

      {recorderError && (
        <div className="p-3 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
          <span>{recorderError}</span>
        </div>
      )}

      {/* Microphone capture controls + live level indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0D1016] border border-white/10">
        <div className="flex items-center gap-3">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C89B3C] hover:bg-[#D6AA4C] text-[#111318] font-semibold transition-colors"
            >
              {hasSavedResponse ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                  Re-record Voice Answer
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" strokeWidth={2} />
                  Record Voice Answer
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5484D] hover:bg-[#DC3E42] text-white font-semibold transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              Stop Recording ({formatDuration(elapsed)})
            </button>
          )}

          {recording && (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E5484D] animate-pulse" />
              <span className="text-[11px] font-mono text-[#FCA5A5]">Recording live...</span>
            </div>
          )}
        </div>

        {/* Live Web Audio Spectrum Waveform & Level Meter */}
        <div className="flex items-center gap-3 min-w-[175px]">
          <Volume2
            className={`w-3.5 h-3.5 shrink-0 transition-colors ${
              recording && micLevel > 18 ? 'text-[#4CC38A]' : 'text-[#C89B3C]'
            }`}
          />
          <div
            aria-label="Live voice waveform"
            className="flex items-end gap-0.5 h-7 flex-1 px-1.5 py-1 rounded-lg bg-[#090B0E] border border-white/10"
          >
            {spectrumBars.map((heightPct, idx) => (
              <span
                key={idx}
                className={`flex-1 rounded-full transition-all duration-75 ${
                  recording
                    ? heightPct > 65
                      ? 'bg-[#4CC38A]'
                      : 'bg-[#C89B3C]'
                    : hasSavedResponse
                      ? 'bg-[#4CC38A]/70'
                      : 'bg-white/15'
                }`}
                style={{
                  height: `${
                    recording
                      ? heightPct
                      : hasSavedResponse
                        ? 32 + ((idx * 17) % 45)
                        : 14
                  }%`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Live spoken captions OR recorded audio preview */}
      {(recording || liveTranscript || value?.transcript) && (
        <div className="p-3.5 rounded-xl bg-[#07090D] border border-white/10 space-y-1.5">
          <span className="text-[10px] uppercase tracking-wider font-mono text-[#B4B4BE] block">
            Spoken Voice Transcript (Auto-captured via Microphone)
          </span>
          <p className="text-[#F8FAFC] leading-relaxed">
            {liveTranscript || value?.transcript || 'Listening... speak clearly into your microphone.'}
          </p>
        </div>
      )}

      {!recording && hasSavedResponse && (
        <div className="p-3.5 rounded-xl bg-[#0C1C15]/80 border border-[#4CC38A]/35 space-y-2.5">
          <div className="flex items-center justify-between text-[#6EE7B7]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#4CC38A]" />
              Voice answer recorded ({value?.durationSeconds || 1}s)
            </span>
            <span className="text-[10px] font-mono text-[#B4B4BE]">Saved to assessment</span>
          </div>
          {value?.audioUrl && (
            <audio controls src={value.audioUrl} className="w-full h-9" />
          )}
        </div>
      )}
    </div>
  );
}
