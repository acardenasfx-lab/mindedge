import { describe, expect, it } from "vitest";
import { toLocalDateStr } from "./dates";
import {
  RULES_ENGINE,
  classifyDecision,
  evaluateCircuitBreakerExit,
  evaluateRadar,
  getBreathingCycles,
  suggestGameLevel,
} from "./rulesEngine";
import { buildSafeBackupJson, createEmptyState, sanitizeAndMergeState } from "../services/storage";

describe("MindEdge Rules Engine v1.2.0", () => {
  it("computes normalized Radar v2 score and thresholds accurately (Trader)", () => {
    const allFive = evaluateRadar(
      "trader",
      { emotional_stability: 5, neutrality: 5, energy: 5, clarity: 5, environment: 5 },
      false,
    );
    expect(allFive.rawScore).toBe(100);
    expect(allFive.light).toBe("green");
    expect(allFive.killSwitch).toBeNull();

    const sampleDay = evaluateRadar(
      "trader",
      { emotional_stability: 4, neutrality: 2, energy: 4, clarity: 5, environment: 5 },
      true,
    );
    // (4*0.25 + 2*0.20 + 4*0.20 + 5*0.20 + 5*0.15 - 1) / 4 * 100 = (3.95 - 1)/4 * 100 = 73.75
    expect(sampleDay.rawScore).toBe(73.75);
    expect(sampleDay.light).toBe("green");

    const allThree = evaluateRadar(
      "trader",
      { emotional_stability: 3, neutrality: 3, energy: 3, clarity: 3, environment: 3 },
      false,
    );
    expect(allThree.rawScore).toBe(50);
    expect(allThree.light).toBe("yellow");
  });

  it("enforces Trader kill-switches and Aduana de Views neutrality override", () => {
    // Emotional stability at 1 (>= 20% weight) -> Red
    const stabilityCollapse = evaluateRadar(
      "trader",
      { emotional_stability: 1, neutrality: 5, energy: 5, clarity: 5, environment: 5 },
      true,
    );
    expect(stabilityCollapse.light).toBe("red");
    expect(stabilityCollapse.killSwitch).toContain("emotional_stability");

    // Neutrality alone at 1 WITHOUT parked view -> Red
    const neutNoView = evaluateRadar(
      "trader",
      { emotional_stability: 5, neutrality: 1, energy: 5, clarity: 5, environment: 5 },
      false,
    );
    expect(neutNoView.light).toBe("red");
    expect(neutNoView.overrodeNeutrality).toBe(false);

    // Neutrality alone at 1 WITH parked view -> Yellow override
    const neutWithView = evaluateRadar(
      "trader",
      { emotional_stability: 5, neutrality: 1, energy: 5, clarity: 5, environment: 5 },
      true,
    );
    expect(neutWithView.light).toBe("yellow");
    expect(neutWithView.overrodeNeutrality).toBe(true);

    // Environment (15% weight) at 1 does NOT trigger single collapse (>= 20%), stays green if rest are 5
    const envOnly = evaluateRadar(
      "trader",
      { emotional_stability: 5, neutrality: 5, energy: 5, clarity: 5, environment: 1 },
      false,
    );
    expect(envOnly.rawScore).toBe(85);
    expect(envOnly.light).toBe("green");

    // Double wear: 2+ variables <= 2 caps green to yellow
    const doubleWear = evaluateRadar(
      "trader",
      { emotional_stability: 5, neutrality: 2, energy: 5, clarity: 5, environment: 2 },
      false,
    );
    // 5*0.25 + 2*0.20 + 5*0.20 + 5*0.20 + 2*0.15 = 3.95 -> 73.75 raw, capped to yellow
    expect(doubleWear.rawScore).toBe(73.75);
    expect(doubleWear.light).toBe("yellow");
    expect(doubleWear.killSwitch).toContain("Doble desgaste");
  });

  it("enforces Investor kill-switches including double wear with impulse_origin", () => {
    const impulseOne = evaluateRadar(
      "investor",
      { impulse_origin: 1, time_horizon: 5, perceived_urgency: 5, base_emotion: 5 },
      false,
    );
    expect(impulseOne.light).toBe("red");

    const doubleWithImpulse = evaluateRadar(
      "investor",
      { impulse_origin: 2, time_horizon: 5, perceived_urgency: 2, base_emotion: 5 },
      false,
    );
    expect(doubleWithImpulse.light).toBe("red");
    expect(doubleWithImpulse.killSwitch).toContain("origen del impulso");

    const doubleWithoutImpulse = evaluateRadar(
      "investor",
      { impulse_origin: 5, time_horizon: 5, perceived_urgency: 2, base_emotion: 2 },
      false,
    );
    expect(doubleWithoutImpulse.rawScore).toBe(70);
    expect(doubleWithoutImpulse.light).toBe("yellow");
  });

  it("preserves physiological protocols, trigger counts, and circuit breaker escalation", () => {
    expect(RULES_ENGINE.circuitBreaker.triggers.trader).toHaveLength(8);
    expect(RULES_ENGINE.circuitBreaker.triggers.investor).toHaveLength(4);
    expect(RULES_ENGINE.circuitBreaker.protocols.P1.phases.map((p) => p.seconds)).toEqual([3, 1, 6]);
    expect(RULES_ENGINE.circuitBreaker.protocols.P2.phases.map((p) => p.seconds)).toEqual([4, 8]);
    expect(RULES_ENGINE.circuitBreaker.protocols.P3.phases.map((p) => p.seconds)).toEqual([4, 4, 4, 4]);
    expect(RULES_ENGINE.circuitBreaker.protocols.P4.phases.map((p) => p.seconds)).toEqual([4, 6]);

    expect(getBreathingCycles(1)).toBe(3);
    expect(getBreathingCycles(2)).toBe(3);
    expect(getBreathingCycles(3)).toBe(5);
    expect(getBreathingCycles(4)).toBe(8);
    expect(getBreathingCycles(5)).toBe(8);

    expect(evaluateCircuitBreakerExit("trader", 4, 4)).toEqual({ outcome: "cooldown_hard", cooldownMinutes: 15 });
    expect(evaluateCircuitBreakerExit("investor", 3, 3)).toEqual({ outcome: "cooldown_hard", cooldownMinutes: 72 * 60 });
    expect(evaluateCircuitBreakerExit("trader", 4, 2)).toEqual({ outcome: "cooldown_brief", cooldownMinutes: 5 });
    expect(evaluateCircuitBreakerExit("investor", 5, 2)).toEqual({ outcome: "cooldown_brief", cooldownMinutes: 24 * 60 });
    expect(evaluateCircuitBreakerExit("trader", 3, 2)).toEqual({ outcome: "clear", cooldownMinutes: 0 });
  });

  it("classifies 2x2 Matrix decisions and A/B/C-Game levels strictly", () => {
    const perfect = { signal_strict: true, risk_respected: true, exit_managed: true };
    const broken = { signal_strict: false, risk_respected: true, exit_managed: true };

    expect(classifyDecision(false, perfect, "win")).toEqual({ isGoodDecision: true, quadrant: "Q1" });
    expect(classifyDecision(false, perfect, "loss")).toEqual({ isGoodDecision: true, quadrant: "Q2" });
    expect(classifyDecision(false, broken, "win")).toEqual({ isGoodDecision: false, quadrant: "Q3" });
    expect(classifyDecision(false, broken, "loss")).toEqual({ isGoodDecision: false, quadrant: "Q4" });
    expect(classifyDecision(true, perfect, "win")).toEqual({ isGoodDecision: false, quadrant: "Q4" });

    expect(suggestGameLevel(4, 0.95, 0, 0)).toBe("A");
    expect(suggestGameLevel(4, 0.95, 0, 1)).toBe("B"); // Q3 prevents A-Game
    expect(suggestGameLevel(4, 0.7, 2, 0)).toBe("B");
    expect(suggestGameLevel(4, 0.7, 3, 0)).toBe("C");
    expect(suggestGameLevel(0, 0, 0, 0)).toBe("C");
  });

  it("isolates API keys from JSON backups and deep-merges partial backups safely", () => {
    const stateWithExtra = {
      ...createEmptyState(),
      apiKey: "AIzaSySHOULD_NEVER_EXPORT",
      mindedge_gemini_api_key: "AIzaSySECRET",
      userProfile: { activeMode: "investor" as const },
    };
    const merged = sanitizeAndMergeState(stateWithExtra);
    expect(merged.userProfile.activeMode).toBe("investor");
    expect(merged.userProfile.goldenRules.length).toBeGreaterThan(0);
    expect(merged.userProfile.audioVolume).toBe(0.35);

    const exported = buildSafeBackupJson(merged);
    expect(exported).not.toContain("AIzaSy");
    expect(exported).not.toContain("mindedge_gemini_api_key");
  });

  it("formats local dates without UTC drift", () => {
    const localLateNight = new Date(2026, 4, 15, 23, 30, 0);
    expect(toLocalDateStr(localLateNight)).toBe("2026-05-15");
  });
});
