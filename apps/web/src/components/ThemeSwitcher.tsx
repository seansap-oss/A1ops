export type ThemeMode = "light" | "dark" | "system";
export function ThemeSwitcher({
  theme,
  onChange,
}: {
  theme: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}) {
  return (
    <select
      aria-label="Color theme"
      value={theme}
      onChange={(e) => onChange(e.target.value as ThemeMode)}
    >
      <option value="light">Light</option>
      <option value="system">System</option>
      <option value="dark">Dark</option>
    </select>
  );
}
