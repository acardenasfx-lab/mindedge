import { Download, Volume2, VolumeX, Zap } from "lucide-react";
import type { OperatingMode } from "../types/mindedge";

interface HeaderProps {
  mode: OperatingMode;
  audioEnabled: boolean;
  canInstallPwa: boolean;
  onModeChange: (mode: OperatingMode) => void;
  onOpenCircuitBreaker: () => void;
  onToggleAudio: () => void;
  onInstallPwa: () => void;
}

export function Header({
  mode,
  audioEnabled,
  canInstallPwa,
  onModeChange,
  onOpenCircuitBreaker,
  onToggleAudio,
  onInstallPwa,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex flex-col gap-2.5 border-b border-[var(--border)] bg-[#0b0c0eeb] px-4 py-3 backdrop-blur-md sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-serif text-[20px] leading-none text-[var(--text)]">MindEdge</h1>
          <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
            Calibración Cognitiva
          </span>
        </div>

        <button
          type="button"
          className="me-btn me-btn-ghost me-btn-sm sm:hidden"
          onClick={onToggleAudio}
          title={audioEnabled ? "Silenciar tonos de respiración" : "Activar tonos de respiración"}
          aria-label={audioEnabled ? "Audio de respiración activado" : "Audio de respiración desactivado"}
        >
          {audioEnabled ? <Volume2 className="h-4 w-4 text-[var(--text)]" /> : <VolumeX className="h-4 w-4 text-[var(--muted)]" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-2.5">
        <div
          className="inline-flex rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-[2px]"
          role="group"
          aria-label="Modo operativo"
        >
          <button
            id="btn-mode-trader"
            type="button"
            onClick={() => onModeChange("trader")}
            className={`cursor-pointer rounded-[4px] border-0 px-3 py-1.5 text-[12px] font-medium transition-colors ${
              mode === "trader"
                ? "bg-[var(--surface-2)] text-[var(--text)] shadow-sm"
                : "bg-transparent text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Modo Trader
          </button>
          <button
            id="btn-mode-investor"
            type="button"
            onClick={() => onModeChange("investor")}
            className={`cursor-pointer rounded-[4px] border-0 px-3 py-1.5 text-[12px] font-medium transition-colors ${
              mode === "investor"
                ? "bg-[var(--surface-2)] text-[var(--text)] shadow-sm"
                : "bg-transparent text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Modo Inversor
          </button>
        </div>

        <button
          id="btn-open-cb"
          type="button"
          className="me-btn me-btn-danger"
          onClick={onOpenCircuitBreaker}
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          Cortacircuitos
        </button>

        {canInstallPwa && (
          <button
            id="btn-install-pwa"
            type="button"
            className="me-btn me-btn-sm"
            onClick={onInstallPwa}
            title="Instalar MindEdge como aplicación local (PWA)"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Instalar App
          </button>
        )}

        <button
          id="btn-audio"
          type="button"
          className="me-btn me-btn-ghost me-btn-sm hidden sm:inline-flex"
          onClick={onToggleAudio}
          title={audioEnabled ? "Silenciar tonos de respiración" : "Activar tonos de respiración"}
          aria-label={audioEnabled ? "Audio de respiración activado" : "Audio de respiración desactivado"}
        >
          {audioEnabled ? <Volume2 className="h-4 w-4 text-[var(--text)]" /> : <VolumeX className="h-4 w-4 text-[var(--muted)]" />}
        </button>
      </div>
    </header>
  );
}
