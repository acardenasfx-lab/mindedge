import type {
  BreathingProtocol,
  GameLevel,
  MarketRegime,
  OperatingMode,
  ProcessChecks,
  ProtocolId,
  QuadrantKey,
  RadarEvaluation,
  RadarVariableConfig,
  ReviewFrequency,
  TraderWarningId,
  TrafficLight,
  TriggerConfig,
} from "../types/mindedge";

export const RULES_ENGINE = {
  version: "1.2.0",
  radar: {
    thresholds: {
      green: { min: 70, max: 100, label: "Verde" },
      yellow: { min: 45, max: 69, label: "Amarillo" },
      red: { min: 0, max: 44, label: "Rojo" },
    },
    trader: {
      variables: [
        {
          id: "emotional_stability",
          label: "Estabilidad emocional",
          short: "Estabilidad",
          weight: 0.25,
          anchors: {
            "1": "Arrastre fuerte de pérdida/euforia o irritabilidad",
            "3": "Neutro con ligero ruido interno",
            "5": "Calma total, indiferente al resultado",
          },
        },
        {
          id: "neutrality",
          label: "Neutralidad (Hoja en blanco)",
          short: "Neutralidad",
          weight: 0.20,
          anchors: {
            "1": "Muy casado con una noticia o view direccional",
            "3": "Tengo un view, pero puedo soltarlo",
            "5": "Mente abierta a cualquier dirección del precio",
          },
        },
        {
          id: "energy",
          label: "Energía física / Sueño",
          short: "Energía",
          weight: 0.20,
          anchors: {
            "1": "Fatiga severa, mal descanso o malestar",
            "3": "Descanso aceptable, energía estable",
            "5": "Descansado, cuerpo ligero, alerta",
          },
        },
        {
          id: "clarity",
          label: "Claridad mental / Foco",
          short: "Claridad",
          weight: 0.20,
          anchors: {
            "1": "Mente dispersa, multitarea o distracciones fuertes",
            "3": "Enfoque normal, requiere algo de esfuerzo",
            "5": "Atención nítida, presente",
          },
        },
        {
          id: "environment",
          label: "Entorno / Fricción",
          short: "Entorno",
          weight: 0.15,
          anchors: {
            "1": "Interrupciones constantes, prisa",
            "3": "Algunas distracciones manejables",
            "5": "Espacio controlado, sin apuros",
          },
        },
      ] as RadarVariableConfig[],
      regimes: [
        { id: "trend" as MarketRegime, label: "Tendencia" },
        { id: "range" as MarketRegime, label: "Rango" },
        { id: "transition" as MarketRegime, label: "Transición" },
      ],
      warningToggles: [
        {
          id: "winning_streak" as TraderWarningId,
          question: "¿Vengo de una racha ganadora fuerte (3+ días o ganancia atípica)?",
          badge: "Alerta de Euforia",
        },
        {
          id: "expecting_reversal" as TraderWarningId,
          question: "¿Estoy esperando un giro o corrección que el precio aún no confirma?",
          badge: "Alerta de Anclaje / Régimen",
        },
      ],
      killSwitches: {
        singleCollapseMinWeight: 0.20,
        singleCollapseValue: 1,
        neutralityCustomsOverrideTo: "yellow" as TrafficLight,
        doubleWearMaxValue: 2,
        doubleWearMinCount: 2,
        doubleWearCap: "yellow" as TrafficLight,
        doubleWearForceRedIds: [] as string[],
      },
      guidance: {
        green: "Operativa normal. Riesgo estándar y plan habitual.",
        yellow: "Modo defensivo. Reduce el tamaño de posición (50%) y opera solo setups A+.",
        red: "Modo observador. Prohibido arriesgar capital. Solo estudio, journal o cierre de pantallas.",
      } as Record<TrafficLight, string>,
    },
    investor: {
      variables: [
        {
          id: "impulse_origin",
          label: "Origen del impulso",
          short: "Impulso",
          weight: 0.30,
          anchors: {
            "1": "Titulares, redes sociales o pánico/euforia por el precio",
            "3": "Mezcla de ruido de mercado y duda válida",
            "5": "Dato fundamental o cambio macro verificado",
          },
        },
        {
          id: "time_horizon",
          label: "Horizonte mental",
          short: "Horizonte",
          weight: 0.30,
          anchors: {
            "1": "Pensando en qué pasará hoy o esta semana",
            "3": "Dudo entre corto y mediano plazo",
            "5": "Enfocado estrictamente en el horizonte de la tesis",
          },
        },
        {
          id: "perceived_urgency",
          label: "Urgencia percibida",
          short: "Urgencia",
          weight: 0.20,
          anchors: {
            "1": "Sensación de si no actúo ya será tarde",
            "3": "Preferiría resolverlo pronto",
            "5": "Total comodidad esperando días o semanas",
          },
        },
        {
          id: "base_emotion",
          label: "Estado emocional base",
          short: "Emoción",
          weight: 0.20,
          anchors: {
            "1": "Miedo agudo a perder o FOMO intenso",
            "3": "Incomodidad manejable",
            "5": "Neutralidad objetiva",
          },
        },
      ] as RadarVariableConfig[],
      killSwitches: {
        singleCollapseMinWeight: 0.25,
        singleCollapseValue: 1,
        neutralityCustomsOverrideTo: "yellow" as TrafficLight,
        doubleWearMaxValue: 2,
        doubleWearMinCount: 2,
        doubleWearCap: "yellow" as TrafficLight,
        doubleWearForceRedIds: ["impulse_origin"] as string[],
      },
      guidance: {
        green: "Revisión habilitada. Puedes evaluar ajustes frente a tu tesis original.",
        yellow: "Alerta de sesgo. Activa una cuarentena sugerida de 24 horas antes de ejecutar.",
        red: "Bloqueo emocional. Cuarentena obligatoria de 48 a 72 horas. No tocar la cartera.",
      } as Record<TrafficLight, string>,
    },
  },
  circuitBreaker: {
    maxSameTriggerPerSession: 3,
    protocols: {
      P1: {
        name: "Suspiro Fisiológico",
        description: "Doble inhalación nasal seguida de una exhalación larga y lenta por la boca.",
        phases: [
          { type: "inhale", label: "Inhala profundo", seconds: 3, freqHz: 220 },
          { type: "inhale_top", label: "Sorbo extra", seconds: 1, freqHz: 261.6 },
          { type: "exhale", label: "Exhala lento", seconds: 6, freqHz: 174.6 },
        ],
      },
      P2: {
        name: "Exhalación Extendida (4-8)",
        description: "Inhalación nasal controlada y exhalación del doble de duración sin retención.",
        phases: [
          { type: "inhale", label: "Inhala", seconds: 4, freqHz: 220 },
          { type: "exhale", label: "Exhala suave", seconds: 8, freqHz: 164.8 },
        ],
      },
      P3: {
        name: "Respiración en Caja (4-4-4-4)",
        description: "Ciclo simétrico para estabilizar el foco y romper la parálisis.",
        phases: [
          { type: "inhale", label: "Inhala", seconds: 4, freqHz: 220 },
          { type: "hold", label: "Sostén", seconds: 4, freqHz: 220 },
          { type: "exhale", label: "Exhala", seconds: 4, freqHz: 196 },
          { type: "hold_empty", label: "Vacío", seconds: 4, freqHz: 196 },
        ],
      },
      P4: {
        name: "Visión Panorámica + Anclaje",
        description: "Aparta la vista del gráfico, abre tu campo visual periférico y suelta la mandíbula.",
        phases: [
          { type: "inhale", label: "Mira un punto lejano", seconds: 4, freqHz: 220 },
          { type: "exhale", label: "Abre visión 180° y suelta hombros", seconds: 6, freqHz: 174.6 },
        ],
      },
    } as Record<ProtocolId, BreathingProtocol>,
    triggers: {
      trader: [
        {
          id: "revenge",
          category: "impulsivity",
          label: "Quiero recuperar una pérdida",
          root: "Ira / Revenge trading",
          author: "Jared Tendler",
          protocolId: "P1",
          anchor: "El mercado no te debe nada; ese trade ya no existe.",
          cutQuestion: "¿Esta entrada estaría en tu plan si tuvieras el día en cero?",
          suggestedAction: "Cancela órdenes pendientes. Pausa obligatoria de 15 min si la intensidad es 3 o mayor.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "fomo",
          category: "impulsivity",
          label: "Siento FOMO (se me va el tren)",
          root: "Urgencia / Codicia",
          author: "Mark Douglas",
          protocolId: "P2",
          anchor: "Un movimiento perdido cuesta cero. Una entrada tardía destruye tu ratio.",
          cutQuestion: "¿Tienes un punto de invalidación claro y un riesgo válido aquí?",
          suggestedAction: "Deja pasar la ola. Márcala como oportunidad descartada.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "euphoria",
          category: "impulsivity",
          label: "Me siento invencible",
          root: "Euforia / Exceso de confianza",
          author: "Jared Tendler",
          protocolId: "P2",
          anchor: "Las rachas ganadoras son el momento de mayor vulnerabilidad operativa.",
          cutQuestion: "¿Estás aumentando el riesgo por la calidad del setup o por tu ego actual?",
          suggestedAction: "Reduce el tamaño de posición un 25-50% en el siguiente trade o cierra sesión.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "paralysis",
          category: "fear",
          label: "Miedo a ejecutar (parálisis)",
          root: "Aversión al error",
          author: "Mark Douglas",
          protocolId: "P3",
          anchor: "No necesitas saber qué pasará en este trade; solo necesitas ejecutar tu ventaja.",
          cutQuestion: "¿El riesgo monetario de esta operación ya está 100% aceptado?",
          suggestedAction: "Ejecuta con tamaño reducido (50%) para romper el bloqueo sin saltar la regla.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "early_exit",
          category: "fear",
          label: "Quiero cerrar antes de tiempo",
          root: "Aversión a devolver ganancias",
          author: "Daniel Kahneman",
          protocolId: "P2",
          anchor: "El alivio emocional de hoy es el costo de destruir tu esperanza matemática.",
          cutQuestion: "¿El precio invalidó tu estructura o solo te incomoda la volatilidad normal?",
          suggestedAction: "Quita las manos del ratón. Deja trabajar el stop o take profit original.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "contra_view",
          category: "cognitive_rigidity",
          label: "La señal contradice mi view",
          root: "Sesgo de narrativa",
          author: "Brett Steenbarger",
          protocolId: "P4",
          anchor: "El analista opina; el ejecutor cobra. No te pagan por tener razón en la historia.",
          cutQuestion: "¿Vas a operar tu opinión personal o la ventaja estadística de tu sistema?",
          suggestedAction: "Ejecuta la señal o baja el riesgo al 50% si hay alta fricción mental.",
          showParkedView: true,
          promptRegimeUpdate: false,
        },
        {
          id: "overextended",
          category: "cognitive_rigidity",
          label: "Ya se extendió demasiado",
          root: "Anclaje / Falacia del apostador",
          author: "Psicología cognitiva",
          protocolId: "P4",
          anchor: "El mercado no conoce tus techos mentales. Una extensión puede estirarse mucho más de lo que parece lógico.",
          cutQuestion: "¿Estás viendo una señal real de giro o solo esperando un descuento imaginario?",
          suggestedAction: "Prohibido operar contra-tendencia sin señal confirmada. No promediar pérdidas.",
          showParkedView: false,
          promptRegimeUpdate: false,
        },
        {
          id: "regime_shift",
          category: "cognitive_rigidity",
          label: "El mercado cambió de régimen",
          root: "Inercia / Negación",
          author: "Brett Steenbarger",
          protocolId: "P4",
          anchor: "Seguir aplicando reglas de ayer al entorno de hoy es pelear contra la corriente.",
          cutQuestion: "Si abrieras el gráfico por primera vez en este instante, ¿cómo definirías el régimen?",
          suggestedAction: "Actualiza la etiqueta de Régimen Objetivo y cambia de set de reglas.",
          showParkedView: false,
          promptRegimeUpdate: true,
        },
      ] as TriggerConfig[],
      investor: [
        {
          id: "panic_drop",
          category: "fear",
          label: "Pánico por caída fuerte",
          root: "Aversión a la pérdida",
          author: "Kahneman / Housel",
          protocolId: "P1",
          anchor: "La volatilidad no es una multa; es el precio de entrada para el rendimiento a largo plazo.",
          cutQuestion: "¿Cambió el valor fundamental del activo o solo cambió el precio de hoy?",
          suggestedAction: "Abre la Tesis Original y activa cuarentena de 48 horas.",
          openVault: true,
          suggestedQuarantineHours: 48,
        },
        {
          id: "news_noise",
          category: "cognitive_rigidity",
          label: "Ruido de noticias / redes",
          root: "Señal vs. Ruido",
          author: "Nassim Taleb",
          protocolId: "P4",
          anchor: "El ruido se disfraza de urgencia. Ningún titular diario altera una tesis de años.",
          cutQuestion: "¿Este evento importará dentro de 24 meses?",
          suggestedAction: "Cierra fuentes de noticias por el resto del día. Registra el impulso sin operar.",
          openVault: false,
          suggestedQuarantineHours: 24,
        },
        {
          id: "action_bias",
          category: "impulsivity",
          label: "Necesidad de hacer algo",
          root: "Sesgo de acción",
          author: "Munger / Housel",
          protocolId: "P2",
          anchor: "En inversión, el dinero se hace esperando, no haciendo clic.",
          cutQuestion: "¿Este movimiento mejora el portafolio o solo alivia tu aburrimiento?",
          suggestedAction: "Mueve la idea a tu lista de revisión mensual.",
          openVault: false,
          suggestedQuarantineHours: 24,
        },
        {
          id: "sunk_cost",
          category: "cognitive_rigidity",
          label: "Duda / Apego a una posición",
          root: "Costo hundido / Confirmación",
          author: "Annie Duke",
          protocolId: "P4",
          anchor: "Aferrarse a un error pasado es pagar intereses sobre el orgullo.",
          cutQuestion: "Si hoy tuvieras el 100% en efectivo, ¿volverías a comprar este activo?",
          suggestedAction: "Audita contra las reglas de invalidación de la Bóveda.",
          openVault: true,
          suggestedQuarantineHours: 0,
        },
      ] as TriggerConfig[],
    },
    escalation: {
      durationByInitial: [
        { min: 1, max: 2, cycles: 3, approxSeconds: 30 },
        { min: 3, max: 3, cycles: 5, approxSeconds: 60 },
        { min: 4, max: 5, cycles: 8, approxSeconds: 90 },
      ],
      postCheckRules: {
        hardLockIfFinalAtLeast: 4,
        traderCooldownMinutes: { brief: 5, hard: 15 },
        investorQuarantineHours: { brief: 24, hard: 72 },
      },
    },
  },
  audit: {
    processChecks: [
      { id: "signal_strict" as keyof ProcessChecks, label: "¿Cumplió las señales estrictas del sistema?" },
      { id: "risk_respected" as keyof ProcessChecks, label: "¿Se respetó el tamaño de riesgo predefinido?" },
      { id: "exit_managed" as keyof ProcessChecks, label: "¿Se gestionó la salida/permanencia según el plan?" },
    ],
    quadrants: {
      Q1: { label: "Ejecución Óptima", goodDecision: true, outcome: "win", tone: "green", requireTag: false },
      Q2: { label: "Costo del Negocio", goodDecision: true, outcome: "loss", tone: "blue", requireTag: false },
      Q3: { label: "Ganancia Tóxica", goodDecision: false, outcome: "win", tone: "amber", requireTag: true },
      Q4: { label: "Fuga de Proceso", goodDecision: false, outcome: "loss", tone: "red", requireTag: true },
    } as Record<QuadrantKey, { label: string; goodDecision: boolean; outcome: "win" | "loss"; tone: "green" | "blue" | "amber" | "red"; requireTag: boolean }>,
    gameLevels: {
      A: { minAdherence: 0.90, maxInterventions: 0 },
      B: { minAdherence: 0.65, maxInterventions: 2 },
      C: { minAdherence: 0.00, maxInterventions: 99 },
    },
    maxTagsPerEntry: 2,
    tags: {
      cognitive_rigidity: ["#frenado-por-view", "#techo-mental", "#cambio-de-regimen", "#anclaje-noticia"],
      impulsivity: ["#fomo", "#revenge", "#euforia", "#cierre-prematuro", "#paralisis", "#sobre-operativa"],
      strengths: ["#ejecucion-contra-view", "#hoja-en-blanco", "#corte-limpio", "#paciencia-de-espera", "#cortacircuitos-efectivo"],
    },
  },
  vault: {
    quarantineHoursByRadar: { green: 0, yellow: 24, red: 72 } as Record<TrafficLight, number>,
    reviewFrequencies: ["monthly", "quarterly", "semiannual", "annual"] as ReviewFrequency[],
  },
} as const;

export function createDefaultScores(mode: OperatingMode): Record<string, number> {
  const scores: Record<string, number> = {};
  RULES_ENGINE.radar[mode].variables.forEach((v) => {
    scores[v.id] = 3;
  });
  return scores;
}

/**
 * Evaluates Radar v2 score and kill-switches strictly per MINDEDGE_SPEC v1.2.0.
 */
export function evaluateRadar(
  mode: OperatingMode,
  scores: Record<string, number>,
  hasParkedView: boolean,
): RadarEvaluation {
  const cfg = RULES_ENGINE.radar[mode];
  let weightedSum = 0;
  const singleCollapseIds: string[] = [];
  let lowCount = 0;
  const lowIds: string[] = [];

  cfg.variables.forEach((v) => {
    const val = Number(scores[v.id] ?? 3);
    weightedSum += val * v.weight;
    if (v.weight >= cfg.killSwitches.singleCollapseMinWeight && val <= cfg.killSwitches.singleCollapseValue) {
      singleCollapseIds.push(v.id);
    }
    if (val <= cfg.killSwitches.doubleWearMaxValue) {
      lowCount++;
      lowIds.push(v.id);
    }
  });

  const rawScore = Math.round((((weightedSum - 1) / 4) * 100) * 100) / 100;
  let light: TrafficLight = rawScore >= 70 ? "green" : rawScore >= 45 ? "yellow" : "red";
  let killSwitch: string | null = null;
  let overrodeNeutrality = false;

  if (singleCollapseIds.length > 0) {
    if (mode === "trader" && singleCollapseIds.length === 1 && singleCollapseIds[0] === "neutrality" && hasParkedView) {
      light = cfg.killSwitches.neutralityCustomsOverrideTo;
      killSwitch = "Neutralidad en 1 (mitigado por Aduana de Views)";
      overrodeNeutrality = true;
    } else {
      light = "red";
      killSwitch = `Colapso individual en: ${singleCollapseIds.join(", ")}`;
    }
  } else if (lowCount >= cfg.killSwitches.doubleWearMinCount) {
    const forceRed =
      cfg.killSwitches.doubleWearForceRedIds.length > 0 &&
      lowIds.some((id) => cfg.killSwitches.doubleWearForceRedIds.includes(id));
    if (forceRed) {
      light = "red";
      killSwitch = "Doble desgaste con origen del impulso crítico";
    } else if (light === "green") {
      light = cfg.killSwitches.doubleWearCap;
      killSwitch = "Doble desgaste (limitado a Amarillo)";
    }
  }

  return { rawScore, light, killSwitch, overrodeNeutrality };
}

export function getBreathingCycles(initialIntensity: number): number {
  const esc = RULES_ENGINE.circuitBreaker.escalation.durationByInitial.find(
    (d) => initialIntensity >= d.min && initialIntensity <= d.max,
  );
  return esc ? esc.cycles : 3;
}

export function evaluateCircuitBreakerExit(
  mode: OperatingMode,
  initialIntensity: number,
  finalIntensity: number,
): { outcome: "clear" | "cooldown_brief" | "cooldown_hard"; cooldownMinutes: number } {
  const rules = RULES_ENGINE.circuitBreaker.escalation.postCheckRules;
  if (finalIntensity >= rules.hardLockIfFinalAtLeast || (finalIntensity >= initialIntensity && initialIntensity >= 3)) {
    return {
      outcome: "cooldown_hard",
      cooldownMinutes: mode === "trader" ? rules.traderCooldownMinutes.hard : rules.investorQuarantineHours.hard * 60,
    };
  }
  if (initialIntensity >= 4 && finalIntensity <= 2) {
    return {
      outcome: "cooldown_brief",
      cooldownMinutes: mode === "trader" ? rules.traderCooldownMinutes.brief : rules.investorQuarantineHours.brief * 60,
    };
  }
  return { outcome: "clear", cooldownMinutes: 0 };
}

export function classifyDecision(
  isOmission: boolean,
  checks: ProcessChecks,
  outcome: "win" | "loss",
): { isGoodDecision: boolean; quadrant: QuadrantKey } {
  const allChecksTrue = checks.signal_strict && checks.risk_respected && checks.exit_managed;
  const isGoodDecision = !isOmission && allChecksTrue;
  const quadrant: QuadrantKey = isOmission
    ? "Q4"
    : isGoodDecision
      ? outcome === "win"
        ? "Q1"
        : "Q2"
      : outcome === "win"
        ? "Q3"
        : "Q4";
  return { isGoodDecision, quadrant };
}

export function suggestGameLevel(
  totalDecisions: number,
  adherenceRate: number,
  interventionsCount: number,
  toxicWinsCount: number,
): GameLevel {
  if (totalDecisions <= 0) return "C";
  if (
    adherenceRate >= RULES_ENGINE.audit.gameLevels.A.minAdherence &&
    interventionsCount <= RULES_ENGINE.audit.gameLevels.A.maxInterventions &&
    toxicWinsCount === 0
  ) {
    return "A";
  }
  if (
    adherenceRate >= RULES_ENGINE.audit.gameLevels.B.minAdherence &&
    interventionsCount <= RULES_ENGINE.audit.gameLevels.B.maxInterventions
  ) {
    return "B";
  }
  return "C";
}
