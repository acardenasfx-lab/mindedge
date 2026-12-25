import { useEffect, useMemo, useState } from "react";
import { formatShortTime } from "../domain/dates";
import { createDefaultScores, evaluateRadar, RULES_ENGINE } from "../domain/rulesEngine";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import type {
  DailyPledge,
  MarketRegime,
  OperatingMode,
  SessionSummary,
  StateCheck,
  TraderWarningId,
  VoiceNoteRecord,
} from "../types/mindedge";
import { VoiceBar } from "./VoiceBar";

interface RadarViewProps {
  mode: OperatingMode;
  todayCheck: StateCheck | null;
  todayPledge: DailyPledge | null;
  previousSessionRule: SessionSummary | null;
  onDismissPreviousRule: () => void;
  onSaveCheck: (check: Omit<StateCheck, "id" | "localDate">) => void;
  onUpdateActiveRegime: (checkId: string, regime: MarketRegime) => void;
  onSignDailyPledge: (maxLoss: string, maxTrades: string, ifThenRule: string) => void;
}

export function RadarView({
  mode,
  todayCheck,
  todayPledge,
  previousSessionRule,
  onDismissPreviousRule,
  onSaveCheck,
  onUpdateActiveRegime,
  onSignDailyPledge,
}: RadarViewProps) {
  const cfg = RULES_ENGINE.radar[mode];

  const [scores, setScores] = useState<Record<string, number>>(() => createDefaultScores(mode));
  const [regime, setRegime] = useState<MarketRegime>("trend");
  const [warnings, setWarnings] = useState<TraderWarningId[]>([]);
  const [parkedViewText, setParkedViewText] = useState("");
  const [pendingVoiceNote, setPendingVoiceNote] = useState<VoiceNoteRecord | null>(null);
  const [viewRevealed, setViewRevealed] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Daily Pledge state (independent so slider moves never erase pledge text)
  const [editingPledge, setEditingPledge] = useState(false);
  const [plLoss, setPlLoss] = useState(todayPledge?.maxLoss ?? "");
  const [plTrades, setPlTrades] = useState(todayPledge?.maxTrades ?? "3");
  const [plIfThen, setPlIfThen] = useState(todayPledge?.ifThenRule ?? "");
  const [pledgeError, setPledgeError] = useState<string | null>(null);

  useEffect(() => {
    setScores(createDefaultScores(mode));
    setRegime("trend");
    setWarnings([]);
    setParkedViewText("");
    setPendingVoiceNote(null);
    setViewRevealed(false);
  }, [mode]);

  useEffect(() => {
    if (todayPledge && !editingPledge) {
      setPlLoss(todayPledge.maxLoss);
      setPlTrades(todayPledge.maxTrades);
      setPlIfThen(todayPledge.ifThenRule);
    }
  }, [todayPledge, editingPledge]);

  const voice = useVoiceRecorder({
    context: "radar",
    mode,
    getRadarDraft: () => ({
      scores,
      regime: mode === "trader" ? regime : null,
      parkedViewText,
    }),
    onResult: (analysis) => {
      if (analysis.transcript || analysis.vocalTone) {
        setPendingVoiceNote({
          transcript: analysis.transcript || "",
          vocalTone: analysis.vocalTone || "neutro",
          shortInsight: analysis.shortInsight || undefined,
          recordedAt: new Date().toISOString(),
        });
      }
    },
  });

  useEffect(() => {
    voice.cancel();
    voice.clearResult();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const evalRes = useMemo(
    () => evaluateRadar(mode, scores, parkedViewText.trim().length > 0),
    [mode, scores, parkedViewText],
  );

  const toggleWarning = (id: TraderWarningId) => {
    setWarnings((prev) => (prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]));
  };

  const applyAiSuggestions = () => {
    const res = voice.result;
    if (!res) return;

    if (res.suggestedScores) {
      setScores((prev) => {
        const next = { ...prev };
        cfg.variables.forEach((v) => {
          const val = res.suggestedScores?.[v.id];
          if (val !== null && val !== undefined && Number(val) >= 1 && Number(val) <= 5) {
            next[v.id] = Math.round(Number(val));
          }
        });
        return next;
      });
    }

    if (mode === "trader") {
      if (res.suggestedRegime && ["trend", "range", "transition"].includes(res.suggestedRegime)) {
        setRegime(res.suggestedRegime);
      }
      if (Array.isArray(res.suggestedWarnings)) {
        setWarnings((prev) => {
          const next = [...prev];
          res.suggestedWarnings?.forEach((w) => {
            if ((w === "winning_streak" || w === "expecting_reversal") && !next.includes(w)) {
              next.push(w);
            }
          });
          return next;
        });
      }
      if (res.extractedView && !parkedViewText.trim()) {
        setParkedViewText(res.extractedView);
      }
    }

    voice.clearResult();
  };

  const handleSaveRadarCheck = () => {
    const viewText = parkedViewText.trim();
    const res = evaluateRadar(mode, scores, viewText.length > 0);
    const now = new Date().toISOString();

    onSaveCheck({
      timestamp: now,
      mode,
      scores: { ...scores },
      rawScore: res.rawScore,
      trafficLight: res.light,
      killSwitchTriggered: res.killSwitch,
      regime: mode === "trader" ? regime : null,
      regimeHistory: mode === "trader" ? [{ regime, at: now }] : [],
      activeWarnings: mode === "trader" ? [...warnings] : [],
      parkedView:
        mode === "trader" && viewText
          ? { text: viewText, parkedAt: now, overrodeNeutralityVeto: res.overrodeNeutrality }
          : null,
      voiceNote: pendingVoiceNote,
    });

    setParkedViewText("");
    setPendingVoiceNote(null);
    setViewRevealed(false);
    voice.clearResult();
    setSavedNotice(
      mode === "trader"
        ? "Calibración registrada y view estacionado."
        : "Filtro pre-decisión registrado.",
    );
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleSignPledge = () => {
    const loss = plLoss.trim();
    const trades = plTrades.trim();
    const rule = plIfThen.trim();
    if (!loss || !trades || !rule) {
      setPledgeError("Completa los tres campos para firmar tu compromiso.");
      return;
    }
    setPledgeError(null);
    onSignDailyPledge(loss, trades, rule);
    setEditingPledge(false);
  };

  const trafficToneClasses =
    evalRes.light === "green"
      ? "bg-[var(--green-bg)] border-[rgba(52,211,153,0.35)] text-[var(--green)]"
      : evalRes.light === "yellow"
        ? "bg-[var(--amber-bg)] border-[rgba(251,191,36,0.35)] text-[var(--amber)]"
        : "bg-[var(--red-bg)] border-[rgba(248,113,113,0.35)] text-[var(--red)]";

  const todayBadgeClass =
    todayCheck?.trafficLight === "green"
      ? "me-badge-green"
      : todayCheck?.trafficLight === "yellow"
        ? "me-badge-amber"
        : "me-badge-red";

  return (
    <section id="tab-radar" aria-label="Radar de Estado">
      <div className="mb-5 border-l-2 border-[var(--border-strong)] pl-3.5">
        <h2 className="font-serif text-[24px] leading-snug text-[var(--text)]">
          {mode === "trader" ? "Radar Pre-Mercado" : "Filtro Pre-Decisión"}
        </h2>
        <p className="mt-0.5 text-[var(--muted)]">
          {mode === "trader"
            ? "Evalúa tu capacidad biológica y cognitiva antes de abrir gráficos."
            : "Filtra el ruido, la urgencia y el horizonte antes de tocar la cartera."}
        </p>
      </div>

      {mode === "trader" && previousSessionRule && (
        <div
          id="tomorrow-rule-banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-3.5 rounded-[8px] border border-[rgba(251,191,36,0.4)] border-l-[3px] border-l-[var(--amber)] bg-[var(--surface)] px-4 py-3.5"
        >
          <div>
            <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--amber)]">
              Regla dejada en el cierre anterior ({previousSessionRule.date})
            </div>
            <div className="font-serif text-[16px] text-[var(--text)]">
              «{previousSessionRule.ruleForTomorrow}»
            </div>
          </div>
          <button type="button" className="me-btn me-btn-sm" onClick={onDismissPreviousRule}>
            Entendido
          </button>
        </div>
      )}

      {voice.error && (
        <div
          role="alert"
          className="mb-3 rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] px-3 py-2 text-[12px] text-[var(--red)]"
        >
          {voice.error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="mb-3 rounded-[6px] border border-[rgba(52,211,153,0.35)] bg-[var(--green-bg)] px-3 py-2 text-[12px] text-[var(--green)]"
        >
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Left column: Sliders & Controls */}
        <div className="me-card">
          <VoiceBar
            title="Check-in / Contraste por Voz (IA)"
            idleSubtitle="Mueve los deslizadores y habla 20 seg para contrastar."
            analyzingSubtitle="Analizando tono y contenido..."
            idleButtonLabel="Hablar 20–30 seg"
            isRecording={voice.isRecording}
            isAnalyzing={voice.isAnalyzing}
            elapsed={voice.elapsed}
            onToggle={voice.toggleRecording}
          />

          {cfg.variables.map((v, idx) => {
            const val = scores[v.id] ?? 3;
            const desc =
              v.anchors[String(val) as "1" | "3" | "5"] ||
              (val === 2 ? "Entre crítico y funcional" : "Entre funcional y óptimo");
            return (
              <div
                key={v.id}
                className={`mb-4 pb-4 ${idx < cfg.variables.length - 1 ? "border-b border-[var(--border)]" : ""}`}
              >
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label htmlFor={`slider-${v.id}`} className="text-[14px] font-medium text-[var(--text)]">
                    {v.label}{" "}
                    <span className="text-[12px] font-normal text-[var(--muted)]">
                      ({Math.round(v.weight * 100)}%)
                    </span>
                  </label>
                  <span className="font-mono text-[15px] font-semibold text-[var(--text)]">{val} / 5</span>
                </div>
                <input
                  id={`slider-${v.id}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={val}
                  onChange={(e) => setScores((prev) => ({ ...prev, [v.id]: Number(e.target.value) }))}
                />
                <div className="mt-1.5 min-h-[18px] text-[12px] text-[var(--muted)]">{desc}</div>
              </div>
            );
          })}

          {mode === "trader" && (
            <>
              <div className="mb-4 mt-4">
                <span className="me-label">Régimen Objetivo del Mercado</span>
                <div className="flex flex-wrap gap-2">
                  {RULES_ENGINE.radar.trader.regimes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`me-pill ${regime === r.id ? "me-pill-active" : ""}`}
                      onClick={() => setRegime(r.id)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4 mt-4">
                <span className="me-label">Controles de Advertencia</span>
                <div className="space-y-2.5">
                  {RULES_ENGINE.radar.trader.warningToggles.map((t) => (
                    <label
                      key={t.id}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
                    >
                      <span className="text-[12px] text-[var(--text)]">{t.question}</span>
                      <input
                        type="checkbox"
                        checked={warnings.includes(t.id)}
                        onChange={() => toggleWarning(t.id)}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--amber)]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="parked-view-input" className="me-label">
                  Aduana de Views (Opcional — 10 seg)
                </label>
                <input
                  id="parked-view-input"
                  type="text"
                  placeholder="Ej. Creo que tras el dato macro el índice debe caer..."
                  value={parkedViewText}
                  onChange={(e) => setParkedViewText(e.target.value)}
                />
                <div className="mt-1.5 text-[12px] text-[var(--muted)]">
                  Al guardar, quedará estacionado y oculto. En sesión solo operan las señales.
                </div>
              </div>
            </>
          )}

          {pendingVoiceNote && !voice.result && (
            <div className="mt-3 rounded-[6px] border border-[rgba(96,165,250,0.3)] bg-[var(--blue-bg)] px-3 py-2 text-[12px] text-[var(--blue)]">
              Nota de voz lista para guardarse con esta calibración (tono: {pendingVoiceNote.vocalTone}).
            </div>
          )}

          <button
            id="btn-save-radar"
            type="button"
            className="me-btn me-btn-primary mt-6 w-full"
            onClick={handleSaveRadarCheck}
          >
            {mode === "trader"
              ? "Registrar Calibración y Estacionar View"
              : "Registrar Filtro Pre-Decisión"}
          </button>
        </div>

        {/* Right column: Contrast Card, Traffic Light, Daily Pledge, Today's Calibration */}
        <div className="space-y-4">
          {voice.result && (
            <div className="rounded-[8px] border border-[rgba(96,165,250,0.4)] bg-[var(--surface)] p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="font-serif text-[17px] text-[var(--text)]">Contraste de Voz (IA)</span>
                <span className="me-badge me-badge-blue">
                  Tono: {voice.result.vocalTone || "neutro"}
                </span>
              </div>

              {voice.result.transcript && (
                <div className="my-2 border-l-2 border-[var(--border-strong)] pl-2.5 text-[12px] italic text-[var(--muted)]">
                  «{voice.result.transcript}»
                </div>
              )}

              {voice.result.shortInsight && (
                <p className="mb-2 text-[12px] text-[var(--text)]">
                  <strong>Lectura:</strong> {voice.result.shortInsight}
                </p>
              )}

              {voice.result.extractedView && (
                <div className="mb-2 text-[12px] text-[var(--muted)]">
                  <strong>View detectado:</strong> «{voice.result.extractedView}»
                </div>
              )}

              <table className="my-2.5 w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-[10px] uppercase tracking-[0.06em] text-[var(--muted)]">
                    <th className="px-2 py-1.5 font-medium">Variable</th>
                    <th className="px-2 py-1.5 font-medium">Marcaste</th>
                    <th className="px-2 py-1.5 font-medium">Tu voz</th>
                  </tr>
                </thead>
                <tbody>
                  {cfg.variables.map((v) => {
                    const userVal = scores[v.id] ?? 3;
                    const aiVal = voice.result?.suggestedScores?.[v.id];
                    const hasAi = aiVal !== null && aiVal !== undefined;
                    const isDiff = hasAi && Math.abs(userVal - Number(aiVal)) >= 1;
                    return (
                      <tr
                        key={v.id}
                        className={`border-b border-[var(--border)] ${isDiff ? "bg-[var(--amber-bg)]" : ""}`}
                      >
                        <td className="px-2 py-1.5">{v.label}</td>
                        <td className="px-2 py-1.5 font-mono">{userVal}</td>
                        <td className="px-2 py-1.5 font-mono">{hasAi ? aiVal : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {voice.result.contradictions && voice.result.contradictions.length > 0 && (
                <div className="space-y-1.5">
                  {voice.result.contradictions.map((c, i) => (
                    <div
                      key={`${c.field}-${i}`}
                      className="rounded-[6px] border border-[rgba(251,191,36,0.3)] bg-[var(--amber-bg)] px-2.5 py-2 text-[12px] text-[var(--amber)]"
                    >
                      <strong>Disonancia ({c.field}):</strong> {c.reason}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="me-btn me-btn-primary me-btn-sm flex-1"
                  onClick={applyAiSuggestions}
                >
                  Aplicar ajustes sugeridos
                </button>
                <button
                  type="button"
                  className="me-btn me-btn-sm"
                  onClick={() => voice.clearResult()}
                >
                  Mantener mi evaluación
                </button>
              </div>
            </div>
          )}

          {/* Traffic Light Box */}
          <div className={`rounded-[8px] border p-5 text-center ${trafficToneClasses}`}>
            <div className="font-mono text-[38px] font-bold leading-tight">
              {evalRes.rawScore.toFixed(0)}
            </div>
            <div className="mt-1 text-[13px] font-semibold uppercase tracking-[0.14em]">
              Semáforo {RULES_ENGINE.radar.thresholds[evalRes.light].label}
            </div>
            {evalRes.killSwitch && (
              <div className="mt-2">
                <span className="me-badge me-badge-red">Veto: {evalRes.killSwitch}</span>
              </div>
            )}
            <p className="mt-3 text-[13px] text-[var(--text)]">{cfg.guidance[evalRes.light]}</p>
          </div>

          {/* Daily Pledge (Trader only) */}
          {mode === "trader" && (
            <div className="me-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-serif text-[17px] text-[var(--text)]">
                  {todayPledge && !editingPledge ? "Compromiso Diario" : "Compromiso Diario (Daily Pledge)"}
                </span>
                {todayPledge && !editingPledge ? (
                  <span className="me-badge me-badge-green">
                    Firmado · {formatShortTime(todayPledge.signedAt)}
                  </span>
                ) : (
                  <span className="me-badge me-badge-muted">Sin firmar</span>
                )}
              </div>

              {todayPledge && !editingPledge ? (
                <>
                  <div className="rounded-[6px] border border-[rgba(52,211,153,0.35)] bg-[var(--bg)] p-3.5">
                    <div className="mb-3 grid grid-cols-2 gap-2.5">
                      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] p-2.5 text-center">
                        <div className="font-mono text-[16px] font-semibold text-[var(--text)]">
                          {todayPledge.maxLoss}
                        </div>
                        <div className="text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
                          Pérdida máx.
                        </div>
                      </div>
                      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] p-2.5 text-center">
                        <div className="font-mono text-[16px] font-semibold text-[var(--text)]">
                          {todayPledge.maxTrades}
                        </div>
                        <div className="text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
                          Máx. trades
                        </div>
                      </div>
                    </div>
                    <div className="text-[12px] text-[var(--muted)]">Regla Si-Entonces:</div>
                    <div className="mt-1 text-[13px] text-[var(--text)]">«{todayPledge.ifThenRule}»</div>
                  </div>
                  <div className="mt-2 text-right">
                    <button
                      type="button"
                      className="me-btn me-btn-ghost me-btn-sm"
                      onClick={() => setEditingPledge(true)}
                    >
                      Editar compromiso
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {pledgeError && (
                    <div className="mb-2.5 rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] px-2.5 py-1.5 text-[12px] text-[var(--red)]">
                      {pledgeError}
                    </div>
                  )}
                  <div className="mb-2.5 grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="pl-loss" className="me-label">
                        Pérdida máx. diaria
                      </label>
                      <input
                        id="pl-loss"
                        type="text"
                        placeholder="Ej. 50 pts o 2%"
                        value={plLoss}
                        onChange={(e) => setPlLoss(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="pl-trades" className="me-label">
                        Máx. de trades
                      </label>
                      <input
                        id="pl-trades"
                        type="number"
                        min={1}
                        placeholder="Ej. 3"
                        value={plTrades}
                        onChange={(e) => setPlTrades(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label htmlFor="pl-ifthen" className="me-label">
                      Regla Si-Entonces (1 línea)
                    </label>
                    <input
                      id="pl-ifthen"
                      type="text"
                      placeholder="Si me salta un stop por contra-view, cierro el gráfico 10 min."
                      value={plIfThen}
                      onChange={(e) => setPlIfThen(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      id="btn-sign-pledge"
                      type="button"
                      className="me-btn me-btn-primary me-btn-sm flex-1"
                      onClick={handleSignPledge}
                    >
                      Firmar compromiso de hoy
                    </button>
                    {todayPledge && (
                      <button
                        type="button"
                        className="me-btn me-btn-sm"
                        onClick={() => setEditingPledge(false)}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Today's Active Calibration */}
          {todayCheck && (
            <div className="me-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-serif text-[17px] text-[var(--text)]">
                  Calibración activa de hoy
                </span>
                <span className={`me-badge ${todayBadgeClass}`}>
                  {todayCheck.rawScore.toFixed(0)} ·{" "}
                  {RULES_ENGINE.radar.thresholds[todayCheck.trafficLight].label}
                </span>
              </div>

              {mode === "trader" ? (
                <>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--muted)]">Régimen actual:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {RULES_ENGINE.radar.trader.regimes.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          className={`me-pill !px-2.5 !py-1 !text-[11px] ${
                            todayCheck.regime === r.id ? "me-pill-active" : ""
                          }`}
                          onClick={() => onUpdateActiveRegime(todayCheck.id, r.id)}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {todayCheck.activeWarnings.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {todayCheck.activeWarnings.map((w) => {
                        const wo = RULES_ENGINE.radar.trader.warningToggles.find((x) => x.id === w);
                        return (
                          <span key={w} className="me-badge me-badge-amber">
                            {wo ? wo.badge : w}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {todayCheck.parkedView && (
                    <div className="mt-3 rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] text-[var(--muted)]">View estacionado:</span>
                        <button
                          type="button"
                          className="me-btn me-btn-ghost me-btn-sm"
                          onClick={() => setViewRevealed((r) => !r)}
                        >
                          {viewRevealed ? "Ocultar" : "Ver"}
                        </button>
                      </div>
                      <div
                        className={`mt-1 text-[12px] text-[var(--text)] ${
                          viewRevealed ? "me-blur-revealed" : "me-blur"
                        }`}
                      >
                        «{todayCheck.parkedView.text}»
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[12px] text-[var(--muted)]">
                  Último filtro registrado a las {formatShortTime(todayCheck.timestamp)}.
                </div>
              )}

              {todayCheck.voiceNote && (
                <div className="mt-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.06em] text-[var(--muted)]">
                      Registro de voz
                    </span>
                    <span className="me-badge me-badge-blue">{todayCheck.voiceNote.vocalTone}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] italic text-[var(--muted)]">
                    «{todayCheck.voiceNote.transcript}»
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
