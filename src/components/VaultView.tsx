import { useEffect, useState } from "react";
import { RULES_ENGINE } from "../domain/rulesEngine";
import type { InvestmentThesis, ReviewFrequency, StateCheck } from "../types/mindedge";

interface VaultViewProps {
  theses: InvestmentThesis[];
  latestInvestorCheck: StateCheck | null;
  onAddThesis: (
    thesis: Omit<InvestmentThesis, "id" | "createdAt" | "status" | "quarantineUntil" | "impulseHistory">,
  ) => void;
  onActivateQuarantine: (thesisId: string, hours: number) => void;
  onMarkForReview: (thesisId: string, brokenRuleId: string, evidence: string) => void;
}

export function VaultView({
  theses,
  latestInvestorCheck,
  onAddThesis,
  onActivateQuarantine,
  onMarkForReview,
}: VaultViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // New thesis form state
  const [asset, setAsset] = useState("");
  const [weight, setWeight] = useState("5");
  const [horizon, setHorizon] = useState("36");
  const [coreText, setCoreText] = useState("");
  const [preMortem, setPreMortem] = useState("");
  const [invText, setInvText] = useState("");
  const [maxDd, setMaxDd] = useState("25");
  const [freq, setFreq] = useState<ReviewFrequency>("quarterly");
  const [formError, setFormError] = useState<string | null>(null);

  // Contrast modal state
  const [contrastThesisId, setContrastThesisId] = useState<string | null>(null);
  const [brokenRuleId, setBrokenRuleId] = useState("");
  const [evidence, setEvidence] = useState("");
  const [contrastError, setContrastError] = useState<string | null>(null);

  const hasActiveQuarantine = theses.some(
    (t) => t.quarantineUntil && new Date(t.quarantineUntil).getTime() > now,
  );

  useEffect(() => {
    if (!hasActiveQuarantine) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasActiveQuarantine]);

  const contrastThesis = theses.find((t) => t.id === contrastThesisId) || null;
  const qHours = latestInvestorCheck
    ? Math.max(24, RULES_ENGINE.vault.quarantineHoursByRadar[latestInvestorCheck.trafficLight])
    : 24;

  const openContrast = (t: InvestmentThesis) => {
    setContrastThesisId(t.id);
    setBrokenRuleId(t.invalidationRules[0]?.id ?? "");
    setEvidence("");
    setContrastError(null);
  };

  const handleCreateThesis = () => {
    const cleanAsset = asset.trim().toUpperCase();
    const core = coreText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
    const inv = invText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!cleanAsset || !core.length || !inv.length) {
      setFormError("Completa activo, tesis central y al menos 1 regla de invalidación.");
      return;
    }

    setFormError(null);
    onAddThesis({
      asset: cleanAsset,
      targetWeightPct: Number(weight) || 5,
      horizonMonths: Number(horizon) || 24,
      coreThesis: core,
      preMortem: preMortem.trim(),
      invalidationRules: inv.map((text, i) => ({
        id: `inv_${i + 1}`,
        text,
        broken: false,
        evidence: null,
      })),
      maxDrawdownTolerancePct: Number(maxDd) || 20,
      reviewFrequency: freq,
    });

    setAsset("");
    setWeight("5");
    setHorizon("36");
    setCoreText("");
    setPreMortem("");
    setInvText("");
    setMaxDd("25");
    setFreq("quarterly");
    setShowForm(false);
  };

  const handleMarkReview = () => {
    if (!contrastThesis) return;
    const cleanEv = evidence.trim();
    if (!cleanEv) {
      setContrastError("Escribe una línea de evidencia objetiva.");
      return;
    }
    onMarkForReview(contrastThesis.id, brokenRuleId, cleanEv);
    setContrastThesisId(null);
  };

  const formatCountdown = (iso: string) => {
    const diff = Math.max(0, new Date(iso).getTime() - now);
    const hrs = Math.floor(diff / 3600000);
    const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
    const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
    return `Cuarentena activa: ${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <section id="tab-vault" aria-label="Bóveda de Tesis">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="border-l-2 border-[var(--border-strong)] pl-3.5">
          <h2 className="font-serif text-[24px] leading-snug text-[var(--text)]">Bóveda de Tesis</h2>
          <p className="mt-0.5 text-[var(--muted)]">
            Contratos firmados en calma para filtrar decisiones en pánico.
          </p>
        </div>
        {!showForm && (
          <button
            id="btn-new-thesis"
            type="button"
            className="me-btn me-btn-primary"
            onClick={() => setShowForm(true)}
          >
            + Nueva Tesis
          </button>
        )}
      </div>

      {showForm && (
        <div className="me-card mb-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="font-serif text-[17px] text-[var(--text)]">Nueva Ficha de Tesis</span>
            <button
              type="button"
              className="me-btn me-btn-ghost me-btn-sm"
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </button>
          </div>

          <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="th-asset" className="me-label">
                Activo / Ticker
              </label>
              <input
                id="th-asset"
                type="text"
                placeholder="MSFT"
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="th-weight" className="me-label">
                Peso objetivo (%)
              </label>
              <input
                id="th-weight"
                type="number"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="th-horizon" className="me-label">
                Horizonte (meses)
              </label>
              <input
                id="th-horizon"
                type="number"
                value={horizon}
                onChange={(e) => setHorizon(e.target.value)}
              />
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor="th-core" className="me-label">
              Tesis Central (1 punto por línea, máx. 3)
            </label>
            <textarea
              id="th-core"
              placeholder={"Ventaja competitiva...\nFlujo de caja..."}
              value={coreText}
              onChange={(e) => setCoreText(e.target.value)}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="th-premortem" className="me-label">
              Pre-Mortem (¿Qué haría que fracase?)
            </label>
            <textarea
              id="th-premortem"
              placeholder="Falla si..."
              value={preMortem}
              onChange={(e) => setPreMortem(e.target.value)}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="th-inv" className="me-label">
              Reglas de Invalidación (1 por línea)
            </label>
            <textarea
              id="th-inv"
              placeholder="Pérdida de margen por 2 trimestres..."
              value={invText}
              onChange={(e) => setInvText(e.target.value)}
            />
          </div>

          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="th-dd" className="me-label">
                Drawdown máx. tolerado (%)
              </label>
              <input
                id="th-dd"
                type="number"
                value={maxDd}
                onChange={(e) => setMaxDd(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="th-freq" className="me-label">
                Frecuencia de revisión
              </label>
              <select
                id="th-freq"
                value={freq}
                onChange={(e) => setFreq(e.target.value as ReviewFrequency)}
              >
                <option value="monthly">Mensual</option>
                <option value="quarterly">Trimestral</option>
                <option value="semiannual">Semestral</option>
                <option value="annual">Anual</option>
              </select>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-3 rounded-[6px] border border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] px-3 py-2 text-[12px] text-[var(--red)]"
            >
              {formError}
            </div>
          )}

          <button type="button" className="me-btn me-btn-primary" onClick={handleCreateThesis}>
            Guardar en Bóveda
          </button>
        </div>
      )}

      {theses.length > 0 ? (
        <div className="space-y-4">
          {theses.map((t) => {
            const inQ = Boolean(t.quarantineUntil && new Date(t.quarantineUntil).getTime() > now);
            const statusLabel = inQ
              ? "En Cuarentena"
              : t.status === "active"
                ? "Activa"
                : t.status === "review"
                  ? "En Revisión"
                  : "Cerrada";
            const statusClass = inQ
              ? "me-badge-amber"
              : t.status === "active"
                ? "me-badge-green"
                : t.status === "review"
                  ? "me-badge-blue"
                  : "me-badge-muted";
            const savedCount = t.impulseHistory.filter((i) => i.savedFromImpulse).length;

            return (
              <div key={t.id} className="me-card">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="font-mono text-[18px] text-[var(--text)]">{t.asset}</strong>
                    <span className="text-[12px] text-[var(--muted)]">
                      {" "}
                      · {t.targetWeightPct}% cartera · {t.horizonMonths} meses · DD máx -
                      {t.maxDrawdownTolerancePct}%
                    </span>
                  </div>
                  <span className={`me-badge ${statusClass}`}>{statusLabel}</span>
                </div>

                {inQ && t.quarantineUntil && (
                  <div className="mb-2">
                    <span className="me-badge me-badge-amber font-mono">
                      {formatCountdown(t.quarantineUntil)}
                    </span>
                  </div>
                )}

                <ul className="my-2 list-disc space-y-1 pl-5 text-[12px] text-[var(--text)]">
                  {t.coreThesis.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>

                {t.preMortem && (
                  <div className="mb-3 text-[12px] text-[var(--muted)]">
                    <strong className="text-[var(--text)]">Pre-mortem:</strong> {t.preMortem}
                  </div>
                )}

                {t.status === "review" && (
                  <div className="mb-3 space-y-1 rounded-[6px] border border-[rgba(96,165,250,0.3)] bg-[var(--blue-bg)] p-2.5 text-[12px]">
                    {t.invalidationRules
                      .filter((r) => r.broken)
                      .map((r) => (
                        <div key={r.id} className="text-[var(--text)]">
                          <span className="text-[var(--blue)]">Regla rota:</span> {r.text} —{" "}
                          <em>{r.evidence}</em>
                        </div>
                      ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-[var(--muted)]">
                    Impulsos frenados: <strong className="font-mono">{savedCount}</strong>
                  </span>
                  {!inQ && t.status === "active" && (
                    <button
                      type="button"
                      className="me-btn me-btn-danger me-btn-sm"
                      onClick={() => openContrast(t)}
                    >
                      Quiero modificar / vender
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="me-card">
          <p className="text-[12px] text-[var(--muted)]">
            Tu Bóveda está vacía. Registra tu primera tesis para protegerte de tu «yo» futuro.
          </p>
        </div>
      )}

      {/* Contrast Modal */}
      {contrastThesis && (
        <div
          id="modal-vault"
          role="dialog"
          aria-modal="true"
          aria-label="Pantalla de Contraste"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#060709f0] p-5 backdrop-blur-md"
        >
          <div className="max-h-[92vh] w-full max-w-[660px] overflow-y-auto rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] p-7">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-serif text-[20px] text-[var(--text)]">
                Pantalla de Contraste — {contrastThesis.asset}
              </h2>
              <button
                type="button"
                className="me-btn me-btn-ghost me-btn-sm"
                onClick={() => setContrastThesisId(null)}
              >
                Cerrar ✕
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <span className="me-label">Tu Tesis Original</span>
                <ul className="mb-3 list-disc space-y-1 pl-4 text-[12px] text-[var(--text)]">
                  {contrastThesis.coreThesis.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>
                <span className="me-label">Reglas de Invalidación</span>
                <ul className="list-disc space-y-1 pl-4 text-[12px] text-[var(--text)]">
                  {contrastThesis.invalidationRules.map((r) => (
                    <li key={r.id}>{r.text}</li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-3 text-[15px] font-medium text-[var(--text)]">
                  ¿Se rompió objetivamente alguna de tus reglas de invalidación?
                </p>

                <button
                  type="button"
                  className="me-btn me-btn-danger mb-3 w-full flex-col !py-2.5"
                  onClick={() => {
                    onActivateQuarantine(contrastThesis.id, qHours);
                    setContrastThesisId(null);
                  }}
                >
                  <span>No, solo el precio/ruido me incomoda</span>
                  <span className="text-[11px] font-normal">(Activar cuarentena de {qHours}h)</span>
                </button>

                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
                  <label htmlFor="broken-rule-sel" className="me-label">
                    Sí, se rompió esta regla:
                  </label>
                  <select
                    id="broken-rule-sel"
                    className="mb-2"
                    value={brokenRuleId}
                    onChange={(e) => setBrokenRuleId(e.target.value)}
                  >
                    {contrastThesis.invalidationRules.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.text}
                      </option>
                    ))}
                  </select>
                  <input
                    id="broken-rule-ev"
                    type="text"
                    placeholder="1 línea de evidencia objetiva..."
                    className="mb-2"
                    value={evidence}
                    onChange={(e) => setEvidence(e.target.value)}
                  />
                  {contrastError && (
                    <div className="mb-2 text-[12px] text-[var(--red)]">{contrastError}</div>
                  )}
                  <button
                    type="button"
                    className="me-btn me-btn-sm w-full"
                    onClick={handleMarkReview}
                  >
                    Pasar a «En Revisión»
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
