import { useCallback, useEffect, useRef, useState } from "react";
import type { GeminiVoiceAnalysis, OperatingMode } from "../types/mindedge";
import { getEffectiveApiKey } from "../services/storage";
import {
  analyzeAudioWithGemini,
  type RadarVoiceContextPayload,
  type VoiceContextType,
} from "../services/voiceService";

const MAX_RECORDING_SECONDS = 45;

export interface UseVoiceRecorderOptions {
  context: VoiceContextType;
  mode: OperatingMode;
  getRadarDraft?: () => RadarVoiceContextPayload;
  onResult?: (analysis: GeminiVoiceAnalysis) => void;
}

export function useVoiceRecorder({ context, mode, getRadarDraft, onResult }: UseVoiceRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeminiVoiceAnalysis | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const requestIdRef = useRef(0);

  const onResultRef = useRef(onResult);
  const getRadarDraftRef = useRef(getRadarDraft);

  useEffect(() => {
    onResultRef.current = onResult;
    getRadarDraftRef.current = getRadarDraft;
  }, [onResult, getRadarDraft]);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    requestIdRef.current += 1;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    cleanupMedia();
    setIsRecording(false);
    setIsAnalyzing(false);
    setElapsed(0);
  }, [cleanupMedia]);

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  const toggleRecording = useCallback(async () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    setError(null);
    const { key } = getEffectiveApiKey();
    if (!key) {
      setError("Configura primero tu API Key de Gemini en la pestaña «Reglas & Datos».");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Tu navegador no soporta grabación de audio o requiere HTTPS / localhost.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const mimeType = preferredTypes.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) || "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      cancelledRef.current = false;
      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;
      setIsRecording(true);
      setElapsed(0);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const wasCancelled = cancelledRef.current;
        const recordedMime = (recorder.mimeType || "audio/webm").split(";")[0];
        const recordedChunks = [...chunksRef.current];
        cleanupMedia();
        setIsRecording(false);

        if (wasCancelled) return;

        const blob = new Blob(recordedChunks, { type: recordedMime });
        if (blob.size < 500) {
          setError("El audio fue demasiado corto. Intenta hablar al menos 3 segundos.");
          return;
        }

        const reqId = ++requestIdRef.current;
        setIsAnalyzing(true);

        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            const dataUrl = typeof reader.result === "string" ? reader.result : "";
            const base64Audio = dataUrl.split(",")[1];
            if (!base64Audio) throw new Error("No se pudo codificar el audio.");

            const analysis = await analyzeAudioWithGemini({
              base64Audio,
              mimeType: recordedMime,
              context,
              mode,
              radarDraft: getRadarDraftRef.current ? getRadarDraftRef.current() : undefined,
            });

            if (reqId !== requestIdRef.current) return;
            setResult(analysis);
            onResultRef.current?.(analysis);
          } catch (err) {
            if (reqId !== requestIdRef.current) return;
            const message = err instanceof Error ? err.message : "Error desconocido";
            setError(`Error al analizar audio: ${message}`);
          } finally {
            if (reqId === requestIdRef.current) {
              setIsAnalyzing(false);
            }
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      let seconds = 0;
      timerRef.current = window.setInterval(() => {
        seconds += 1;
        setElapsed(seconds);
        if (seconds >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      cleanupMedia();
      setIsRecording(false);
      setError("No se pudo acceder al micrófono. Verifica los permisos del navegador.");
    }
  }, [cleanupMedia, context, isRecording, mode, stopRecording]);

  const clearResult = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return {
    isRecording,
    isAnalyzing,
    elapsed,
    error,
    result,
    toggleRecording,
    cancel,
    clearResult,
  };
}
