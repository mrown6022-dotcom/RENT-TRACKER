import { Moon, Sun } from 'lucide-react';
import type { Theme } from '../../app/theme-context';
import { useTheme } from '../../hooks/useTheme';

const themeIcons = {
  light: Sun,
  dark: Moon,
} as const;

const nextThemeByTheme: Record<Exclude<Theme, 'system'>, Exclude<Theme, 'system'>> = {
  light: 'dark',
  dark: 'light',
};

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const currentTheme = theme === 'system' ? 'light' : theme;
  const ThemeIcon = themeIcons[currentTheme];
  const nextTheme = nextThemeByTheme[currentTheme];

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${className}`}
      aria-label={`Switch theme (current: ${currentTheme})`}
      title={`Theme: ${currentTheme} - switch to ${nextTheme}`}
    >
      <ThemeIcon className="size-5" aria-hidden="true" />
    </button>
  );
}
