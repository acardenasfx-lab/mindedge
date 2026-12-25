import { useEffect, useRef, useState } from "react";
import {
  clearApiKey,
  downloadBackupJson,
  getEffectiveApiKey,
  getStoredApiKey,
  getStoredModel,
  saveApiKey,
  saveModel,
} from "../services/storage";
import type { GeminiModelId, MindEdgeState } from "../types/mindedge";

interface RulesViewProps {
  state: MindEdgeState;
  onSaveGoldenRules: (rules: string[]) => void;
  onImportJson: (raw: string) => void;
  onLoadSampleData: () => void;
  onResetAllData: () => void;
}

export function RulesView({
  state,
  onSaveGoldenRules,
  onImportJson,
  onLoadSampleData,
  onResetAllData,
}: RulesViewProps) {
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredApiKey());
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState<GeminiModelId>(() => getStoredModel());
  const [aiStatus, setAiStatus] = useState(() => getEffectiveApiKey());
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  const [rulesText, setRulesText] = useState(() => state.userProfile.goldenRules.join("\n"));
  const [rulesSaved, setRulesSaved] = useState(false);

  const [dataFeedback, setDataFeedback] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRulesText(state.userProfile.goldenRules.join("\n"));
  }, [state.userProfile.goldenRules]);

  const handleSaveAi = () => {
    saveApiKey(apiKeyInput);
    saveModel(model);
    setAiStatus(getEffectiveApiKey());
    setAiMessage("Configuración de IA guardada localmente (aislada de respaldos JSON).");
    window.setTimeout(() => setAiMessage(null), 3500);
  };

  const handleClearKey = () => {
    clearApiKey();
    setApiKeyInput("");
    setAiStatus(getEffectiveApiKey());
    setAiMessage("Clave local eliminada.");
    window.setTimeout(() => setAiMessage(null), 3000);
  };

  const handleSaveRules = () => {
    const cleaned = rulesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveGoldenRules(cleaned);
    setRulesSaved(true);
    window.setTimeout(() => setRulesSaved(false), 3000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = typeof ev.target?.result === "string" ? ev.target.result : "";
        onImportJson(text);
        setDataFeedback({ tone: "green", text: "Respaldo importado correctamente." });
      } catch {
        setDataFeedback({ tone: "red", text: "Archivo JSON inválido o dañado." });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleSample = () => {
    onLoadSampleData();
    setDataFeedback({
      tone: "green",
      text: "Datos de ejemplo cargados (incluye 3 días de historial, nota de voz y regla de ayer).",
    });
  };

  const handleReset = () => {
    onResetAllData();
    setConfirmReset(false);
    setDataFeedback({ tone: "green", text: "Historial local restablecido." });
  };

  return (
    <section id="tab-rules" aria-label="Reglas y Datos">
      <div className="mb-5 border-l-2 border-[var(--border-strong)] pl-3.5">
        <h2 className="font-serif text-[24px] leading-snug text-[var(--text)]">
          Reglas de Oro, IA y Respaldo
        </h2>
        <p className="mt-0.5 text-[var(--muted)]">
          Tus datos viven exclusivamente en este navegador. Exporta respaldos periódicamente.
        </p>
      </div>

      {/* Gemini BYOK Card */}
      <div className="me-card mb-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-[17px] text-[var(--text)]">
            Módulo de Voz IA (Gemini API — BYOK)
          </span>
          <span
            className={`me-badge ${
              aiStatus.source === "local"
                ? "me-badge-green"
                : aiStatus.source === "env"
                  ? "me-badge-blue"
                  : "me-badge-muted"
            }`}
          >
            {aiStatus.source === "local"
              ? "Configurada (local)"
              : aiStatus.source === "env"
                ? "Activa vía .env"
                : "Sin configurar"}
          </span>
        </div>

        <p className="mb-4 text-[12px] text-[var(--muted)]">
          Tu API Key se guarda de forma aislada en este navegador (o vía{" "}
          <code className="font-mono text-[var(--text)]">.env</code> en Vite / AI Studio) y{" "}
          <strong className="text-[var(--text)]">se excluye automáticamente</strong> al exportar
          respaldos JSON.
        </p>

        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="gemini-key-input" className="me-label">
              Gemini API Key (BYOK)
            </label>
            <div className="flex gap-2">
              <input
                id="gemini-key-input"
                type={showKey ? "text" : "password"}
                placeholder="AIzaSy..."
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                autoComplete="off"
                className="flex-1"
              />
              <button
                type="button"
                className="me-btn me-btn-sm"
                onClick={() => setShowKey((s) => !s)}
              >
                {showKey ? "Ocultar" : "Ver"}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="gemini-model-select" className="me-label">
              Modelo Multimodal
            </label>
            <select
              id="gemini-model-select"
              value={model}
              onChange={(e) => setModel(e.target.value as GeminiModelId)}
            >
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Recomendado)</option>
              <option value="gemini-3.6-flash">gemini-3.6-flash</option>
              <option value="gemini-3.8-flash">gemini-3.8-flash</option>
            </select>
          </div>
        </div>

        {aiMessage && (
          <div
            role="status"
            className="mb-3 rounded-[6px] border border-[rgba(52,211,153,0.35)] bg-[var(--green-bg)] px-3 py-2 text-[12px] text-[var(--green)]"
          >
            {aiMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" className="me-btn me-btn-primary me-btn-sm" onClick={handleSaveAi}>
            Guardar configuración IA
          </button>
          {getStoredApiKey().length > 0 && (
            <button type="button" className="me-btn me-btn-danger me-btn-sm" onClick={handleClearKey}>
              Eliminar clave local
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Golden Rules */}
        <div className="me-card">
          <span className="font-serif text-[17px] text-[var(--text)]">Tus Reglas de Oro</span>
          <textarea
            id="golden-rules-ta"
            className="mt-3 !min-h-[140px]"
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
          />
          {rulesSaved && (
            <div className="mt-2 text-[12px] text-[var(--green)]">Reglas guardadas.</div>
          )}
          <button type="button" className="me-btn me-btn-primary mt-3" onClick={handleSaveRules}>
            Guardar Reglas
          </button>
        </div>

        {/* JSON Backup Management */}
        <div className="me-card">
          <span className="font-serif text-[17px] text-[var(--text)]">Gestión de Datos (JSON)</span>
          <p className="mb-4 mt-1.5 text-[12px] text-[var(--muted)]">
            Última actualización:{" "}
            <span className="font-mono text-[var(--text)]">
              {new Date(state.lastUpdated).toLocaleString()}
            </span>
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleFileChange}
          />

          <div className="mb-3 flex flex-wrap gap-2">
            <button type="button" className="me-btn" onClick={() => downloadBackupJson(state)}>
              Exportar JSON
            </button>
            <button
              type="button"
              className="me-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Importar JSON
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button id="btn-load-sample" type="button" className="me-btn me-btn-sm" onClick={handleSample}>
              Cargar datos de ejemplo
            </button>
            {!confirmReset ? (
              <button
                type="button"
                className="me-btn me-btn-danger me-btn-sm"
                onClick={() => setConfirmReset(true)}
              >
                Borrar todo
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="me-btn me-btn-danger me-btn-sm"
                  onClick={handleReset}
                >
                  Confirmar borrado
                </button>
                <button
                  type="button"
                  className="me-btn me-btn-sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          {dataFeedback && (
            <div
              role="status"
              className={`mt-3 rounded-[6px] border px-3 py-2 text-[12px] ${
                dataFeedback.tone === "green"
                  ? "border-[rgba(52,211,153,0.35)] bg-[var(--green-bg)] text-[var(--green)]"
                  : "border-[rgba(248,113,113,0.35)] bg-[var(--red-bg)] text-[var(--red)]"
              }`}
            >
              {dataFeedback.text}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
