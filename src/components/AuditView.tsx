import { useEffect, useMemo, useState } from "react";
import { isRecordFromToday } from "../domain/dates";
import { classifyDecision, RULES_ENGINE, suggestGameLevel } from "../domain/rulesEngine";
import type {
  DecisionAudit,
  GameLevel,
  InterventionLog,
  OperatingMode,
  ProcessChecks,
  QuadrantKey,
  SessionSummary,
  StateCheck,
} from "../types/mindedge";

interface AuditViewProps {
  mode: OperatingMode;
  today: string;
  todayCheck: StateCheck | null;
  decisionAudits: DecisionAudit[];
  interventionLogs: InterventionLog[];
  sessionSummaries: SessionSummary[];
  onAddAudit: (audit: Omit<DecisionAudit, "id" | "localDate">) => void;
  onSaveSessionSummary: (summary: Omit<SessionSummary, "id" | "date">) => void;
}

const DEFAULT_CHECKS: ProcessChecks = {
  signal_strict: true,
  risk_respected: true,
  exit_managed: true,
};

export function AuditView({
  mode,
  today,
  todayCheck,
  decisionAudits,
  interventionLogs,
  sessionSummaries,
  onAddAudit,
  onSaveSessionSummary,
}: AuditViewProps) {
  const [asset, setAsset] = useState("");
  const [isOmission, setIsOmission] = useState(false);
  const [checks, setChecks] = useState<ProcessChecks>({ ...DEFAULT_CHECKS });
  const [outcome, setOutcome] = useState<"win" | "loss">("win");
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const todayAudits = useMemo(
    () => decisionAudits.filter((a) => a.mode === mode && isRecordFromToday(a, today)),
    [decisionAudits, mode, today],
  );

  const counts = useMemo(() => {
    const c: Record<QuadrantKey, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    todayAudits.forEach((a) => {
      c[a.quadrant] += 1;
    });
    return c;
  }, [todayAudits]);

  const total = todayAudits.length;
  const good = counts.Q1 + counts.Q2;
  const adherence = total ? good / total : 0;
  const intToday = useMemo(
    () => interventionLogs.filter((l) => l.mode === mode && isRecordFromToday(l, today)).length,
    [interventionLogs, mode, today],
  );

  const suggestedLevel = suggestGameLevel(total, adherence, intToday, counts.Q3);
  const existingSummary = useMemo(
    () => sessionSummaries.find((s) => s.date === today && s.mode === mode) || null,
    [sessionSummaries, today, mode],
  );

  const [finalLevel, setFinalLevel] = useState<GameLevel>(existingSummary?.finalGameLevel ?? suggestedLevel);
  const [overrideReason, setOverrideReason] = useState(existingSummary?.overrideReason ?? "");
  const [ruleForTomorrow, setRuleForTomorrow] = useState(existingSummary?.ruleForTomorrow ?? "");
  const [closureFeedback, setClosureFeedback] = useState<string | null>(null);

  useEffect(() => {
    setFinalLevel(existingSummary?.finalGameLevel ?? suggestedLevel);
  }, [existingSummary?.finalGameLevel, suggestedLevel, mode]);

  useEffect(() => {
    setOverrideReason(existingSummary?.overrideReason ?? "");
    setRuleForTomorrow(existingSummary?.ruleForTomorrow ?? "");
  }, [existingSummary?.id, mode]);

  const { isGoodDecision, quadrant } = classifyDecision(isOmission, checks, outcome);
  const quadInfo = RULES_ENGINE.audit.quadrants[quadrant];

  const toggleTag = (tag: string) => {
    setTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= RULES_ENGINE.audit.maxTagsPerEntry) return prev;
      return [...prev, tag];
    });
  };

  const handleSaveAudit = () => {
    if (quadInfo.requireTag && tags.length === 0) {
      setFormError(
        "Para Ganancia Tóxica (Q3) o Fuga de Proceso (Q4) debes seleccionar al menos 1 etiqueta.",
      );
      return;
    }
    setFormError(null);
    onAddAudit({
      stateCheckId: todayCheck ? todayCheck.id : null,
      timestamp: new Date().toISOString(),
      mode,
      asset: asset.trim().toUpperCase() || "N/A",
      isOmission,
      checks: { ...checks },
      isGoodDecision,
      outcome: isOmission ? "loss" : outcome,
      quadrant,
      tags: [...tags],
      note: note.trim(),
    });
    setAsset("");
    setIsOmission(false);
    setChecks({ ...DEFAULT_CHECKS });
    setOutcome("win");
    setTags([]);
    setNote("");
  };

  const handleCloseDay = () => {
    if (total === 0) {
      setClosureFeedback("Registra al menos una decisión antes de cerrar el día.");
      return;
    }
    onSaveSessionSummary({
      mode,
      stateCheckId: todayCheck ? todayCheck.id : null,
      totalDecisions: total,
      goodDecisions: good,
      adherenceRate: adherence,
      toxicWinsCount: counts.Q3,
      interventionsCount: intToday,
      suggestedGameLevel: suggestedLevel,
      finalGameLevel: finalLevel,
      overrideReason: overrideReason.trim(),
      ruleForTomorrow: mode === "trader" ? ruleForTomorrow.trim() : "",
    });
    setClosureFeedback(
      `Sesión cerrada como ${finalLevel}-Game.${
        mode === "trader" && ruleForTomorrow.trim()
          ? " Tu regla para mañana quedó programada."
          : ""
      }`,
    );
    window.setTimeout(() => setClosureFeedback(null), 4000);
  };

  const quadBadgeClass = (q: QuadrantKey) => {
    const tone = RULES_ENGINE.audit.quadrants[q].tone;
    return tone === "green"
      ? "me-badge-green"
      : tone === "blue"
        ? "me-badge-blue"
        : tone === "amber"
          ? "me-badge-amber"
          : "me-badge-red";
  };

  const renderTagGroup = (title: string, arr: readonly string[], isPositive: boolean) => (
    <div className="mt-2.5">
      <div className="mb-1.5 text-[12px] text-[var(--muted)]">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {arr.map((t) => {
          const active = tags.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() => toggleTag(t)}
              className={`me-pill !px-2.5 !py-1 !text-[12px] ${
                active ? (isPositive ? "me-pill-pos" : "me-pill-neg") : ""
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section id="tab-audit" aria-label="Auditoría 2×2">
      <div className="mb-5 border-l-2 border-[var(--border-strong)] pl-3.5">
        <h2 className="font-serif text-[24px] leading-snug text-[var(--text)]">
          Auditoría de Procesos (Matriz 2×2)
        </h2>
        <p className="mt-0.5 text-[var(--muted)]">
          Separa la calidad de tu decisión del resultado financiero.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Left: Log decision */}
        <div className="me-card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="font-serif text-[17px] text-[var(--text)]">Registrar Decisión</span>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--text)]">
              <input
                type="checkbox"
                checked={isOmission}
                onChange={(e) => setIsOmission(e.target.checked)}
                className="h-4 w-4 accent-[var(--amber)]"
              />
              Señal Omitida
            </label>
          </div>

          <div className="mb-3">
            <label htmlFor="audit-asset" className="me-label">
              Activo / Ticker
            </label>
            <input
              id="audit-asset"
              type="text"
              placeholder="Ej. US500, XAUUSD, MSFT"
              value={asset}
              onChange={(e) => setAsset(e.target.value)}
            />
          </div>

          <div>
            {RULES_ENGINE.audit.processChecks.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-2.5"
              >
                <span className="text-[12px] text-[var(--text)]">{c.label}</span>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    disabled={isOmission}
                    onClick={() => setChecks((prev) => ({ ...prev, [c.id]: true }))}
                    className={`me-btn !px-3 !py-1 !text-[12px] ${
                      checks[c.id] === true
                        ? "!border-[var(--green)] !bg-[var(--green-bg)] !text-[var(--green)]"
                        : "!bg-[var(--bg)]"
                    }`}
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    disabled={isOmission}
                    onClick={() => setChecks((prev) => ({ ...prev, [c.id]: false }))}
                    className={`me-btn !px-3 !py-1 !text-[12px] ${
                      checks[c.id] === false
                        ? "!border-[var(--red)] !bg-[var(--red-bg)] !text-[var(--red)]"
                        : "!bg-[var(--bg)]"
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="my-4">
            <span className="me-label">Resultado Financiero</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isOmission}
                onClick={() => setOutcome("win")}
                className={`me-pill ${outcome === "win" ? "me-pill-active" : ""}`}
              >
                Ganancia
              </button>
              <button
                type="button"
                disabled={isOmission}
                onClick={() => setOutcome("loss")}
                className={`me-pill ${outcome === "loss" ? "me-pill-active" : ""}`}
              >
                Pérdida
              </button>
            </div>
          </div>

          <div className="mb-4">
            <span className="text-[12px] text-[var(--muted)]">Clasificación: </span>
            <span className={`me-badge ${quadBadgeClass(quadrant)}`}>
              {quadrant} · {quadInfo.label}
            </span>
            {quadrant === "Q2" && (
              <div className="mt-1.5 text-[12px] text-[var(--muted)]">
                «Pagaste el boleto para seguir jugando tu ventaja.»
              </div>
            )}
            {quadrant === "Q3" && (
              <div className="mt-1.5 text-[12px] text-[var(--amber)]">
                Alerta: el mercado premió un mal hábito. Etiqueta obligatoria.
              </div>
            )}
          </div>

          <span className="me-label mt-4">Etiquetas (máx. {RULES_ENGINE.audit.maxTagsPerEntry})</span>
          {renderTagGroup("Rigidez Cognitiva", RULES_ENGINE.audit.tags.cognitive_rigidity, false)}
          {renderTagGroup("Impulsividad y Emoción", RULES_ENGINE.audit.tags.impulsivity, false)}
          {renderTagGroup("Fortalezas", RULES_ENGINE.audit.tags.strengths, true)}

          <div className="mt-4">
            <label htmlFor="audit-note" className="me-label">
              Nota breve (opcional)
            </label>
            <input
              id="audit-note"
              type="text"
              placeholder="1 línea de aprendizaje..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-3 rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] px-3 py-2 text-[12px] text-[var(--red)]"
            >
              {formError}
            </div>
          )}

          <button
            id="btn-save-audit"
            type="button"
            className="me-btn me-btn-primary mt-4 w-full"
            onClick={handleSaveAudit}
          >
            Guardar en Matriz
          </button>
        </div>

        {/* Right: Today's Matrix, Session Closure, Recent Logs */}
        <div className="space-y-4">
          <div className="me-card">
            <span className="font-serif text-[17px] text-[var(--text)]">Hoy en la Matriz</span>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[6px] border border-[rgba(52,211,153,0.35)] bg-[var(--bg)] p-4 text-center text-[var(--green)]">
                <div className="font-mono text-[26px] font-bold">{counts.Q1}</div>
                <div className="mt-0.5 text-[12px] font-semibold">Ejecución Óptima</div>
                <div className="text-[11px] text-[var(--muted)]">Buena + Ganancia</div>
              </div>
              <div className="rounded-[6px] border border-[rgba(96,165,250,0.35)] bg-[var(--bg)] p-4 text-center text-[var(--blue)]">
                <div className="font-mono text-[26px] font-bold">{counts.Q2}</div>
                <div className="mt-0.5 text-[12px] font-semibold">Costo del Negocio</div>
                <div className="text-[11px] text-[var(--muted)]">Buena + Pérdida</div>
              </div>
              <div className="rounded-[6px] border border-[rgba(251,191,36,0.35)] bg-[var(--bg)] p-4 text-center text-[var(--amber)]">
                <div className="font-mono text-[26px] font-bold">{counts.Q3}</div>
                <div className="mt-0.5 text-[12px] font-semibold">Ganancia Tóxica</div>
                <div className="text-[11px] text-[var(--muted)]">Mala + Ganancia</div>
              </div>
              <div className="rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--bg)] p-4 text-center text-[var(--red)]">
                <div className="font-mono text-[26px] font-bold">{counts.Q4}</div>
                <div className="mt-0.5 text-[12px] font-semibold">Fuga de Proceso</div>
                <div className="text-[11px] text-[var(--muted)]">Mala + Pérdida</div>
              </div>
            </div>
          </div>

          <div className="me-card">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-serif text-[17px] text-[var(--text)]">
                Cierre de Sesión (A/B/C-Game)
              </span>
              <span className="me-badge me-badge-muted">
                Sugerido: {total ? `${suggestedLevel}-Game` : "—"}
              </span>
            </div>
            <p className="mb-3 text-[12px] text-[var(--muted)]">
              Adherencia hoy: <strong className="font-mono text-[var(--text)]">{Math.round(adherence * 100)}%</strong> ·
              Intervenciones: <strong className="font-mono text-[var(--text)]">{intToday}</strong>
            </p>

            <div className="mb-3 flex flex-wrap gap-2">
              <select
                id="sel-game-level"
                value={finalLevel}
                onChange={(e) => setFinalLevel(e.target.value as GameLevel)}
                className="!w-auto"
              >
                <option value="A">A-Game</option>
                <option value="B">B-Game</option>
                <option value="C">C-Game</option>
              </select>
              <input
                id="inp-override-reason"
                type="text"
                placeholder="Motivo (si ajustas el nivel)..."
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                className="!flex-1"
              />
            </div>

            {mode === "trader" && (
              <div className="mb-3">
                <label htmlFor="inp-rule-tomorrow" className="me-label">
                  Una sola regla para mañana
                </label>
                <input
                  id="inp-rule-tomorrow"
                  type="text"
                  placeholder="Ej. No anticipar giros si el precio sigue sobre la SMA 40."
                  value={ruleForTomorrow}
                  onChange={(e) => setRuleForTomorrow(e.target.value)}
                />
                <div className="mt-1.5 text-[12px] text-[var(--muted)]">
                  Aparecerá fijada arriba del Radar al iniciar tu próxima sesión.
                </div>
              </div>
            )}

            {closureFeedback && (
              <div
                role="status"
                className="mb-3 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-[12px] text-[var(--text)]"
              >
                {closureFeedback}
              </div>
            )}

            <button
              id="btn-close-day"
              type="button"
              className="me-btn me-btn-primary me-btn-sm w-full"
              onClick={handleCloseDay}
            >
              Cerrar Día
            </button>
          </div>

          <div className="me-card">
            <span className="font-serif text-[17px] text-[var(--text)]">Últimos registros</span>
            <div className="mt-3 space-y-2">
              {todayAudits.length > 0 ? (
                todayAudits.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="font-mono text-[var(--text)]">{a.asset || "Sin ticker"}</strong>
                        {a.isOmission && <span className="me-badge me-badge-muted">Omisión</span>}
                      </div>
                      <div className="mt-0.5 text-[12px] text-[var(--muted)]">
                        {a.tags.join(" ")}
                        {a.note ? ` · ${a.note}` : ""}
                      </div>
                    </div>
                    <span className={`me-badge ${quadBadgeClass(a.quadrant)}`}>{a.quadrant}</span>
                  </div>
                ))
              ) : (
                <p className="text-[12px] text-[var(--muted)]">Sin decisiones registradas hoy.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
