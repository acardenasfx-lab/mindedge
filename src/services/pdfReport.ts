import { isWithinLastDays, recordLocalDate, todayStr } from "../domain/dates";
import { RULES_ENGINE } from "../domain/rulesEngine";
import type { MindEdgeState, OperatingMode } from "../types/mindedge";

/**
 * Generates an editorial minimalist Weekly Process Report PDF (last 7 days)
 * strictly focused on cognitive calibration and adherence — zero P&L metrics.
 */
export async function generateWeeklyMirrorPdf(state: MindEdgeState, mode: OperatingMode): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const today = todayStr();
  const modeLabel = mode === "trader" ? "Modo Trader" : "Modo Inversor";

  const weeklyAudits = state.decisionAudits.filter((a) => a.mode === mode && isWithinLastDays(a, 7));
  const weeklyChecks = state.stateChecks.filter((c) => c.mode === mode && isWithinLastDays(c, 7));
  const weeklyInts = state.interventionLogs.filter((l) => l.mode === mode && isWithinLastDays(l, 7));
  const weeklySummaries = state.sessionSummaries.filter((s) => s.mode === mode && isWithinLastDays(s, 7));

  const totalAudits = weeklyAudits.length;
  const goodAudits = weeklyAudits.filter((a) => a.isGoodDecision).length;
  const toxicWins = weeklyAudits.filter((a) => a.quadrant === "Q3").length;
  const adherencePct = totalAudits ? Math.round((goodAudits / totalAudits) * 100) : 0;
  const toxicPct = totalAudits ? Math.round((toxicWins / totalAudits) * 100) : 0;

  // Editorial Header
  doc.setFont("times", "normal");
  doc.setFontSize(22);
  doc.setTextColor(18, 20, 24);
  doc.text("MindEdge — Reporte Semanal de Proceso", margin, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 108, 122);
  doc.text(
    `CALIBRACIÓN COGNITIVA (ÚLTIMOS 7 DÍAS)  ·  ${modeLabel.toUpperCase()}  ·  GENERADO ${today}`,
    margin,
    y,
  );
  y += 12;

  doc.setDrawColor(210, 214, 222);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Section 1: 4 Process KPIs (No P&L)
  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(18, 20, 24);
  doc.text("1. Indicadores de Adherencia (Sin ruido de P&L)", margin, y);
  y += 14;

  const boxW = (contentWidth - 24) / 4;
  const kpis = [
    { label: "ADHERENCIA", value: `${adherencePct}%`, sub: "Q1 + Q2 / Total" },
    { label: "GANANCIAS TÓXICAS", value: `${toxicPct}%`, sub: `${toxicWins} en Q3` },
    { label: "DECISIONES", value: `${totalAudits}`, sub: "Auditadas (7d)" },
    { label: "CORTACIRCUITOS", value: `${weeklyInts.length}`, sub: "Intervenciones (7d)" },
  ];

  kpis.forEach((kpi, i) => {
    const x = margin + i * (boxW + 8);
    doc.setFillColor(247, 248, 250);
    doc.setDrawColor(220, 224, 230);
    doc.roundedRect(x, y, boxW, 56, 4, 4, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 108, 122);
    doc.text(kpi.label, x + 10, y + 15);

    doc.setFont("courier", "bold");
    doc.setFontSize(17);
    doc.setTextColor(18, 20, 24);
    doc.text(kpi.value, x + 10, y + 36);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(115, 122, 136);
    doc.text(kpi.sub, x + 10, y + 48);
  });
  y += 78;

  // Section 2: Radar Profile (Last 7 checks)
  const checksForRadar = state.stateChecks.filter((c) => c.mode === mode && c.scores).slice(0, 7);
  const vars = RULES_ENGINE.radar[mode].variables;
  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(18, 20, 24);
  doc.text(`2. Perfil de Radar (últimos ${checksForRadar.length} registros · ${modeLabel})`, margin, y);
  y += 16;

  if (checksForRadar.length) {
    const avgs = vars.map((v) => {
      const sum = checksForRadar.reduce((acc, c) => acc + Number(c.scores[v.id] || 0), 0);
      return {
        label: v.label,
        avg: Math.round((sum / checksForRadar.length) * 10) / 10,
      };
    });
    const weakest = [...avgs].sort((a, b) => a.avg - b.avg)[0];

    avgs.forEach((item) => {
      ensureSpace(22);
      const isWeakest = weakest && item.label === weakest.label;
      doc.setFont("helvetica", isWeakest ? "bold" : "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(isWeakest ? 185 : 30, isWeakest ? 45 : 34, isWeakest ? 45 : 42);
      doc.text(`${item.label}${isWeakest ? "  [ESLABÓN MÁS DÉBIL]" : ""}`, margin, y);

      doc.setFont("courier", "bold");
      doc.text(`${item.avg.toFixed(1)} / 5`, pageWidth - margin, y, { align: "right" });

      y += 6;
      doc.setFillColor(232, 235, 240);
      doc.rect(margin, y, contentWidth, 5, "F");
      doc.setFillColor(isWeakest ? 220 : 55, isWeakest ? 65 : 95, isWeakest ? 65 : 155);
      doc.rect(margin, y, (item.avg / 5) * contentWidth, 5, "F");
      y += 16;
    });
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(110, 118, 130);
    doc.text("Sin calibraciones registradas para este modo.", margin, y);
    y += 18;
  }

  y += 8;

  // Section 3: Top 3 Leaks vs Strengths (Weekly, fallback to all mode audits)
  const tagSource = weeklyAudits.length ? weeklyAudits : state.decisionAudits.filter((a) => a.mode === mode);
  const tagCounts: Record<string, number> = {};
  tagSource.forEach((a) => a.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
  const strengthsSet = new Set<string>(RULES_ENGINE.audit.tags.strengths);
  const leaks = Object.entries(tagCounts).filter(([t]) => !strengthsSet.has(t)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const strengths = Object.entries(tagCounts).filter(([t]) => strengthsSet.has(t)).sort((a, b) => b[1] - a[1]).slice(0, 3);

  ensureSpace(95);
  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(18, 20, 24);
  doc.text("3. Top Fugas vs. Top Fortalezas", margin, y);
  y += 16;

  const colW = (contentWidth - 20) / 2;
  const colStartY = y;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(180, 50, 50);
  doc.text("TOP 3 FUGAS DE PROCESO", margin, y);
  doc.setTextColor(25, 135, 95);
  doc.text("TOP 3 FORTALEZAS", margin + colW + 20, y);
  y += 14;

  const maxRows = Math.max(leaks.length, strengths.length, 1);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (let i = 0; i < maxRows; i++) {
    doc.setTextColor(35, 40, 50);
    if (leaks[i]) {
      doc.text(`${leaks[i][0]}  (${leaks[i][1]})`, margin, y);
    } else if (i === 0) {
      doc.setTextColor(120, 126, 138);
      doc.text("Sin fugas etiquetadas.", margin, y);
    }

    doc.setTextColor(35, 40, 50);
    if (strengths[i]) {
      doc.text(`${strengths[i][0]}  (${strengths[i][1]})`, margin + colW + 20, y);
    } else if (i === 0) {
      doc.setTextColor(120, 126, 138);
      doc.text("Sin fortalezas etiquetadas.", margin + colW + 20, y);
    }
    y += 14;
  }
  y = Math.max(y + 10, colStartY + 60);

  // Section 4: Weekly Session Summaries (A/B/C-Game + Rule for Tomorrow)
  ensureSpace(70);
  doc.setFont("times", "normal");
  doc.setFontSize(13);
  doc.setTextColor(18, 20, 24);
  doc.text("4. Cierres de Sesión y Reglas de Mañana (7 días)", margin, y);
  y += 16;

  if (weeklySummaries.length) {
    weeklySummaries.slice(0, 7).forEach((s) => {
      ensureSpace(34);
      doc.setFont("courier", "bold");
      doc.setFontSize(9);
      doc.setTextColor(18, 20, 24);
      doc.text(
        `${s.date}  ·  ${s.finalGameLevel}-Game  ·  Adherencia ${Math.round(s.adherenceRate * 100)}%  ·  Int: ${s.interventionsCount}`,
        margin,
        y,
      );
      y += 12;
      if (s.ruleForTomorrow) {
        doc.setFont("times", "italic");
        doc.setFontSize(9.5);
        doc.setTextColor(70, 76, 88);
        const lines = doc.splitTextToSize(`Regla: «${s.ruleForTomorrow}»`, contentWidth - 12);
        doc.text(lines, margin + 10, y);
        y += lines.length * 12 + 4;
      } else {
        y += 4;
      }
    });
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(110, 118, 130);
    doc.text("Sin cierres de sesión registrados en los últimos 7 días.", margin, y);
    y += 18;
  }

  y += 8;

  // Section 5: Voice History Notes (StateCheck + InterventionLog)
  const voiceEntries = [
    ...weeklyChecks
      .filter((c) => c.voiceNote?.transcript)
      .map((c) => ({
        date: recordLocalDate(c),
        source: "Radar",
        tone: c.voiceNote!.vocalTone,
        transcript: c.voiceNote!.transcript,
      })),
    ...weeklyInts
      .filter((l) => l.voiceNote?.transcript)
      .map((l) => ({
        date: recordLocalDate(l),
        source: `Cortacircuitos (${l.triggerId})`,
        tone: l.voiceNote!.vocalTone,
        transcript: l.voiceNote!.transcript,
      })),
  ].slice(0, 6);

  if (voiceEntries.length) {
    ensureSpace(64);
    doc.setFont("times", "normal");
    doc.setFontSize(13);
    doc.setTextColor(18, 20, 24);
    doc.text("5. Historial de Voz Multimodal (7 días)", margin, y);
    y += 16;

    voiceEntries.forEach((v) => {
      ensureSpace(36);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(35, 42, 54);
      doc.text(`${v.date} · ${v.source} · Tono: ${v.tone}`, margin, y);
      y += 11;
      doc.setFont("times", "italic");
      doc.setFontSize(9);
      doc.setTextColor(75, 82, 96);
      const lines = doc.splitTextToSize(`«${v.transcript}»`, contentWidth - 10);
      doc.text(lines, margin + 8, y);
      y += lines.length * 11 + 8;
    });
  }

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(135, 142, 155);
    doc.text("MindEdge · Proceso sobre P&L · Local-First", margin, pageHeight - 24);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - margin, pageHeight - 24, { align: "right" });
  }

  doc.save(`mindedge_reporte_semanal_${mode}_${today}.pdf`);
}
