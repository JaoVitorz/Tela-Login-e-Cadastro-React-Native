import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { darkColors, lightColors, type AppColors } from './colors';

const preferenceKey = 'petjoyful.theme';
type ThemeMode = 'light' | 'dark';

const AppThemeContext = createContext<{ mode: ThemeMode; setMode: (mode: ThemeMode) => void }>({
  mode: 'light',
  setMode: () => {},
});

function readWebPreference(): ThemeMode {
  try {
    return localStorage.getItem(preferenceKey) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(() =>
    Platform.OS === 'web' ? readWebPreference() : 'light',
  );
  const [ready, setReady] = useState(Platform.OS === 'web');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void SecureStore.getItemAsync(preferenceKey)
      .then((saved) => { if (active && saved === 'dark') setMode('dark'); })
      .catch(() => {})
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') document.documentElement.style.colorScheme = mode;
      try {
        localStorage.setItem(preferenceKey, mode);
      } catch {}
    } else {
      void SecureStore.setItemAsync(preferenceKey, mode).catch(() => {});
    }
  }, [mode, ready]);

  if (!ready) return null;
  return <AppThemeContext.Provider value={{ mode, setMode }}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(AppThemeContext);
}

export function useColors() {
  return useAppTheme().mode === 'dark' ? darkColors : lightColors;
}

export function defineStyles<T>(factory: (colors: AppColors) => T) {
  const light = factory(lightColors);
  const dark = factory(darkColors);
  return function useStyles() {
    return useAppTheme().mode === 'dark' ? dark : light;
  };
}
