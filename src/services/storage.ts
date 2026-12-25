import type { GeminiModelId, MindEdgeState } from "../types/mindedge";
import { todayStr } from "../domain/dates";

export const STORAGE_KEY = "mindedge_state_v1";
export const API_KEY_STORAGE = "mindedge_gemini_api_key";
export const MODEL_STORAGE = "mindedge_gemini_model";

const DEFAULT_GOLDEN_RULES = [
  "Nunca operar contra la señal por defender un view macro.",
  "Aceptar el stop como costo operativo antes de hacer clic.",
  "Tras 2 intervenciones del Cortacircuitos, reducir riesgo a la mitad.",
];

export function createEmptyState(): MindEdgeState {
  return {
    schemaVersion: "1.2.0",
    lastUpdated: new Date().toISOString(),
    userProfile: {
      activeMode: "trader",
      audioEnabled: true,
      audioVolume: 0.35,
      goldenRules: [...DEFAULT_GOLDEN_RULES],
    },
    stateChecks: [],
    dailyPledges: [],
    dismissedRuleDate: null,
    interventionLogs: [],
    decisionAudits: [],
    sessionSummaries: [],
    investmentTheses: [],
    cooldownUntil: null,
  };
}

/**
 * Safely deep-merges parsed JSON into a clean MindEdgeState structure,
 * explicitly stripping any accidental secret/API-key properties.
 */
export function sanitizeAndMergeState(raw: unknown): MindEdgeState {
  const base = createEmptyState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("El respaldo JSON no tiene una estructura válida de MindEdge.");
  }

  const data = raw as Record<string, unknown>;
  const rawProfile =
    data.userProfile && typeof data.userProfile === "object" && !Array.isArray(data.userProfile)
      ? (data.userProfile as Record<string, unknown>)
      : {};

  return {
    schemaVersion: typeof data.schemaVersion === "string" ? data.schemaVersion : base.schemaVersion,
    lastUpdated: typeof data.lastUpdated === "string" ? data.lastUpdated : new Date().toISOString(),
    userProfile: {
      activeMode: rawProfile.activeMode === "investor" ? "investor" : "trader",
      audioEnabled: typeof rawProfile.audioEnabled === "boolean" ? rawProfile.audioEnabled : base.userProfile.audioEnabled,
      audioVolume:
        typeof rawProfile.audioVolume === "number" && rawProfile.audioVolume >= 0 && rawProfile.audioVolume <= 1
          ? rawProfile.audioVolume
          : base.userProfile.audioVolume,
      goldenRules: Array.isArray(rawProfile.goldenRules)
        ? rawProfile.goldenRules.filter((r): r is string => typeof r === "string")
        : base.userProfile.goldenRules,
    },
    stateChecks: Array.isArray(data.stateChecks) ? (data.stateChecks as MindEdgeState["stateChecks"]) : [],
    dailyPledges: Array.isArray(data.dailyPledges) ? (data.dailyPledges as MindEdgeState["dailyPledges"]) : [],
    dismissedRuleDate: typeof data.dismissedRuleDate === "string" ? data.dismissedRuleDate : null,
    interventionLogs: Array.isArray(data.interventionLogs)
      ? (data.interventionLogs as MindEdgeState["interventionLogs"])
      : [],
    decisionAudits: Array.isArray(data.decisionAudits) ? (data.decisionAudits as MindEdgeState["decisionAudits"]) : [],
    sessionSummaries: Array.isArray(data.sessionSummaries)
      ? (data.sessionSummaries as MindEdgeState["sessionSummaries"])
      : [],
    investmentTheses: Array.isArray(data.investmentTheses)
      ? (data.investmentTheses as MindEdgeState["investmentTheses"])
      : [],
    cooldownUntil: typeof data.cooldownUntil === "string" ? data.cooldownUntil : null,
  };
}

export function loadState(): MindEdgeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    return sanitizeAndMergeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: MindEdgeState): MindEdgeState {
  const next: MindEdgeState = {
    ...state,
    lastUpdated: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return next;
}

/**
 * Produces a strictly clean JSON string for backup export.
 * Guarantees API keys are never serialized in exported backups.
 */
export function buildSafeBackupJson(state: MindEdgeState): string {
  const clean = sanitizeAndMergeState(state);
  return JSON.stringify(clean, null, 2);
}

export function downloadBackupJson(state: MindEdgeState): void {
  const json = buildSafeBackupJson(state);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `mindedge_backup_${todayStr()}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Isolated BYOK storage + optional Vite / AI Studio environment fallback.
 */
export function getStoredApiKey(): string {
  try {
    return (localStorage.getItem(API_KEY_STORAGE) || "").trim();
  } catch {
    return "";
  }
}

export function getEnvApiKey(): string {
  const viteKey = (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) || "";
  const aiStudioKey = typeof __GEMINI_ENV_KEY__ !== "undefined" ? __GEMINI_ENV_KEY__ : "";
  return (viteKey || aiStudioKey || "").trim();
}

export function getEffectiveApiKey(): { key: string; source: "local" | "env" | "none" } {
  const local = getStoredApiKey();
  if (local) return { key: local, source: "local" };
  const env = getEnvApiKey();
  if (env) return { key: env, source: "env" };
  return { key: "", source: "none" };
}

export function saveApiKey(key: string): void {
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.removeItem(API_KEY_STORAGE);
  } else {
    localStorage.setItem(API_KEY_STORAGE, trimmed);
  }
}

export function clearApiKey(): void {
  localStorage.removeItem(API_KEY_STORAGE);
}

const VALID_MODELS: readonly GeminiModelId[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
];

export function getStoredModel(): GeminiModelId {
  try {
    const val = localStorage.getItem(MODEL_STORAGE) as GeminiModelId | null;
    if (val && VALID_MODELS.includes(val)) return val;
    if (val === ("gemini-2.5-flash" as string) || val === ("gemini-2.0-flash" as string)) {
      localStorage.setItem(MODEL_STORAGE, "gemini-3.5-flash-lite");
    }
    return "gemini-3.5-flash-lite";
  } catch {
    return "gemini-3.5-flash-lite";
  }
}

export function saveModel(model: GeminiModelId): void {
  localStorage.setItem(MODEL_STORAGE, model);
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}
