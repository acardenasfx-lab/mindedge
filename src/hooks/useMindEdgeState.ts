import { useCallback, useEffect, useState } from "react";
import { isRecordFromToday, todayStr } from "../domain/dates";
import { applySampleData } from "../domain/sampleData";
import {
  createEmptyState,
  loadState,
  sanitizeAndMergeState,
  saveState,
  uid,
} from "../services/storage";
import type {
  DailyPledge,
  DecisionAudit,
  InterventionLog,
  InvestmentThesis,
  MarketRegime,
  MindEdgeState,
  OperatingMode,
  SessionSummary,
  StateCheck,
} from "../types/mindedge";

export function useMindEdgeState() {
  const [state, setState] = useState<MindEdgeState>(() => loadState());

  const updateState = useCallback((updater: (prev: MindEdgeState) => MindEdgeState) => {
    setState((prev) => {
      const next = updater(prev);
      return saveState(next);
    });
  }, []);

  // Automatically clear expired cooldowns
  useEffect(() => {
    if (!state.cooldownUntil) return;
    const check = () => {
      if (state.cooldownUntil && new Date(state.cooldownUntil).getTime() <= Date.now()) {
        updateState((prev) => ({ ...prev, cooldownUntil: null }));
      }
    };
    const id = window.setInterval(check, 1000);
    return () => window.clearInterval(id);
  }, [state.cooldownUntil, updateState]);

  const activeMode = state.userProfile.activeMode;

  const setMode = useCallback(
    (mode: OperatingMode) => {
      updateState((prev) => ({
        ...prev,
        userProfile: { ...prev.userProfile, activeMode: mode },
      }));
    },
    [updateState],
  );

  const toggleAudio = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      userProfile: { ...prev.userProfile, audioEnabled: !prev.userProfile.audioEnabled },
    }));
  }, [updateState]);

  const clearCooldown = useCallback(() => {
    updateState((prev) => ({ ...prev, cooldownUntil: null }));
  }, [updateState]);

  const dismissPreviousRule = useCallback(() => {
    const t = todayStr();
    updateState((prev) => ({ ...prev, dismissedRuleDate: t }));
  }, [updateState]);

  const addStateCheck = useCallback(
    (check: Omit<StateCheck, "id" | "localDate">) => {
      const entry: StateCheck = {
        ...check,
        id: uid("sc"),
        localDate: todayStr(),
      };
      updateState((prev) => ({
        ...prev,
        stateChecks: [entry, ...prev.stateChecks],
      }));
      return entry;
    },
    [updateState],
  );

  const updateActiveRegime = useCallback(
    (checkId: string, newRegime: MarketRegime) => {
      updateState((prev) => ({
        ...prev,
        stateChecks: prev.stateChecks.map((c) => {
          if (c.id !== checkId || c.regime === newRegime) return c;
          return {
            ...c,
            regime: newRegime,
            regimeHistory: [...c.regimeHistory, { regime: newRegime, at: new Date().toISOString() }],
          };
        }),
      }));
    },
    [updateState],
  );

  const signDailyPledge = useCallback(
    (maxLoss: string, maxTrades: string, ifThenRule: string) => {
      const today = todayStr();
      const pledge: DailyPledge = {
        id: uid("pl"),
        date: today,
        maxLoss,
        maxTrades,
        ifThenRule,
        signedAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        dailyPledges: [pledge, ...(prev.dailyPledges || []).filter((p) => p.date !== today)],
      }));
    },
    [updateState],
  );

  const addInterventionLog = useCallback(
    (
      log: Omit<InterventionLog, "id" | "localDate">,
      cooldownMinutes: number,
    ): { sameTriggerCountToday: number } => {
      const today = todayStr();
      const entry: InterventionLog = {
        ...log,
        id: uid("int"),
        localDate: today,
      };
      const existingSameToday = state.interventionLogs.filter(
        (l) => isRecordFromToday(l, today) && l.triggerId === log.triggerId,
      ).length;

      updateState((prev) => ({
        ...prev,
        interventionLogs: [entry, ...prev.interventionLogs],
        cooldownUntil:
          log.mode === "trader" && cooldownMinutes > 0
            ? new Date(Date.now() + cooldownMinutes * 60000).toISOString()
            : prev.cooldownUntil,
      }));

      return { sameTriggerCountToday: existingSameToday + 1 };
    },
    [state.interventionLogs, updateState],
  );

  const addDecisionAudit = useCallback(
    (audit: Omit<DecisionAudit, "id" | "localDate">) => {
      const entry: DecisionAudit = {
        ...audit,
        id: uid("aud"),
        localDate: todayStr(),
      };
      updateState((prev) => ({
        ...prev,
        decisionAudits: [entry, ...prev.decisionAudits],
      }));
    },
    [updateState],
  );

  const saveSessionSummary = useCallback(
    (summary: Omit<SessionSummary, "id" | "date">) => {
      const today = todayStr();
      const entry: SessionSummary = {
        ...summary,
        id: uid("sum"),
        date: today,
      };
      updateState((prev) => ({
        ...prev,
        sessionSummaries: [
          entry,
          ...prev.sessionSummaries.filter((s) => !(s.date === today && s.mode === summary.mode)),
        ],
      }));
    },
    [updateState],
  );

  const addThesis = useCallback(
    (thesis: Omit<InvestmentThesis, "id" | "createdAt" | "status" | "quarantineUntil" | "impulseHistory">) => {
      const entry: InvestmentThesis = {
        ...thesis,
        id: uid("th"),
        createdAt: new Date().toISOString(),
        status: "active",
        quarantineUntil: null,
        impulseHistory: [],
      };
      updateState((prev) => ({
        ...prev,
        investmentTheses: [entry, ...prev.investmentTheses],
      }));
    },
    [updateState],
  );

  const activateThesisQuarantine = useCallback(
    (thesisId: string, hours: number) => {
      const until = new Date(Date.now() + hours * 3600000).toISOString();
      updateState((prev) => ({
        ...prev,
        investmentTheses: prev.investmentTheses.map((t) =>
          t.id === thesisId
            ? {
                ...t,
                quarantineUntil: until,
                impulseHistory: [
                  ...t.impulseHistory,
                  {
                    timestamp: new Date().toISOString(),
                    actionRequested: "modify",
                    ruleBroken: false,
                    quarantineHoursApplied: hours,
                    savedFromImpulse: true,
                  },
                ],
              }
            : t,
        ),
      }));
    },
    [updateState],
  );

  const markThesisForReview = useCallback(
    (thesisId: string, brokenRuleId: string, evidence: string) => {
      updateState((prev) => ({
        ...prev,
        investmentTheses: prev.investmentTheses.map((t) =>
          t.id === thesisId
            ? {
                ...t,
                status: "review",
                invalidationRules: t.invalidationRules.map((r) =>
                  r.id === brokenRuleId ? { ...r, broken: true, evidence } : r,
                ),
                impulseHistory: [
                  ...t.impulseHistory,
                  {
                    timestamp: new Date().toISOString(),
                    actionRequested: "modify",
                    ruleBroken: true,
                    quarantineHoursApplied: 0,
                    savedFromImpulse: false,
                  },
                ],
              }
            : t,
        ),
      }));
    },
    [updateState],
  );

  const saveGoldenRules = useCallback(
    (rules: string[]) => {
      updateState((prev) => ({
        ...prev,
        userProfile: { ...prev.userProfile, goldenRules: rules },
      }));
    },
    [updateState],
  );

  const importJsonBackup = useCallback(
    (rawJson: string) => {
      const parsed = JSON.parse(rawJson);
      const merged = sanitizeAndMergeState(parsed);
      updateState(() => merged);
    },
    [updateState],
  );

  const loadSample = useCallback(() => {
    updateState((prev) => applySampleData(prev));
  }, [updateState]);

  const resetAllData = useCallback(() => {
    updateState(() => createEmptyState());
  }, [updateState]);

  // Derived selectors
  const today = todayStr();
  const getTodayCheck = useCallback(
    (mode: OperatingMode) => state.stateChecks.find((c) => c.mode === mode && isRecordFromToday(c, today)) || null,
    [state.stateChecks, today],
  );
  const getLatestCheck = useCallback(
    (mode: OperatingMode) => state.stateChecks.find((c) => c.mode === mode) || null,
    [state.stateChecks],
  );
  const todayPledge = (state.dailyPledges || []).find((p) => p.date === today) || null;
  const previousSessionRule =
    state.dismissedRuleDate === today
      ? null
      : (state.sessionSummaries || [])
          .filter((s) => s.mode === "trader" && s.date < today && s.ruleForTomorrow && s.ruleForTomorrow.trim())
          .sort((a, b) => b.date.localeCompare(a.date))[0] || null;

  return {
    state,
    activeMode,
    today,
    todayPledge,
    previousSessionRule,
    getTodayCheck,
    getLatestCheck,
    setMode,
    toggleAudio,
    clearCooldown,
    dismissPreviousRule,
    addStateCheck,
    updateActiveRegime,
    signDailyPledge,
    addInterventionLog,
    addDecisionAudit,
    saveSessionSummary,
    addThesis,
    activateThesisQuarantine,
    markThesisForReview,
    saveGoldenRules,
    importJsonBackup,
    loadSample,
    resetAllData,
  };
}
