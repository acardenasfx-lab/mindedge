import {
  Chart,
  Filler,
  LineElement,
  PointElement,
  RadarController,
  RadialLinearScale,
  Tooltip,
} from "chart.js";
import { FileDown } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { formatShortTime, recordLocalDate } from "../domain/dates";
import { RULES_ENGINE } from "../domain/rulesEngine";
import { generateWeeklyMirrorPdf } from "../services/pdfReport";
import type { MindEdgeState, OperatingMode } from "../types/mindedge";

Chart.register(RadarController, RadialLinearScale, PointElement, LineElement, Filler, Tooltip);

interface MirrorViewProps {
  state: MindEdgeState;
  mode: OperatingMode;
}

export function MirrorView({ state, mode }: MirrorViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const audits = useMemo(
    () => state.decisionAudits.filter((a) => a.mode === mode),
    [state.decisionAudits, mode],
  );
  const interventions = useMemo(
    () => state.interventionLogs.filter((l) => l.mode === mode),
    [state.interventionLogs, mode],
  );

  const total = audits.length;
  const good = audits.filter((a) => a.isGoodDecision).length;
  const toxic = audits.filter((a) => a.quadrant === "Q3").length;
  const adherencePct = total ? Math.round((good / total) * 100) : 0;
  const toxicPct = total ? Math.round((toxic / total) * 100) : 0;

  const { leaks, strengths } = useMemo(() => {
    const counts: Record<string, number> = {};
    audits.forEach((a) => {
      a.tags.forEach((t) => {
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    const strengthsSet = new Set<string>(RULES_ENGINE.audit.tags.strengths);
    const l = Object.entries(counts)
      .filter(([t]) => !strengthsSet.has(t))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    const s = Object.entries(counts)
      .filter(([t]) => strengthsSet.has(t))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    return { leaks: l, strengths: s };
  }, [audits]);

  // C-Game correlation scoped cleanly to active mode
  const correlation = useMemo(() => {
    const cDays = state.sessionSummaries.filter(
      (s) => s.mode === mode && s.finalGameLevel === "C" && s.stateCheckId,
    );
    let lowCount = 0;
    cDays.forEach((s) => {
      const sc = state.stateChecks.find((c) => c.id === s.stateCheckId);
      if (!sc?.scores) return;
      if (mode === "trader") {
        if ((sc.scores.neutrality ?? 5) <= 2 || (sc.scores.emotional_stability ?? 5) <= 2) {
          lowCount += 1;
        }
      } else {
        if ((sc.scores.impulse_origin ?? 5) <= 2 || (sc.scores.base_emotion ?? 5) <= 2) {
          lowCount += 1;
        }
      }
    });
    return { totalC: cDays.length, lowCount };
  }, [state.sessionSummaries, state.stateChecks, mode]);

  // Average radar scores for active mode (last 7 checks)
  const { checks, avgs, weakest } = useMemo(() => {
    const ch = state.stateChecks.filter((c) => c.mode === mode && c.scores).slice(0, 7);
    const vars = RULES_ENGINE.radar[mode].variables;
    if (!ch.length) return { checks: ch, avgs: [], weakest: null };

    const computed = vars.map((v) => {
      const sum = ch.reduce((acc, c) => acc + Number(c.scores[v.id] || 0), 0);
      return {
        label: v.short || v.label,
        full: v.label,
        avg: Math.round((sum / ch.length) * 10) / 10,
      };
    });
    const weak = [...computed].sort((a, b) => a.avg - b.avg)[0] || null;
    return { checks: ch, avgs: computed, weakest: weak };
  }, [state.stateChecks, mode]);

  // Voice history timeline (StateChecks + InterventionLogs with voiceNote)
  const voiceTimeline = useMemo(() => {
    const fromChecks = state.stateChecks
      .filter((c) => c.mode === mode && c.voiceNote?.transcript)
      .map((c) => ({
        id: c.id,
        source: "Radar",
        date: recordLocalDate(c),
        time: formatShortTime(c.voiceNote!.recordedAt || c.timestamp),
        tone: c.voiceNote!.vocalTone,
        transcript: c.voiceNote!.transcript,
        insight: c.voiceNote!.shortInsight,
        timestamp: c.timestamp,
      }));
    const fromInts = state.interventionLogs
      .filter((l) => l.mode === mode && l.voiceNote?.transcript)
      .map((l) => {
        const trg = RULES_ENGINE.circuitBreaker.triggers[mode].find((t) => t.id === l.triggerId);
        return {
          id: l.id,
          source: `Cortacircuitos · ${trg ? trg.label : l.triggerId}`,
          date: recordLocalDate(l),
          time: formatShortTime(l.voiceNote!.recordedAt || l.timestamp),
          tone: l.voiceNote!.vocalTone,
          transcript: l.voiceNote!.transcript,
          insight: l.voiceNote!.shortInsight,
          timestamp: l.timestamp,
        };
      });
    return [...fromChecks, ...fromInts]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 6);
  }, [state.stateChecks, state.interventionLogs, mode]);

  useEffect(() => {
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    if (!checks.length || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    chartInstanceRef.current = new Chart(ctx, {
      type: "radar",
      data: {
        labels: avgs.map((a) => a.label),
        datasets: [
          {
            label: "Promedio (1-5)",
            data: avgs.map((a) => a.avg),
            backgroundColor: "rgba(96, 165, 250, 0.16)",
            borderColor: "#60a5fa",
            borderWidth: 2,
            pointBackgroundColor: avgs.map((a) =>
              weakest && a.label === weakest.label ? "#f87171" : "#e8eaed",
            ),
            pointRadius: avgs.map((a) => (weakest && a.label === weakest.label ? 5 : 3)),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          r: {
            min: 0,
            max: 5,
            ticks: {
              stepSize: 1,
              color: "#8b92a5",
              backdropColor: "transparent",
              font: { size: 10 },
            },
            grid: { color: "#252932" },
            angleLines: { color: "#252932" },
            pointLabels: { color: "#e8eaed", font: { size: 11 } },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [checks.length, avgs, weakest]);

  const renderBars = (arr: Array<[string, number]>, color: string) => {
    if (!arr.length) {
      return <p className="text-[12px] text-[var(--muted)]">Aún sin datos suficientes.</p>;
    }
    const max = arr[0][1];
    return (
      <div className="space-y-2.5">
        {arr.map(([tag, count]) => (
          <div key={tag}>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[var(--text)]">{tag}</span>
              <span className="font-mono text-[var(--muted)]">{count}</span>
            </div>
            <div className="mt-1 h-[6px] overflow-hidden rounded-[3px] bg-[var(--surface-2)]">
              <div
                className="h-full rounded-[3px]"
                style={{ width: `${(count / max) * 100}%`, backgroundColor: color }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section id="tab-mirror" aria-label="El Espejo">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="border-l-2 border-[var(--border-strong)] pl-3.5">
          <h2 className="font-serif text-[24px] leading-snug text-[var(--text)]">El Espejo</h2>
          <p className="mt-0.5 text-[var(--muted)]">
            Métricas de adherencia y patrones ocultos en{" "}
            {mode === "trader" ? "Modo Trader" : "Modo Inversor"} (sin ruido de P&amp;L).
          </p>
        </div>
        <button
          id="btn-export-pdf"
          type="button"
          className="me-btn me-btn-sm"
          onClick={() => {
            void generateWeeklyMirrorPdf(state, mode);
          }}
        >
          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
          Reporte semanal (PDF)
        </button>
      </div>

      {/* 4 Process KPIs */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="me-card">
          <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Índice de Adherencia
          </div>
          <div className="my-1.5 font-mono text-[28px] font-bold text-[var(--green)]">
            {adherencePct}%
          </div>
          <div className="text-[12px] text-[var(--muted)]">Q1 + Q2 sobre total</div>
        </div>

        <div className="me-card">
          <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Ganancias Tóxicas
          </div>
          <div className="my-1.5 font-mono text-[28px] font-bold text-[var(--amber)]">
            {toxicPct}%
          </div>
          <div className="text-[12px] text-[var(--muted)]">{toxic} registros en Q3</div>
        </div>

        <div className="me-card">
          <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Decisiones Auditadas
          </div>
          <div className="my-1.5 font-mono text-[28px] font-bold text-[var(--text)]">{total}</div>
          <div className="text-[12px] text-[var(--muted)]">Histórico del modo activo</div>
        </div>

        <div className="me-card">
          <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Cortacircuitos
          </div>
          <div className="my-1.5 font-mono text-[28px] font-bold text-[var(--text)]">
            {interventions.length}
          </div>
          <div className="text-[12px] text-[var(--muted)]">Intervenciones registradas</div>
        </div>
      </div>

      {/* Radar Chart + Correlation + Weekly Focus */}
      <div className="mb-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="me-card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-serif text-[17px] text-[var(--text)]">
              Perfil de Estado (últimos {checks.length})
            </span>
            {weakest && (
              <span className="me-badge me-badge-red">
                Eslabón débil: {weakest.label} ({weakest.avg})
              </span>
            )}
          </div>
          <div className="relative flex h-[270px] w-full items-center justify-center">
            {checks.length > 0 ? (
              <canvas ref={canvasRef} id="mirror-radar-chart" />
            ) : (
              <p className="text-[12px] text-[var(--muted)]">
                Registra calibraciones en el Radar para ver tu perfil.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="me-card flex-1">
            <span className="font-serif text-[17px] text-[var(--text)]">
              Correlación Radar vs. Nivel de Juego
            </span>
            <p className="mt-2 text-[13px] text-[var(--muted)]">
              {correlation.totalC > 0 ? (
                <>
                  El{" "}
                  <strong className="font-mono text-[var(--text)]">
                    {Math.round((correlation.lowCount / correlation.totalC) * 100)}%
                  </strong>{" "}
                  de tus días C-Game ({correlation.lowCount} de {correlation.totalC}) iniciaron con{" "}
                  {mode === "trader"
                    ? "Neutralidad o Estabilidad emocional"
                    : "Origen del impulso o Estado emocional base"}{" "}
                  en 2 o menos.
                </>
              ) : (
                "Cierra algunas sesiones en Auditoría 2×2 para detectar correlaciones entre tu Radar inicial y tu nivel de juego."
              )}
            </p>
          </div>

          <div className="me-card flex-1">
            <span className="font-serif text-[17px] text-[var(--text)]">Resumen de Foco</span>
            <p className="mt-2 text-[13px] text-[var(--muted)]">
              {weakest ? (
                <>
                  Tu promedio más bajo en modo {mode === "trader" ? "Trader" : "Inversor"} es{" "}
                  <strong className="text-[var(--text)]">
                    {weakest.full} ({weakest.avg}/5)
                  </strong>
                  . Reforzar esa única variable antes de operar suele tener el mayor impacto en tu
                  adherencia.
                </>
              ) : (
                "Sin datos suficientes para sugerir un foco semanal."
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Top 3 Leaks vs Strengths */}
      <div className="mb-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="me-card">
          <span className="font-serif text-[17px] text-[var(--text)]">Top 3 Fugas</span>
          <div className="mt-3.5">{renderBars(leaks, "var(--red)")}</div>
        </div>
        <div className="me-card">
          <span className="font-serif text-[17px] text-[var(--text)]">Top 3 Fortalezas</span>
          <div className="mt-3.5">{renderBars(strengths, "var(--green)")}</div>
        </div>
      </div>

      {/* Voice History (Roadmap #3) */}
      <div className="me-card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-serif text-[17px] text-[var(--text)]">Historial de Voz Multimodal</span>
          <span className="me-badge me-badge-muted">{voiceTimeline.length} registros</span>
        </div>
        {voiceTimeline.length > 0 ? (
          <div className="space-y-2.5">
            {voiceTimeline.map((item) => (
              <div
                key={item.id}
                className="rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    {item.date} · {item.time} · {item.source}
                  </span>
                  <span className="me-badge me-badge-blue">Tono: {item.tone}</span>
                </div>
                <p className="mt-1.5 text-[12px] italic text-[var(--text)]">«{item.transcript}»</p>
                {item.insight && (
                  <p className="mt-1 text-[12px] text-[var(--muted)]">{item.insight}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[var(--muted)]">
            Al usar el micrófono en el Radar o en el Cortacircuitos, tu transcripción y tono vocal se
            guardarán aquí junto a cada registro.
          </p>
        )}
      </div>
    </section>
  );
}
