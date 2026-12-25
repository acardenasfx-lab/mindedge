import { Loader2, Mic, Square } from "lucide-react";

interface VoiceBarProps {
  title: string;
  idleSubtitle: string;
  analyzingSubtitle: string;
  idleButtonLabel: string;
  isRecording: boolean;
  isAnalyzing: boolean;
  elapsed: number;
  onToggle: () => void;
}

export function VoiceBar({
  title,
  idleSubtitle,
  analyzingSubtitle,
  idleButtonLabel,
  isRecording,
  isAnalyzing,
  elapsed,
  onToggle,
}: VoiceBarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <div>
        <div className="text-[12px] font-medium text-[var(--text)]">{title}</div>
        <div className="text-[12px] text-[var(--muted)]">
          {isAnalyzing ? analyzingSubtitle : idleSubtitle}
        </div>
      </div>

      <button
        type="button"
        disabled={isAnalyzing}
        onClick={onToggle}
        className={`me-btn me-btn-sm font-medium ${
          isRecording
            ? "me-recording"
            : "border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text)]"
        }`}
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Analizando...
          </>
        ) : isRecording ? (
          <>
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            Detener (<span className="font-mono">{elapsed}s</span>)
          </>
        ) : (
          <>
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            {idleButtonLabel}
          </>
        )}
      </button>
    </div>
  );
}
