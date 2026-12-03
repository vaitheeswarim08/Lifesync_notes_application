import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEMO_SECTIONS, type DemoSection } from './demoData';
import { DemoSceneVisuals } from './DemoSceneVisuals';
import { useVoiceNarrator } from './useVoiceNarrator';

interface InteractiveDemoProps {
  onLaunchApp: () => void;
}

/**
 * Splits narration text into readable subtitle chunks and chooses the chunk
 * matching the current voice/timer progressRatio (0..1).
 */
function getTimedSubtitleChunk(text: string, progressRatio: number): {
  chunkText: string;
  chunkIndex: number;
  totalChunks: number;
} {
  // Split by sentences first, then break overly long sentences cleanly
  const rawSentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= 18) {
      chunks.push(sentence);
    } else {
      const mid = Math.ceil(words.length / 2);
      chunks.push(words.slice(0, mid).join(' '));
      chunks.push(words.slice(mid).join(' '));
    }
  }

  if (chunks.length === 0) {
    return { chunkText: text, chunkIndex: 0, totalChunks: 1 };
  }

  // Weight each chunk by character length so timing matches spoken duration
  const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
  const targetChar = Math.min(totalChars - 1, Math.max(0, Math.floor(progressRatio * totalChars)));

  let cumulative = 0;
  for (let i = 0; i < chunks.length; i++) {
    cumulative += chunks[i].length;
    if (targetChar < cumulative) {
      return { chunkText: chunks[i], chunkIndex: i, totalChunks: chunks.length };
    }
  }

  return {
    chunkText: chunks[chunks.length - 1],
    chunkIndex: chunks.length - 1,
    totalChunks: chunks.length,
  };
}

function renderHighlightedSubtitle(text: string, keywords: string[]) {
  if (!keywords.length) return text;
  const escaped = keywords
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isMatch = keywords.some((k) => k.toLowerCase() === part.toLowerCase());
    if (!isMatch) return <React.Fragment key={idx}>{part}</React.Fragment>;
    return (
      <span
        key={idx}
        className="font-semibold text-blue-200 underline decoration-blue-400/60 underline-offset-4"
      >
        {part}
      </span>
    );
  });
}

/**
 * Subtle optional Web Audio ambient chord pad (no external audio file dependency).
 */
class SubtleAmbientPad {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscs: OscillatorNode[] = [];
  private running = false;

  start() {
    if (this.running || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.025, ctx.currentTime + 1.2);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, ctx.currentTime);

      filter.connect(master);
      master.connect(ctx.destination);

      // Soft warm major9 ambient chord (C3, G3, B3, D4)
      const freqs = [130.81, 196.0, 246.94, 293.66];
      const oscs = freqs.map((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.connect(filter);
        osc.start();
        return osc;
      });

      this.ctx = ctx;
      this.masterGain = master;
      this.oscs = oscs;
      this.running = true;
    } catch {
      // Ignore Web Audio restrictions
    }
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    try {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      }
      const oldOscs = this.oscs;
      const oldCtx = this.ctx;
      setTimeout(() => {
        oldOscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        oldCtx?.close().catch(() => {});
      }, 380);
    } catch {
      // ignore
    }
    this.oscs = [];
    this.masterGain = null;
    this.ctx = null;
  }
}

export function InteractiveDemo({ onLaunchApp }: InteractiveDemoProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [demoActive, setDemoActive] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [ambientOn, setAmbientOn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const ambientPadRef = useRef<SubtleAmbientPad | null>(null);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const autoAdvanceRef = useRef(autoAdvance);
  autoAdvanceRef.current = autoAdvance;
  const demoActiveRef = useRef(demoActive);
  demoActiveRef.current = demoActive;
  const manualCancelAtRef = useRef(0);

  const section: DemoSection = DEMO_SECTIONS[currentIndex];

  const speakSectionRef = useRef<(idx: number) => void>(() => {});

  const handleVoiceComplete = useCallback(() => {
    // Ignore spurious onend if user just manually switched/stopped narration
    if (Date.now() - manualCancelAtRef.current < 300) return;
    if (!autoAdvanceRef.current || !demoActiveRef.current) return;

    const nextIdx = currentIndexRef.current + 1;
    if (nextIdx < DEMO_SECTIONS.length) {
      setCurrentIndex(nextIdx);
      setTimeout(() => {
        speakSectionRef.current(nextIdx);
      }, 320);
    } else {
      setDemoActive(false);
    }
  }, []);

  const {
    isSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    playbackState,
    muted,
    toggleMute,
    progressRatio,
    speak,
    pause,
    resume,
    stop,
  } = useVoiceNarrator({ onComplete: handleVoiceComplete });

  speakSectionRef.current = (idx: number) => {
    const target = DEMO_SECTIONS[idx];
    if (!target) return;
    speak(target.narration, target.estimatedDurationSec);
  };

  // Cleanup ambient audio on unmount
  useEffect(() => {
    ambientPadRef.current = new SubtleAmbientPad();
    return () => {
      ambientPadRef.current?.stop();
    };
  }, []);

  // Sync ambient audio with toggle + mute state
  useEffect(() => {
    if (ambientOn && !muted) {
      ambientPadRef.current?.start();
    } else {
      ambientPadRef.current?.stop();
    }
  }, [ambientOn, muted]);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if iframe restricts fullscreen
    }
  };

  const handleStartDemo = () => {
    manualCancelAtRef.current = Date.now();
    setDemoActive(true);
    setAutoAdvance(true);
    speakSectionRef.current(currentIndex);
  };

  const handlePlayPauseVoice = () => {
    if (playbackState === 'playing') {
      pause();
    } else if (playbackState === 'paused') {
      resume();
    } else {
      manualCancelAtRef.current = Date.now();
      setDemoActive(true);
      speakSectionRef.current(currentIndex);
    }
  };

  const handleReplaySection = () => {
    manualCancelAtRef.current = Date.now();
    setDemoActive(true);
    speakSectionRef.current(currentIndex);
  };

  const goToSection = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= DEMO_SECTIONS.length) return;
      manualCancelAtRef.current = Date.now();
      const shouldKeepSpeaking = playbackState === 'playing' || demoActiveRef.current;
      stop();
      setCurrentIndex(nextIdx);
      if (shouldKeepSpeaking) {
        setTimeout(() => {
          speakSectionRef.current(nextIdx);
        }, 120);
      }
    },
    [playbackState, stop]
  );

  const handleRestartDemo = useCallback(() => {
    manualCancelAtRef.current = Date.now();
    stop();
    setCurrentIndex(0);
    setDemoActive(true);
    setAutoAdvance(true);
    setTimeout(() => {
      speakSectionRef.current(0);
    }, 150);
  }, [stop]);

  // Keyboard navigation (Left / Right arrows, Space for play/pause when not typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToSection(Math.min(DEMO_SECTIONS.length - 1, currentIndexRef.current + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSection(Math.max(0, currentIndexRef.current - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToSection]);

  const subtitle = useMemo(
    () => getTimedSubtitleChunk(section.narration, progressRatio),
    [section.narration, progressRatio]
  );

  const overallPercent = Math.round(((currentIndex + progressRatio) / DEMO_SECTIONS.length) * 100);

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30"
    >
      {/* Top Presentation Toolbar */}
      <header className="border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
              LS
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display font-bold text-sm sm:text-base text-white truncate">
                  LifeSync Notes
                </h1>
                <span className="hidden sm:inline text-xs text-slate-500">·</span>
                <span className="hidden sm:inline text-xs text-blue-300 font-medium truncate">
                  Interactive Project Demo
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Smart Personal Notes Management System
              </p>
            </div>
          </div>

          {/* Audio, Voice & Stage Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {isSupported && voices.length > 0 && (
              <select
                aria-label="Select AI Narrator Voice"
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="max-w-[165px] px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute Voice' : 'Mute Voice'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                muted
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-blue-400" />}
              <span className="hidden md:inline">{muted ? 'Muted' : 'Voice On'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAmbientOn((v) => !v)}
              title="Toggle subtle background music"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                ambientOn && !muted
                  ? 'border-purple-500/50 bg-purple-950/50 text-purple-200'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ambient</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoAdvance((v) => !v)}
              title="Automatically continue to next section when narration ends"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                autoAdvance
                  ? 'border-blue-500/50 bg-blue-950/50 text-blue-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <span>Auto-Advance: {autoAdvance ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                manualCancelAtRef.current = Date.now();
                stop();
                ambientPadRef.current?.stop();
                onLaunchApp();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-semibold transition-all whitespace-nowrap shadow-sm shadow-blue-600/25"
            >
              <span>Open Live App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Theater Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col justify-between gap-4">
        {/* Section Title & Prompt Banner */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono tabular-nums text-blue-400">
              Section {section.number} of {String(DEMO_SECTIONS.length).padStart(2, '0')} · {section.subtitleTag}
            </p>
            <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
              {section.title}
            </h2>
          </div>

          {!demoActive && playbackState === 'idle' && (
            <button
              type="button"
              onClick={handleStartDemo}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-blue-600/20 transition-all whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{currentIndex === 0 ? 'Start Guided AI Demo' : 'Play From This Section'}</span>
            </button>
          )}
        </div>

        {/* Visual Presentation Canvas */}
        <div className="relative rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/95 to-slate-950 overflow-hidden shadow-2xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-purple-600/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-blue-600/10 blur-3xl"
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={section.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28 }}
              className="relative z-10"
            >
              <DemoSceneVisuals
                sectionId={section.id}
                progressRatio={progressRatio}
                onLaunchApp={() => {
                  manualCancelAtRef.current = Date.now();
                  stop();
                  ambientPadRef.current?.stop();
                  onLaunchApp();
                }}
                onRestartDemo={handleRestartDemo}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Synchronized Live Subtitles Bar */}
        <div
          aria-live="polite"
          className="rounded-xl border border-slate-800 bg-slate-900/90 px-4 sm:px-6 py-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3 text-[11px] text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-medium text-blue-300">
                {playbackState === 'playing'
                  ? muted
                    ? 'Subtitles Synced (Muted)'
                    : 'AI Voice Narrating'
                  : playbackState === 'paused'
                    ? 'Narration Paused'
                    : 'Narrator Ready'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Line {subtitle.chunkIndex + 1}/{subtitle.totalChunks}
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-400">
              Demo Progress {overallPercent}%
            </span>
          </div>

          <p className="text-sm sm:text-base text-slate-100 leading-relaxed min-h-[2.75rem] flex items-center">
            <span>{renderHighlightedSubtitle(subtitle.chunkText, section.keywords)}</span>
          </p>

          {/* Section Progress Bar */}
          <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-150"
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
        </div>

        {/* Bottom Transport & 11-Section Stepper */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4 space-y-3">
          {/* Transport Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Demo</span>
              </button>

              <button
                type="button"
                onClick={() => goToSection(currentIndex - 1)}
                disabled={currentIndex === 0}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous Section</span>
              </button>

              <button
                type="button"
                onClick={handlePlayPauseVoice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                {playbackState === 'playing' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-300" />
                    <span>Pause Voice</span>
                  </>
                ) : playbackState === 'paused' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Resume Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Play Voice</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReplaySection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Section</span>
              </button>

              <button
                type="button"
                onClick={() => goToSection(currentIndex + 1)}
                disabled={currentIndex === DEMO_SECTIONS.length - 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <span>Next Section</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleRestartDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Demo</span>
            </button>
          </div>

          {/* Clickable 11-Section Step Strip */}
          <nav aria-label="Demo sections" className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-1.5 pt-1">
            {DEMO_SECTIONS.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              const isCompleted = idx < currentIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToSection(idx)}
                  className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                    isCurrent
                      ? 'border-blue-500 bg-gradient-to-r from-blue-600/30 to-purple-600/30 text-white'
                      : isCompleted
                        ? 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="block font-mono text-[10px] text-blue-400 tabular-nums">{item.number}</span>
                  <span className="block text-[11px] font-medium truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </main>
    </div>
  );
}
