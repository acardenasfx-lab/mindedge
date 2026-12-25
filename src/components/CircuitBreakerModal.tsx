import { useEffect, useMemo, useRef, useState } from "react";
import {
  evaluateCircuitBreakerExit,
  getBreathingCycles,
  RULES_ENGINE,
} from "../domain/rulesEngine";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { playBreathingTone, stopAllBreathingTones } from "../services/audioEngine";
import type {
  InterventionLog,
  MarketRegime,
  OperatingMode,
  StateCheck,
  TriggerCategory,
  VoiceNoteRecord,
} from "../types/mindedge";
import { VoiceBar } from "./VoiceBar";

interface CircuitBreakerModalProps {
  isOpen: boolean;
  mode: OperatingMode;
  audioEnabled: boolean;
  audioVolume: number;
  todayCheck: StateCheck | null;
  todayTraderCheck: StateCheck | null;
  onClose: () => void;
  onUpdateActiveRegime: (checkId: string, regime: MarketRegime) => void;
  onComplete: (
    log: Omit<InterventionLog, "id" | "localDate">,
    cooldownMinutes: number,
    options: { openVault: boolean },
  ) => void;
}

const CATEGORY_LABELS: Record<TriggerCategory, string> = {
  impulsivity: "Impulsividad y Alta Activación",
  fear: "Miedo y Parálisis",
  cognitive_rigidity: "Rigidez Cognitiva (Analista vs. Ejecutor)",
};

export function CircuitBreakerModal({
  isOpen,
  mode,
  audioEnabled,
  audioVolume,
  todayCheck,
  todayTraderCheck,
  onClose,
  onUpdateActiveRegime,
  onComplete,
}: CircuitBreakerModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [triggerId, setTriggerId] = useState<string | null>(null);
  const [initialIntensity, setInitialIntensity] = useState(3);
  const [finalIntensity, setFinalIntensity] = useState(2);
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  const [voiceNote, setVoiceNote] = useState<VoiceNoteRecord | null>(null);

  // Breathing state
  const [breathCycle, setBreathCycle] = useState(1);
  const [breathTotalCycles, setBreathTotalCycles] = useState(3);
  const [breathPhaseLabel, setBreathPhaseLabel] = useState("Prepárate");
  const [breathSecLeft, setBreathSecLeft] = useState<string>("...");
  const [breathScale, setBreathScale] = useState(1);
  const [breathDurationSec, setBreathDurationSec] = useState(0.5);
  const [breathComplete, setBreathComplete] = useState(false);

  const audioRef = useRef({ enabled: audioEnabled, volume: audioVolume });
  useEffect(() => {
    audioRef.current = { enabled: audioEnabled, volume: audioVolume };
  }, [audioEnabled, audioVolume]);

  const triggers = RULES_ENGINE.circuitBreaker.triggers[mode];
  const trigger = useMemo(() => triggers.find((t) => t.id === triggerId) || null, [triggers, triggerId]);

  const voice = useVoiceRecorder({
    context: "cb",
    mode,
    onResult: (parsed) => {
      const validIds = triggers.map((t) => t.id);
      if (parsed.detectedTriggerId && validIds.includes(parsed.detectedTriggerId)) {
        setTriggerId(parsed.detectedTriggerId);
      }
      if (parsed.estimatedIntensity && parsed.estimatedIntensity >= 1 && parsed.estimatedIntensity <= 5) {
        setInitialIntensity(Math.round(parsed.estimatedIntensity));
      }
      if (parsed.transcript || parsed.vocalTone) {
        setVoiceNote({
          transcript: parsed.transcript || "",
          vocalTone: parsed.vocalTone || "neutro",
          shortInsight: parsed.shortInsight || undefined,
          recordedAt: new Date().toISOString(),
        });
      }
    },
  });

  // Reset modal cleanly on open/close
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setTriggerId(null);
      setInitialIntensity(3);
      setFinalIntensity(2);
      setAnswer(null);
      setVoiceNote(null);
      setBreathComplete(false);
      voice.clearResult();
    } else {
      voice.cancel();
      stopAllBreathingTones();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Step 2 physiological breathing timer + Web Audio API
  useEffect(() => {
    if (!isOpen || step !== 2 || !trigger) return;

    const proto = RULES_ENGINE.circuitBreaker.protocols[trigger.protocolId];
    const totalCycles = getBreathingCycles(initialIntensity);
    let cycle = 1;
    let phaseIdx = 0;
    let secLeft = proto.phases[0].seconds;

    setBreathTotalCycles(totalCycles);
    setBreathComplete(false);

    const applyPhase = () => {
      const p = proto.phases[phaseIdx];
      setBreathPhaseLabel(p.label);
      setBreathCycle(cycle);
      setBreathSecLeft(String(secLeft));
      setBreathDurationSec(p.seconds);

      if (p.type === "inhale") setBreathScale(1.32);
      else if (p.type === "inhale_top") setBreathScale(1.42);
      else if (p.type === "exhale") setBreathScale(0.82);

      playBreathingTone(p.freqHz, p.seconds, audioRef.current.enabled, audioRef.current.volume);
    };

    applyPhase();

    const timerId = window.setInterval(() => {
      secLeft -= 1;
      if (secLeft <= 0) {
        phaseIdx += 1;
        if (phaseIdx >= proto.phases.length) {
          phaseIdx = 0;
          cycle += 1;
          if (cycle > totalCycles) {
            window.clearInterval(timerId);
            setBreathDurationSec(0.5);
            setBreathScale(1);
            setBreathSecLeft("✓");
            setBreathPhaseLabel("Regulación completada");
            setBreathComplete(true);
            return;
          }
        }
        secLeft = proto.phases[phaseIdx].seconds;
        applyPhase();
      } else {
        setBreathSecLeft(String(secLeft));
      }
    }, 1000);

    return () => {
      window.clearInterval(timerId);
      stopAllBreathingTones();
    };
  }, [isOpen, step, trigger, initialIntensity]);

  if (!isOpen) return null;

  const handleClose = () => {
    voice.cancel();
    stopAllBreathingTones();
    onClose();
  };

  const handleFinish = () => {
    if (!trigger || !answer) return;
    const { outcome, cooldownMinutes } = evaluateCircuitBreakerExit(mode, initialIntensity, finalIntensity);
    onComplete(
      {
        stateCheckId: todayCheck ? todayCheck.id : null,
        timestamp: new Date().toISOString(),
        mode,
        triggerId: trigger.id,
        protocolId: trigger.protocolId,
        intensityBefore: initialIntensity,
        intensityAfter: finalIntensity,
        cutQuestionAnswer: answer,
        outcome,
        cooldownMinutes,
        thesisId: null,
        voiceNote,
      },
      cooldownMinutes,
      { openVault: Boolean(mode === "investor" && trigger.openVault) },
    );
    handleClose();
  };

  const proto = trigger ? RULES_ENGINE.circuitBreaker.protocols[trigger.protocolId] : null;

  return (
    <div
      id="modal-cb"
      role="dialog"
      aria-modal="true"
      aria-label="Cortacircuitos"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#060709f0] p-5 backdrop-blur-md"
    >
      <div className="max-h-[92vh] w-full max-w-[660px] overflow-y-auto rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] p-7">
        {/* STEP 1: CAPTURE */}
        {step === 1 && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 className="font-serif text-[22px] text-[var(--text)]">Cortacircuitos</h2>
              <button type="button" className="me-btn me-btn-ghost me-btn-sm" onClick={handleClose}>
                Cerrar ✕
              </button>
            </div>
            <p className="mb-4 text-[12px] text-[var(--muted)]">
              Paso 1 de 4 — Identifica el detonante o suéltalo por voz.
            </p>

            {voice.error && (
              <div
                role="alert"
                className="mb-3 rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] px-3 py-2 text-[12px] text-[var(--red)]"
              >
                {voice.error}
              </div>
            )}

            <VoiceBar
              title="Triaje Rápido por Voz"
              idleSubtitle="Habla 10 seg sobre lo que sientes ahora."
              analyzingSubtitle="Identificando detonante..."
              idleButtonLabel="Hablar 10 seg"
              isRecording={voice.isRecording}
              isAnalyzing={voice.isAnalyzing}
              elapsed={voice.elapsed}
              onToggle={voice.toggleRecording}
            />

            {voice.result && (
              <div className="mb-3 rounded-[8px] border border-[rgba(96,165,250,0.4)] bg-[var(--surface)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--blue)]">Triaje IA</span>
                  <span className="me-badge me-badge-blue">{voice.result.vocalTone || "neutro"}</span>
                </div>
                {voice.result.transcript && (
                  <div className="my-1.5 border-l-2 border-[var(--border-strong)] pl-2.5 text-[12px] italic text-[var(--muted)]">
                    «{voice.result.transcript}»
                  </div>
                )}
                {voice.result.shortInsight && (
                  <div className="text-[12px] text-[var(--text)]">{voice.result.shortInsight}</div>
                )}
              </div>
            )}

            {(["impulsivity", "fear", "cognitive_rigidity"] as TriggerCategory[]).map((cat) => {
              const items = triggers.filter((t) => t.category === cat);
              if (!items.length) return null;
              return (
                <div key={cat}>
                  <div className="mb-2 mt-3.5 text-[11px] uppercase tracking-[0.1em] text-[var(--muted)]">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  {items.map((t) => {
                    const selected = triggerId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTriggerId(t.id)}
                        className={`me-btn mb-1.5 w-full !justify-between !px-3.5 !py-2.5 text-left ${
                          selected
                            ? "!border-[var(--red)] !bg-[var(--red-bg)] !text-[var(--text)]"
                            : "!bg-[var(--bg)]"
                        }`}
                      >
                        <span>{t.label}</span>
                        <span className="font-mono text-[12px] text-[var(--muted)]">{t.protocolId}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}

            <div className="mt-4">
              <label htmlFor="cb-initial-range" className="me-label">
                Intensidad inicial:{" "}
                <span className="font-mono text-[var(--text)]">{initialIntensity} / 5</span>
              </label>
              <input
                id="cb-initial-range"
                type="range"
                min={1}
                max={5}
                step={1}
                value={initialIntensity}
                onChange={(e) => setInitialIntensity(Number(e.target.value))}
              />
            </div>

            <button
              id="btn-cb-start"
              type="button"
              disabled={!triggerId}
              className="me-btn me-btn-danger mt-4 w-full"
              onClick={() => {
                voice.cancel();
                setStep(2);
              }}
            >
              Iniciar Regulación Fisiológica
            </button>
          </div>
        )}

        {/* STEP 2: PHYSIOLOGICAL REGULATION */}
        {step === 2 && trigger && proto && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-[var(--muted)]">Paso 2 de 4 — Regulación</span>
              <span className="me-badge me-badge-muted">{proto.name}</span>
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--muted)]">{proto.description}</p>

            <div className="flex flex-col items-center justify-center py-9">
              <div
                id="breath-circle"
                style={{
                  transform: `scale(${breathScale})`,
                  transitionDuration: `${breathDurationSec}s`,
                }}
                className="flex h-[140px] w-[140px] items-center justify-center rounded-full border-2 border-[var(--text)] bg-[rgba(232,234,237,0.05)] font-mono text-[28px] transition-transform ease-linear"
              >
                {breathSecLeft}
              </div>
              <div className="mt-6 text-center font-serif text-[22px] text-[var(--text)]">
                {breathPhaseLabel}
              </div>
              <div className="mt-1.5 font-mono text-[12px] text-[var(--muted)]">
                Ciclo {breathCycle} de {breathTotalCycles}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button type="button" className="me-btn me-btn-ghost me-btn-sm" onClick={handleClose}>
                Cancelar
              </button>
              <button
                id="btn-cb-next"
                type="button"
                disabled={!breathComplete}
                className="me-btn me-btn-primary"
                onClick={() => setStep(3)}
              >
                Continuar al Corte Cognitivo
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: COGNITIVE CUT */}
        {step === 3 && trigger && (
          <div>
            <span className="text-[12px] text-[var(--muted)]">
              Paso 3 de 4 — Corte Cognitivo ({trigger.author})
            </span>

            <blockquote className="my-4 border-l-2 border-[var(--text)] pl-4 font-serif text-[20px] italic text-white">
              «{trigger.anchor}»
            </blockquote>

            {trigger.showParkedView && todayTraderCheck?.parkedView && (
              <div className="mb-4 rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-3">
                <span className="text-[12px] text-[var(--muted)]">Tu view estacionado hoy:</span>
                <div className="mt-1 text-[12px] text-[var(--text)]">
                  «{todayTraderCheck.parkedView.text}»
                </div>
              </div>
            )}

            <div className="mb-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="mb-1 text-[12px] text-[var(--muted)]">Pregunta de corte:</div>
              <div className="text-[15px] font-medium text-[var(--text)]">{trigger.cutQuestion}</div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAnswer("yes")}
                  className={`me-btn me-btn-sm ${
                    answer === "yes"
                      ? "!border-[var(--green)] !bg-[var(--green-bg)] !text-[var(--green)]"
                      : "!bg-[var(--surface)]"
                  }`}
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setAnswer("no")}
                  className={`me-btn me-btn-sm ${
                    answer === "no"
                      ? "!border-[var(--red)] !bg-[var(--red-bg)] !text-[var(--red)]"
                      : "!bg-[var(--surface)]"
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {trigger.promptRegimeUpdate && todayTraderCheck && (
              <div className="mb-4">
                <span className="me-label">Actualizar Régimen Objetivo</span>
                <div className="flex flex-wrap gap-1.5">
                  {RULES_ENGINE.radar.trader.regimes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`me-pill !px-3 !py-1 !text-[12px] ${
                        todayTraderCheck.regime === r.id ? "me-pill-active" : ""
                      }`}
                      onClick={() => onUpdateActiveRegime(todayTraderCheck.id, r.id)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mb-4 text-[12px] text-[var(--muted)]">
              <strong className="text-[var(--text)]">Acción sugerida:</strong> {trigger.suggestedAction}
            </p>

            <button
              type="button"
              disabled={!answer}
              className="me-btn me-btn-primary w-full"
              onClick={() => setStep(4)}
            >
              Evaluar Salida
            </button>
          </div>
        )}

        {/* STEP 4: EXIT CHECK */}
        {step === 4 && (
          <div>
            <span className="text-[12px] text-[var(--muted)]">Paso 4 de 4 — Verificación de Salida</span>
            <h2 className="mb-4 mt-1 font-serif text-[22px] text-[var(--text)]">
              ¿Cuál es tu intensidad ahora?
            </h2>

            <label htmlFor="cb-final-range" className="me-label">
              Intensidad final:{" "}
              <span className="font-mono text-[var(--text)]">{finalIntensity} / 5</span> (Inicial:{" "}
              {initialIntensity})
            </label>
            <input
              id="cb-final-range"
              type="range"
              min={1}
              max={5}
              step={1}
              value={finalIntensity}
              onChange={(e) => setFinalIntensity(Number(e.target.value))}
            />

            <button
              id="btn-cb-finish"
              type="button"
              className="me-btn me-btn-primary mt-6 w-full"
              onClick={handleFinish}
            >
              Registrar y Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
