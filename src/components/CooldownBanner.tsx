import { useEffect, useState } from "react";

interface CooldownBannerProps {
  cooldownUntil: string | null;
  onClear: () => void;
}

export function CooldownBanner({ cooldownUntil, onClear }: CooldownBannerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cooldownUntil) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  if (!cooldownUntil) return null;
  const diff = new Date(cooldownUntil).getTime() - now;
  if (diff <= 0) return null;

  const mins = String(Math.floor(diff / 60000)).padStart(2, "0");
  const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");

  return (
    <div
      id="cooldown-banner"
      role="status"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-[rgba(248,113,113,0.3)] bg-[var(--red-bg)] px-5 py-2 text-center text-[13px] text-[var(--red)]"
    >
      <span>
        Pausa de enfriamiento activa. Aléjate de la ejecución:{" "}
        <strong className="font-mono" id="cooldown-timer">
          {mins}:{secs}
        </strong>
      </span>
      <button
        type="button"
        className="me-btn me-btn-ghost me-btn-sm !text-[var(--red)]"
        onClick={onClear}
      >
        Descartar
      </button>
    </div>
  );
}
