import React from "react";

export type ThemeMode = "black" | "dark" | "light";

interface ThemeSwitcherProps {
  theme: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}

const MODES: { id: ThemeMode; label: string }[] = [
  { id: "black", label: "Black" },
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  onChange,
  compact = false,
}) => {
  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center rounded-md border border-subtle bg-surface p-0.5"
    >
      {MODES.map((m) => {
        const active = theme === m.id;
        return (
          <button
            key={m.id} aria-label={m.label} title={m.label} aria-pressed={active}
            type="button"
            onClick={() => onChange(m.id)}
            className={`px-2 py-1 text-[11px] font-medium rounded-[4px] transition-colors ${
              active
                ? "bg-elevated text-primary border border-subtle"
                : "text-secondary hover:text-primary border border-transparent"
            }`}
          >
            {compact ? m.label[0] : m.label}
          </button>
        );
      })}
    </div>
  );
};
