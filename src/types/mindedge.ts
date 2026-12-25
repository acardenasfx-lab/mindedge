export type OperatingMode = "trader" | "investor";
export type TrafficLight = "green" | "yellow" | "red";
export type MarketRegime = "trend" | "range" | "transition";
export type TraderWarningId = "winning_streak" | "expecting_reversal";
export type ProtocolId = "P1" | "P2" | "P3" | "P4";
export type TriggerCategory = "impulsivity" | "fear" | "cognitive_rigidity";
export type QuadrantKey = "Q1" | "Q2" | "Q3" | "Q4";
export type GameLevel = "A" | "B" | "C";
export type ReviewFrequency = "monthly" | "quarterly" | "semiannual" | "annual";
export type ThesisStatus = "active" | "review" | "closed";
export type TabId = "radar" | "audit" | "vault" | "mirror" | "rules";
export type GeminiModelId = "gemini-3.5-flash-lite" | "gemini-3.6-flash" | "gemini-3.8-flash";

export interface RadarVariableConfig {
  id: string;
  label: string;
  short: string;
  weight: number;
  anchors: Record<"1" | "3" | "5", string>;
}

export interface BreathingPhase {
  type: "inhale" | "inhale_top" | "exhale" | "hold" | "hold_empty";
  label: string;
  seconds: number;
  freqHz: number;
}

export interface BreathingProtocol {
  name: string;
  description: string;
  phases: BreathingPhase[];
}

export interface TriggerConfig {
  id: string;
  category: TriggerCategory;
  label: string;
  root: string;
  author: string;
  protocolId: ProtocolId;
  anchor: string;
  cutQuestion: string;
  suggestedAction: string;
  showParkedView?: boolean;
  promptRegimeUpdate?: boolean;
  openVault?: boolean;
  suggestedQuarantineHours?: number;
}

export interface VoiceNoteRecord {
  transcript: string;
  vocalTone: string;
  shortInsight?: string;
  recordedAt: string;
}

export interface VoiceContradiction {
  field: string;
  userValue: number;
  suggestedValue: number;
  reason: string;
}

export interface GeminiVoiceAnalysis {
  transcript: string;
  vocalTone: string;
  suggestedScores?: Record<string, number | null>;
  suggestedRegime?: MarketRegime | null;
  suggestedWarnings?: string[];
  extractedView?: string | null;
  detectedTriggerId?: string | null;
  estimatedIntensity?: number | null;
  contradictions?: VoiceContradiction[];
  shortInsight?: string;
}

export interface ParkedView {
  text: string;
  parkedAt: string;
  overrodeNeutralityVeto: boolean;
}

export interface StateCheck {
  id: string;
  timestamp: string;
  localDate?: string;
  mode: OperatingMode;
  scores: Record<string, number>;
  rawScore: number;
  trafficLight: TrafficLight;
  killSwitchTriggered: string | null;
  regime: MarketRegime | null;
  regimeHistory: Array<{ regime: MarketRegime; at: string }>;
  activeWarnings: TraderWarningId[];
  parkedView: ParkedView | null;
  voiceNote?: VoiceNoteRecord | null;
}

export interface DailyPledge {
  id: string;
  date: string;
  maxLoss: string;
  maxTrades: string;
  ifThenRule: string;
  signedAt: string;
}

export interface InterventionLog {
  id: string;
  stateCheckId: string | null;
  timestamp: string;
  localDate?: string;
  mode: OperatingMode;
  triggerId: string;
  protocolId: ProtocolId;
  intensityBefore: number;
  intensityAfter: number;
  cutQuestionAnswer: "yes" | "no";
  outcome: "clear" | "cooldown_brief" | "cooldown_hard";
  cooldownMinutes: number;
  thesisId: string | null;
  voiceNote?: VoiceNoteRecord | null;
}

export interface ProcessChecks {
  signal_strict: boolean;
  risk_respected: boolean;
  exit_managed: boolean;
}

export interface DecisionAudit {
  id: string;
  stateCheckId: string | null;
  timestamp: string;
  localDate?: string;
  mode: OperatingMode;
  asset: string;
  isOmission: boolean;
  checks: ProcessChecks;
  isGoodDecision: boolean;
  outcome: "win" | "loss";
  quadrant: QuadrantKey;
  tags: string[];
  note: string;
}

export interface SessionSummary {
  id: string;
  date: string;
  mode: OperatingMode;
  stateCheckId: string | null;
  totalDecisions: number;
  goodDecisions: number;
  adherenceRate: number;
  toxicWinsCount: number;
  interventionsCount: number;
  suggestedGameLevel: GameLevel;
  finalGameLevel: GameLevel;
  overrideReason: string;
  ruleForTomorrow: string;
}

export interface InvalidationRule {
  id: string;
  text: string;
  broken: boolean;
  evidence: string | null;
}

export interface ThesisImpulseRecord {
  timestamp: string;
  actionRequested: string;
  ruleBroken: boolean;
  quarantineHoursApplied: number;
  savedFromImpulse: boolean;
}

export interface InvestmentThesis {
  id: string;
  asset: string;
  createdAt: string;
  targetWeightPct: number;
  horizonMonths: number;
  status: ThesisStatus;
  coreThesis: string[];
  preMortem: string;
  invalidationRules: InvalidationRule[];
  maxDrawdownTolerancePct: number;
  reviewFrequency: ReviewFrequency;
  quarantineUntil: string | null;
  impulseHistory: ThesisImpulseRecord[];
}

export interface UserProfile {
  activeMode: OperatingMode;
  audioEnabled: boolean;
  audioVolume: number;
  goldenRules: string[];
}

export interface MindEdgeState {
  schemaVersion: string;
  lastUpdated: string;
  userProfile: UserProfile;
  stateChecks: StateCheck[];
  dailyPledges: DailyPledge[];
  dismissedRuleDate: string | null;
  interventionLogs: InterventionLog[];
  decisionAudits: DecisionAudit[];
  sessionSummaries: SessionSummary[];
  investmentTheses: InvestmentThesis[];
  cooldownUntil: string | null;
}

export interface RadarEvaluation {
  rawScore: number;
  light: TrafficLight;
  killSwitch: string | null;
  overrodeNeutrality: boolean;
}
