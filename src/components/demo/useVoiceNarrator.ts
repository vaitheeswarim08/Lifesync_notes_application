import { useCallback, useEffect, useRef, useState } from 'react';

export type VoicePlaybackState = 'idle' | 'playing' | 'paused';

interface UseVoiceNarratorOptions {
  onComplete?: () => void;
}

export function useVoiceNarrator({ onComplete }: UseVoiceNarratorOptions = {}) {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [playbackState, setPlaybackState] = useState<VoicePlaybackState>('idle');
  const [muted, setMuted] = useState(false);
  const [progressRatio, setProgressRatio] = useState(0); // 0..1 for synchronized subtitles

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const timerRef = useRef<number | null>(null);
  const activeTextRef = useRef<string>('');
  const activeDurationMsRef = useRef<number>(10000);
  const elapsedBeforePauseMsRef = useRef<number>(0);
  const segmentStartTimestampRef = useRef<number>(0);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const clearProgressTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Load available English voices
  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const english = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
      const list = english.length > 0 ? english : all;
      setVoices(list);
      if (list.length > 0) {
        setSelectedVoiceURI((prev) => {
          if (prev && list.some((v) => v.voiceURI === prev)) return prev;
          const preferred =
            list.find((v) => /natural|google us english|samantha|daniel|aria|jenny/i.test(v.name)) ||
            list.find((v) => v.default) ||
            list[0];
          return preferred.voiceURI;
        });
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  const startTimerLoop = useCallback(() => {
    clearProgressTimer();
    segmentStartTimestampRef.current = performance.now();
    timerRef.current = window.setInterval(() => {
      const elapsed =
        elapsedBeforePauseMsRef.current + (performance.now() - segmentStartTimestampRef.current);
      const ratio = Math.min(1, elapsed / Math.max(1000, activeDurationMsRef.current));
      setProgressRatio(ratio);

      // If speechSynthesis isn't supported or muted, advance on timer completion
      if ((!isSupported || mutedRef.current) && ratio >= 1) {
        clearProgressTimer();
        setPlaybackState('idle');
        onCompleteRef.current?.();
      }
    }, 60);
  }, [clearProgressTimer, isSupported]);

  const stop = useCallback(() => {
    clearProgressTimer();
    if (isSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    elapsedBeforePauseMsRef.current = 0;
    setProgressRatio(0);
    setPlaybackState('idle');
  }, [clearProgressTimer, isSupported]);

  const speak = useCallback(
    (text: string, estimatedDurationSec = 10) => {
      clearProgressTimer();
      activeTextRef.current = text;
      activeDurationMsRef.current = Math.max(3000, estimatedDurationSec * 1000);
      elapsedBeforePauseMsRef.current = 0;
      setProgressRatio(0);

      if (isSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      setPlaybackState('playing');
      startTimerLoop();

      if (!isSupported || mutedRef.current) {
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.lang = chosenVoice?.lang || 'en-US';
      utterance.rate = 0.98;
      utterance.pitch = 1.0;
      utterance.volume = 1;

      utterance.onboundary = (event) => {
        if (typeof event.charIndex === 'number' && text.length > 0) {
          const charRatio = Math.min(1, (event.charIndex + 8) / text.length);
          setProgressRatio((prev) => Math.max(prev, charRatio));
          // Adjust estimated elapsed time to stay in sync with actual voice speed
          elapsedBeforePauseMsRef.current = charRatio * activeDurationMsRef.current;
          segmentStartTimestampRef.current = performance.now();
        }
      };

      utterance.onend = () => {
        clearProgressTimer();
        setProgressRatio(1);
        setPlaybackState('idle');
        onCompleteRef.current?.();
      };

      utterance.onerror = () => {
        // Keep timer running gracefully if browser blocks speech before interaction
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        // Timer fallback keeps subtitles running
      }
    },
    [clearProgressTimer, isSupported, selectedVoiceURI, startTimerLoop, voices]
  );

  const pause = useCallback(() => {
    if (playbackState !== 'playing') return;
    elapsedBeforePauseMsRef.current += performance.now() - segmentStartTimestampRef.current;
    clearProgressTimer();
    if (isSupported) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // ignore
      }
    }
    setPlaybackState('paused');
  }, [clearProgressTimer, isSupported, playbackState]);

  const resume = useCallback(() => {
    if (playbackState !== 'paused') return;
    setPlaybackState('playing');
    startTimerLoop();
    if (isSupported && !mutedRef.current) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
  }, [isSupported, playbackState, startTimerLoop]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next && isSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, [isSupported]);

  useEffect(() => {
    return () => {
      clearProgressTimer();
      if (isSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [clearProgressTimer, isSupported]);

  return {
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
  };
}
