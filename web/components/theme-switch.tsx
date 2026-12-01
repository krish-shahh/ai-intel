'use client';

import { IconMoon, IconSun, IconSunset2 } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const THEMES = [
  { value: 'light', label: 'Light', Icon: IconSun },
  { value: 'warm', label: 'Night shift', Icon: IconSunset2 },
  { value: 'dark', label: 'Dark', Icon: IconMoon },
] as const;

type Theme = (typeof THEMES)[number]['value'];

// The inline script in layout.tsx sets data-theme before first paint; this only changes it.
export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme) || 'light');
  }, []);

  function choose(value: string) {
    if (!value) return;
    document.documentElement.dataset.theme = value;
    try { localStorage.setItem('theme', value); } catch { /* private mode */ }
    setTheme(value as Theme);
  }

  return (
    <ToggleGroup type="single" size="sm" value={theme ?? ''} onValueChange={choose} aria-label="Color theme">
      {THEMES.map(({ value, label, Icon }) => (
        <ToggleGroupItem key={value} value={value} aria-label={label} title={label}><Icon className="size-4" /></ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
