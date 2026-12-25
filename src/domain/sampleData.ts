import type { MindEdgeState } from "../types/mindedge";
import { toLocalDateStr } from "./dates";

export function applySampleData(prev: MindEdgeState): MindEdgeState {
  const now = new Date();
  const yest = new Date(now.getTime() - 86400000);
  const d2 = new Date(now.getTime() - 2 * 86400000);

  const nowIso = now.toISOString();
  const yestIso = yest.toISOString();
  const d2Iso = d2.toISOString();

  const todayLocal = toLocalDateStr(now);
  const yestLocal = toLocalDateStr(yest);
  const d2Local = toLocalDateStr(d2);

  return {
    ...prev,
    dismissedRuleDate: null,
    stateChecks: [
      {
        id: "sc_d3",
        timestamp: nowIso,
        localDate: todayLocal,
        mode: "trader",
        scores: { emotional_stability: 4, neutrality: 2, energy: 4, clarity: 5, environment: 5 },
        rawScore: 73.75,
        trafficLight: "green",
        killSwitchTriggered: null,
        regime: "trend",
        regimeHistory: [{ regime: "trend", at: nowIso }],
        activeWarnings: ["expecting_reversal"],
        parkedView: {
          text: "Creo que tras el dato macro el índice debería corregir fuerte.",
          parkedAt: nowIso,
          overrodeNeutralityVeto: false,
        },
        voiceNote: {
          transcript: "Dormí bien y estoy enfocado, aunque siento que el índice ya subió demasiado.",
          vocalTone: "sereno con ligero sesgo de anclaje",
          shortInsight: "Tu energía y foco son altos, pero vigila la narrativa bajista estacionada en la Aduana.",
          recordedAt: nowIso,
        },
      },
      {
        id: "sc_d2",
        timestamp: yestIso,
        localDate: yestLocal,
        mode: "trader",
        scores: { emotional_stability: 3, neutrality: 2, energy: 4, clarity: 4, environment: 4 },
        rawScore: 58.75,
        trafficLight: "yellow",
        killSwitchTriggered: null,
        regime: "trend",
        regimeHistory: [{ regime: "trend", at: yestIso }],
        activeWarnings: [],
        parkedView: null,
      },
      {
        id: "sc_d1",
        timestamp: d2Iso,
        localDate: d2Local,
        mode: "trader",
        scores: { emotional_stability: 5, neutrality: 3, energy: 3, clarity: 4, environment: 5 },
        rawScore: 75,
        trafficLight: "green",
        killSwitchTriggered: null,
        regime: "range",
        regimeHistory: [{ regime: "range", at: d2Iso }],
        activeWarnings: [],
        parkedView: null,
      },
      ...prev.stateChecks.filter((c) => !["sc_d1", "sc_d2", "sc_d3"].includes(c.id)),
    ],
    interventionLogs: [
      {
        id: "int_d1",
        stateCheckId: "sc_d2",
        timestamp: yestIso,
        localDate: yestLocal,
        mode: "trader",
        triggerId: "overextended",
        protocolId: "P4",
        intensityBefore: 4,
        intensityAfter: 2,
        cutQuestionAnswer: "no",
        outcome: "cooldown_brief",
        cooldownMinutes: 5,
        thesisId: null,
        voiceNote: {
          transcript: "Me cuesta comprar aquí porque la vela ya se estiró demasiado.",
          vocalTone: "tenso y cauteloso",
          shortInsight: "Detectado anclaje por techo mental; respira y vuelve a validar la señal objetiva.",
          recordedAt: yestIso,
        },
      },
      ...prev.interventionLogs.filter((l) => l.id !== "int_d1"),
    ],
    decisionAudits: [
      {
        id: "aud_d1",
        stateCheckId: "sc_d3",
        timestamp: nowIso,
        localDate: todayLocal,
        mode: "trader",
        asset: "US500",
        isOmission: false,
        checks: { signal_strict: true, risk_respected: true, exit_managed: true },
        isGoodDecision: true,
        outcome: "win",
        quadrant: "Q1",
        tags: ["#ejecucion-contra-view"],
        note: "Ejecuté pese al view.",
      },
      {
        id: "aud_d2",
        stateCheckId: "sc_d3",
        timestamp: nowIso,
        localDate: todayLocal,
        mode: "trader",
        asset: "XAUUSD",
        isOmission: true,
        checks: { signal_strict: false, risk_respected: true, exit_managed: true },
        isGoodDecision: false,
        outcome: "loss",
        quadrant: "Q4",
        tags: ["#techo-mental"],
        note: "Omitida por extensión.",
      },
      {
        id: "aud_d3",
        stateCheckId: "sc_d2",
        timestamp: yestIso,
        localDate: yestLocal,
        mode: "trader",
        asset: "EURUSD",
        isOmission: false,
        checks: { signal_strict: false, risk_respected: true, exit_managed: true },
        isGoodDecision: false,
        outcome: "win",
        quadrant: "Q3",
        tags: ["#fomo"],
        note: "Entré tarde y dio suerte.",
      },
      ...prev.decisionAudits.filter((a) => !["aud_d1", "aud_d2", "aud_d3"].includes(a.id)),
    ],
    sessionSummaries: [
      {
        id: "sum_yest",
        date: yestLocal,
        mode: "trader",
        stateCheckId: "sc_d2",
        totalDecisions: 3,
        goodDecisions: 1,
        adherenceRate: 0.33,
        toxicWinsCount: 1,
        interventionsCount: 1,
        suggestedGameLevel: "C",
        finalGameLevel: "C",
        overrideReason: "",
        ruleForTomorrow: "No anticipar giros ni omitir señales por pensar que el precio ya se extendió.",
      },
      ...prev.sessionSummaries.filter((s) => s.id !== "sum_yest"),
    ],
    investmentTheses: [
      {
        id: "th_d1",
        asset: "MSFT",
        createdAt: nowIso,
        targetWeightPct: 8,
        horizonMonths: 36,
        status: "active",
        coreThesis: ["Crecimiento sostenido en nube empresarial.", "Flujo de caja libre robusto."],
        preMortem: "Falla si el capex de IA comprime márgenes operativos por 2 años.",
        invalidationRules: [
          {
            id: "inv_1",
            text: "Desaceleración de Azure por debajo del 15% por 2 trimestres.",
            broken: false,
            evidence: null,
          },
        ],
        maxDrawdownTolerancePct: 25,
        reviewFrequency: "quarterly",
        quarantineUntil: null,
        impulseHistory: [],
      },
      ...prev.investmentTheses.filter((t) => t.id !== "th_d1"),
    ],
  };
}
