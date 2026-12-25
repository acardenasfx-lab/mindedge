import type { OperatingMode, TabId } from "../types/mindedge";

interface NavigationProps {
  activeTab: TabId;
  mode: OperatingMode;
  onSelectTab: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; investorOnly?: boolean }> = [
  { id: "radar", label: "Radar de Estado" },
  { id: "audit", label: "Auditoría 2×2" },
  { id: "vault", label: "Bóveda de Tesis", investorOnly: true },
  { id: "mirror", label: "El Espejo" },
  { id: "rules", label: "Reglas & Datos" },
];

export function Navigation({ activeTab, mode, onSelectTab }: NavigationProps) {
  return (
    <nav
      id="main-nav"
      aria-label="Secciones principales"
      className="flex gap-5 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg)] px-5"
    >
      {TABS.filter((tab) => !tab.investorOnly || mode === "investor").map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`nav-tab-${tab.id}`}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`cursor-pointer whitespace-nowrap border-0 border-b-2 bg-transparent px-1 py-3 text-[13px] transition-colors ${
              isActive
                ? "border-b-[var(--text)] font-medium text-[var(--text)]"
                : "border-b-transparent text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
