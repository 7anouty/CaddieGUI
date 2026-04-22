import { C } from '@/src/theme';
import React, { createContext, ReactNode, useContext, useMemo, useState } from 'react';

const DARK = {
  brand: C.brand,
  brandDeep: C.brandDeep,
  accent: C.dark.accent,
  gold: C.gold,
  danger: C.danger,
  brandSoft: C.dark.brandSoft,
  bg: require('@/assets/images/DM.png'),
  screen: C.dark.screen,
  card: C.dark.card,
  cardSolid: C.dark.card,
  surfaceElevated: C.dark.surfaceElevated,
  glass: C.dark.glass,
  glassDeep: C.dark.glassDeep,
  cardGradient: C.dark.cardGradient,
  mutedSubtle: C.dark.mutedSubtle,
  goldSoft: C.dark.goldSoft,
  dangerSoft: C.dark.dangerSoft,
  border: C.dark.border,
  input: C.dark.input,
  outline: C.brand,
  ink: C.dark.ink,
  muted: C.dark.muted,
  status: 'light-content' as const,
};

const LIGHT = {
  brand: C.brand,
  brandDeep: C.brandDeep,
  accent: C.light.accent,
  gold: C.gold,
  danger: C.danger,
  brandSoft: C.light.brandSoft,
  bg: require('@/assets/images/LM.png'),
  screen: C.light.screen,
  card: C.light.card,
  cardSolid: C.light.card,
  surfaceElevated: C.light.card,
  glass: C.light.glass,
  glassDeep: C.light.glassDeep,
  cardGradient: C.light.cardGradient,
  mutedSubtle: C.light.mutedSubtle,
  goldSoft: C.light.goldSoft,
  dangerSoft: C.light.dangerSoft,
  border: C.light.border,
  input: C.light.card,
  outline: C.brand,
  ink: C.light.ink,
  muted: C.light.muted,
  status: 'dark-content' as const,
};

type Theme = typeof DARK | typeof LIGHT;

type ThemeContextType = {
  isDark: boolean;
  toggle: () => void;
  theme: Theme;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true);
  const toggle = () => setIsDark((v) => !v);
  const theme = isDark ? DARK : LIGHT;

  const value = useMemo(() => ({
    isDark,
    toggle,
    theme
  }), [isDark, theme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export type { Theme };
