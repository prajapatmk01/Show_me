"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceSpeakRequest } from "@/lib/types";

export const MAX_RECORDING_SECONDS = 60;

// 44-byte silent WAV data URI used to unlock mobile Safari/Chrome HTMLAudioElement on user gesture
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
] as const;

const MAX_TTS_CHARS = 1500;

export function mapLanguageToBcp47(language?: string): string {
  const lower = (language ?? "").trim().toLowerCase();

  // Global world languages
  if (lower.includes("spanish") || lower.includes("español") || lower.startsWith("es")) {
    return "es-ES";
  }
  if (lower.includes("french") || lower.includes("français") || lower.startsWith("fr")) {
    return "fr-FR";
  }
  if (lower.includes("german") || lower.includes("deutsch") || lower.startsWith("de")) {
    return "de-DE";
  }
  if (lower.includes("arabic") || lower.includes("عرب") || lower.startsWith("ar")) {
    return "ar-SA";
  }
  if (lower.includes("portuguese") || lower.includes("português") || lower.startsWith("pt")) {
    return "pt-BR";
  }
  if (
    lower.includes("mandarin") ||
    lower.includes("chinese") ||
    lower.includes("中文") ||
    lower.startsWith("zh")
  ) {
    return "zh-CN";
  }
  if (lower.includes("japanese") || lower.includes("日本") || lower.startsWith("ja")) {
    return "ja-JP";
  }
  if (lower.includes("korean") || lower.includes("한국") || lower.startsWith("ko")) {
    return "ko-KR";
  }
  if (lower.includes("italian") || lower.includes("italiano") || lower.startsWith("it")) {
    return "it-IT";
  }
  if (lower.includes("turkish") || lower.includes("türk") || lower.startsWith("tr")) {
    return "tr-TR";
  }
  if (lower.includes("indonesian") || lower.includes("bahasa") || lower.startsWith("id")) {
    return "id-ID";
  }
  if (lower.includes("russian") || lower.includes("рус") || lower.startsWith("ru")) {
    return "ru-RU";
  }
  if (lower.includes("dutch") || lower.includes("nederlands") || lower.startsWith("nl")) {
    return "nl-NL";
  }
  if (lower.includes("vietnamese") || lower.includes("tiếng việt") || lower.startsWith("vi")) {
    return "vi-VN";
  }
  if (lower.includes("thai") || lower.includes("ไทย") || lower.startsWith("th")) {
    return "th-TH";
  }
  if (lower.includes("urdu") || lower.includes("اردو") || lower.startsWith("ur")) {
    return "ur-PK";
  }
  if (lower.includes("hebrew") || lower.includes("עברית") || lower.startsWith("he") || lower.startsWith("iw")) {
    return "he-IL";
  }
  if (lower.includes("polish") || lower.includes("polski") || lower.startsWith("pl")) {
    return "pl-PL";
  }
  if (lower.includes("swedish") || lower.includes("svenska") || lower.startsWith("sv")) {
    return "sv-SE";
  }

  // Indian & South Asian languages
  if (
    lower.includes("hindi") ||
    lower.includes("hinglish") ||
    lower.includes("devanagari") ||
    lower.startsWith("hi")
  ) {
    return "hi-IN";
  }
  if (lower.includes("telugu") || lower.includes("tenglish") || lower.startsWith("te")) {
    return "te-IN";
  }
  if (lower.includes("kannada") || lower.startsWith("kn")) {
    return "kn-IN";
  }
  if (lower.includes("marathi") || lower.startsWith("mr")) {
    return "mr-IN";
  }
  if (lower.includes("tamil") || lower.startsWith("ta")) {
    return "ta-IN";
  }
  if (lower.includes("bengali") || lower.includes("bangla") || lower.startsWith("bn")) {
    return "bn-IN";
  }
  if (lower.includes("gujarati") || lower.startsWith("gu")) {
    return "gu-IN";
  }
  if (lower.includes("malayalam") || lower.startsWith("ml")) {
    return "ml-IN";
  }
  if (lower.includes("punjabi") || lower.startsWith("pa")) {
    return "pa-IN";
  }

  // Explicit English variants
  if (lower.includes("british") || lower.includes("uk") || lower === "en-gb") {
    return "en-GB";
  }
  if (lower.includes("indian english") || lower === "en-in") {
    return "en-IN";
  }
  if (lower.includes("english") || lower.startsWith("en")) {
    return "en-US";
  }

  return (
    (typeof navigator !== "undefined" && navigator.language) || "en-US"
  );
}

export function formatVoiceTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(seconds, MAX_RECORDING_SECONDS));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function getExtensionForAudioMime(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "audio/mp4" || base === "audio/m4a" || base === "audio/x-m4a") {
    return "m4a";
  }
  if (base === "audio/ogg") {
    return "ogg";
  }
  if (base === "audio/wav" || base === "audio/x-wav") {
    return "wav";
  }
  if (base === "audio/mpeg") {
    return "mp3";
  }
  return "webm";
}

interface UseVoiceQaOptions {
  onRecorded: (blob: Blob, mimeType: string) => void;
}

export interface UseVoiceQaResult {
  isRecordingSupported: boolean;
  isRecording: boolean;
  elapsedSec: number;
  voiceError: string | null;
  setVoiceError: (message: string | null) => void;
  voiceReplyEnabled: boolean;
  toggleVoiceReply: () => void;
  speakingTurnId: string | null;
  loadingAudioTurnId: string | null;
  startRecording: () => Promise<void>;
  cancelRecording: () => void;
  stopAndSubmitRecording: () => void;
  speakTurn: (turnId: string, text: string, language?: string) => Promise<void>;
  stopSpeaking: () => void;
  unlockAudio: () => void;
}

export function useVoiceQa({ onRecorded }: UseVoiceQaOptions): UseVoiceQaResult {
  const [isRecordingSupported, setIsRecordingSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [loadingAudioTurnId, setLoadingAudioTurnId] = useState<string | null>(
    null
  );

  const onRecordedRef = useRef(onRecorded);
  onRecordedRef.current = onRecorded;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);
  const timerIntervalRef = useRef<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const speakAbortRef = useRef<AbortController | null>(null);
  const speakSeqRef = useRef(0);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";
    setIsRecordingSupported(supported);
  }, []);

  const ensureAudioElement = useCallback((): HTMLAudioElement | null => {
    if (typeof window === "undefined") {
      return null;
    }
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    if (audioUnlockedRef.current) {
      return;
    }
    const audio = ensureAudioElement();
    if (!audio) {
      return;
    }
    // Avoid interrupting real audio if already playing
    if (!audio.paused && audio.src && audio.src !== SILENT_WAV_DATA_URI) {
      audioUnlockedRef.current = true;
      return;
    }
    try {
      audio.src = SILENT_WAV_DATA_URI;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audioUnlockedRef.current = true;
          })
          .catch(() => {
            // Will retry on next user gesture
          });
      }
    } catch {
      // Ignore unlock failures
    }
  }, [ensureAudioElement]);

  const clearRecordingTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const releaseMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakSeqRef.current += 1;

    if (speakAbortRef.current) {
      speakAbortRef.current.abort();
      speakAbortRef.current = null;
    }

    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore pause/reset errors
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }

    setSpeakingTurnId(null);
    setLoadingAudioTurnId(null);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (turnId: string, text: string, language: string | undefined, seq: number) => {
      if (
        seq !== speakSeqRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        if (seq === speakSeqRef.current) {
          setLoadingAudioTurnId(null);
          setSpeakingTurnId(null);
        }
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = mapLanguageToBcp47(language);
        utterance.rate = 1.0;

        utterance.onstart = () => {
          if (seq === speakSeqRef.current) {
            setLoadingAudioTurnId(null);
            setSpeakingTurnId(turnId);
          }
        };
        utterance.onend = () => {
          if (seq === speakSeqRef.current) {
            setLoadingAudioTurnId(null);
            setSpeakingTurnId(null);
          }
        };
        utterance.onerror = () => {
          if (seq === speakSeqRef.current) {
            setLoadingAudioTurnId(null);
            setSpeakingTurnId(null);
          }
        };

        setLoadingAudioTurnId(null);
        setSpeakingTurnId(turnId);
        window.speechSynthesis.speak(utterance);
      } catch {
        if (seq === speakSeqRef.current) {
          setLoadingAudioTurnId(null);
          setSpeakingTurnId(null);
        }
      }
    },
    []
  );

  const playCachedOrBlobUrl = useCallback(
    async (
      turnId: string,
      blobUrl: string,
      seq: number,
      fallbackText: string,
      language?: string
    ) => {
      if (seq !== speakSeqRef.current) {
        return;
      }
      const audio = ensureAudioElement();
      if (!audio) {
        speakWithBrowserFallback(turnId, fallbackText, language, seq);
        return;
      }

      audio.onended = () => {
        if (seq === speakSeqRef.current) {
          setSpeakingTurnId(null);
          setLoadingAudioTurnId(null);
        }
      };

      audio.onerror = () => {
        if (seq === speakSeqRef.current) {
          speakWithBrowserFallback(turnId, fallbackText, language, seq);
        }
      };

      audio.src = blobUrl;
      audio.currentTime = 0;

      try {
        await audio.play();
        if (seq === speakSeqRef.current) {
          audioUnlockedRef.current = true;
          setLoadingAudioTurnId(null);
          setSpeakingTurnId(turnId);
        } else {
          audio.pause();
        }
      } catch {
        if (seq === speakSeqRef.current) {
          speakWithBrowserFallback(turnId, fallbackText, language, seq);
        }
      }
    },
    [ensureAudioElement, speakWithBrowserFallback]
  );

  const speakTurn = useCallback(
    async (turnId: string, text: string, language?: string) => {
      if (speakingTurnId === turnId || loadingAudioTurnId === turnId) {
        stopSpeaking();
        return;
      }

      stopSpeaking();
      unlockAudio();

      const clipped = text.trim().slice(0, MAX_TTS_CHARS);
      if (!clipped) {
        return;
      }

      const seq = speakSeqRef.current;
      setLoadingAudioTurnId(turnId);

      const cachedUrl = audioUrlCacheRef.current.get(turnId);
      if (cachedUrl) {
        await playCachedOrBlobUrl(turnId, cachedUrl, seq, clipped, language);
        return;
      }

      const controller = new AbortController();
      speakAbortRef.current = controller;

      const payload: VoiceSpeakRequest = {
        text: clipped,
        ...(language ? { language } : {}),
      };

      try {
        const res = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (seq !== speakSeqRef.current) {
          return;
        }

        if (!res.ok) {
          speakWithBrowserFallback(turnId, clipped, language, seq);
          return;
        }

        const audioBlob = await res.blob();
        if (seq !== speakSeqRef.current) {
          return;
        }

        if (audioBlob.size <= 44) {
          speakWithBrowserFallback(turnId, clipped, language, seq);
          return;
        }

        const blobUrl = URL.createObjectURL(audioBlob);
        audioUrlCacheRef.current.set(turnId, blobUrl);
        await playCachedOrBlobUrl(turnId, blobUrl, seq, clipped, language);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (seq === speakSeqRef.current) {
          speakWithBrowserFallback(turnId, clipped, language, seq);
        }
      }
    },
    [
      loadingAudioTurnId,
      playCachedOrBlobUrl,
      speakingTurnId,
      speakWithBrowserFallback,
      stopSpeaking,
      unlockAudio,
    ]
  );

  const stopAndSubmitRecording = useCallback(() => {
    unlockAudio();
    discardRecordingRef.current = false;
    clearRecordingTimer();
    setIsRecording(false);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        releaseMediaStream();
      }
    } else {
      releaseMediaStream();
    }
  }, [clearRecordingTimer, releaseMediaStream, unlockAudio]);

  const cancelRecording = useCallback(() => {
    discardRecordingRef.current = true;
    clearRecordingTimer();
    setIsRecording(false);
    setElapsedSec(0);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        releaseMediaStream();
      }
    } else {
      releaseMediaStream();
    }
    chunksRef.current = [];
  }, [clearRecordingTimer, releaseMediaStream]);

  const startRecording = useCallback(async () => {
    setVoiceError(null);
    stopSpeaking();
    unlockAudio();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceError(
        "Voice recording is not supported in this browser. You can still type your question."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      let chosenMime = "";
      for (const candidate of MIME_CANDIDATES) {
        if (
          typeof MediaRecorder.isTypeSupported === "function" &&
          MediaRecorder.isTypeSupported(candidate)
        ) {
          chosenMime = candidate;
          break;
        }
      }

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        clearRecordingTimer();
        releaseMediaStream();
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setElapsedSec(0);

        const shouldDiscard = discardRecordingRef.current;
        const recordedChunks = chunksRef.current;
        chunksRef.current = [];

        if (shouldDiscard) {
          return;
        }

        const resolvedMime =
          recorder.mimeType || chosenMime || "audio/webm";
        const blob = new Blob(recordedChunks, { type: resolvedMime });

        if (blob.size === 0) {
          setVoiceError(
            "Could not capture audio. Please hold or speak for a moment and try again."
          );
          return;
        }

        onRecordedRef.current(blob, resolvedMime);
      };

      recorder.onerror = () => {
        clearRecordingTimer();
        releaseMediaStream();
        mediaRecorderRef.current = null;
        chunksRef.current = [];
        setIsRecording(false);
        setElapsedSec(0);
        setVoiceError(
          "Recording was interrupted. Please try speaking your question again."
        );
      };

      // Use 250ms timeslice to avoid empty-blob issue on iOS Safari
      recorder.start(250);
      setIsRecording(true);
      setElapsedSec(0);

      const startedAt = Date.now();
      clearRecordingTimer();
      timerIntervalRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSec(secs);
        if (secs >= MAX_RECORDING_SECONDS) {
          stopAndSubmitRecording();
        }
      }, 250);
    } catch (err) {
      releaseMediaStream();
      setIsRecording(false);
      setElapsedSec(0);

      if (err instanceof DOMException) {
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          setVoiceError(
            "Microphone access was denied. Please allow microphone permission in your browser and try again."
          );
          return;
        }
        if (
          err.name === "NotFoundError" ||
          err.name === "DevicesNotFoundError"
        ) {
          setVoiceError("No microphone was found on this device.");
          return;
        }
      }

      setVoiceError(
        "Could not start microphone recording. Please check your device settings or type your question."
      );
    }
  }, [
    clearRecordingTimer,
    releaseMediaStream,
    stopAndSubmitRecording,
    stopSpeaking,
    unlockAudio,
  ]);

  const toggleVoiceReply = useCallback(() => {
    setVoiceReplyEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeaking();
      } else {
        unlockAudio();
      }
      return next;
    });
  }, [stopSpeaking, unlockAudio]);

  // Clean up all timers, streams, speech, and cached blob URLs on unmount
  useEffect(() => {
    const cache = audioUrlCacheRef.current;
    return () => {
      discardRecordingRef.current = true;
      clearRecordingTimer();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore
        }
      }
      releaseMediaStream();
      stopSpeaking();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [clearRecordingTimer, releaseMediaStream, stopSpeaking]);

  return {
    isRecordingSupported,
    isRecording,
    elapsedSec,
    voiceError,
    setVoiceError,
    voiceReplyEnabled,
    toggleVoiceReply,
    speakingTurnId,
    loadingAudioTurnId,
    startRecording,
    cancelRecording,
    stopAndSubmitRecording,
    speakTurn,
    stopSpeaking,
    unlockAudio,
  };
}
