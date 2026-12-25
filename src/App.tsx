import { useEffect, useState } from "react";
import { AuditView } from "./components/AuditView";
import { CircuitBreakerModal } from "./components/CircuitBreakerModal";
import { CooldownBanner } from "./components/CooldownBanner";
import { Header } from "./components/Header";
import { MirrorView } from "./components/MirrorView";
import { Navigation } from "./components/Navigation";
import { RadarView } from "./components/RadarView";
import { RulesView } from "./components/RulesView";
import { VaultView } from "./components/VaultView";
import { RULES_ENGINE } from "./domain/rulesEngine";
import { useMindEdgeState } from "./hooks/useMindEdgeState";
import type { OperatingMode, TabId } from "./types/mindedge";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function App() {
  const {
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
  } = useMindEdgeState();

  const [currentTab, setCurrentTab] = useState<TabId>("radar");
  const [cbOpen, setCbOpen] = useState(false);
  const [fatigueAlert, setFatigueAlert] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleModeChange = (mode: OperatingMode) => {
    setMode(mode);
    if (mode === "trader" && currentTab === "vault") {
      setCurrentTab("radar");
    }
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <Header
        mode={activeMode}
        audioEnabled={state.userProfile.audioEnabled}
        canInstallPwa={Boolean(installPrompt)}
        onModeChange={handleModeChange}
        onOpenCircuitBreaker={() => setCbOpen(true)}
        onToggleAudio={toggleAudio}
        onInstallPwa={handleInstallPwa}
      />

      <CooldownBanner cooldownUntil={state.cooldownUntil} onClear={clearCooldown} />

      {fatigueAlert && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 border-b border-[rgba(251,191,36,0.35)] bg-[var(--amber-bg)] px-5 py-2.5 text-center text-[13px] text-[var(--amber)]"
        >
          <span>{fatigueAlert}</span>
          <button
            type="button"
            className="me-btn me-btn-ghost me-btn-sm !text-[var(--amber)]"
            onClick={() => setFatigueAlert(null)}
          >
            Entendido
          </button>
        </div>
      )}

      <Navigation activeTab={currentTab} mode={activeMode} onSelectTab={setCurrentTab} />

      <main className="mx-auto w-full max-w-[1020px] flex-1 px-5 pb-16 pt-7">
        {currentTab === "radar" && (
          <RadarView
            mode={activeMode}
            todayCheck={getTodayCheck(activeMode)}
            todayPledge={todayPledge}
            previousSessionRule={previousSessionRule}
            onDismissPreviousRule={dismissPreviousRule}
            onSaveCheck={addStateCheck}
            onUpdateActiveRegime={updateActiveRegime}
            onSignDailyPledge={signDailyPledge}
          />
        )}

        {currentTab === "audit" && (
          <AuditView
            mode={activeMode}
            today={today}
            todayCheck={getTodayCheck(activeMode)}
            decisionAudits={state.decisionAudits}
            interventionLogs={state.interventionLogs}
            sessionSummaries={state.sessionSummaries}
            onAddAudit={addDecisionAudit}
            onSaveSessionSummary={saveSessionSummary}
          />
        )}

        {currentTab === "vault" && activeMode === "investor" && (
          <VaultView
            theses={state.investmentTheses}
            latestInvestorCheck={getLatestCheck("investor")}
            onAddThesis={addThesis}
            onActivateQuarantine={activateThesisQuarantine}
            onMarkForReview={markThesisForReview}
          />
        )}

        {currentTab === "mirror" && <MirrorView state={state} mode={activeMode} />}

        {currentTab === "rules" && (
          <RulesView
            state={state}
            onSaveGoldenRules={saveGoldenRules}
            onImportJson={importJsonBackup}
            onLoadSampleData={loadSample}
            onResetAllData={resetAllData}
          />
        )}
      </main>

      <CircuitBreakerModal
        isOpen={cbOpen}
        mode={activeMode}
        audioEnabled={state.userProfile.audioEnabled}
        audioVolume={state.userProfile.audioVolume}
        todayCheck={getTodayCheck(activeMode)}
        todayTraderCheck={getTodayCheck("trader")}
        onClose={() => setCbOpen(false)}
        onUpdateActiveRegime={updateActiveRegime}
        onComplete={(log, cooldownMinutes, options) => {
          const { sameTriggerCountToday } = addInterventionLog(log, cooldownMinutes);
          if (sameTriggerCountToday >= RULES_ENGINE.circuitBreaker.maxSameTriggerPerSession) {
            setFatigueAlert(
              "Alerta de fatiga de decisión: has activado este mismo detonante 3 veces hoy. Sugerencia: cerrar sesión.",
            );
          }
          if (options.openVault) {
            setCurrentTab("vault");
          }
        }}
      />
    </div>
  );
}
