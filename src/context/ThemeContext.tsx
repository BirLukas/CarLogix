import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme as useSystemColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACCENT_PALETTES,
  AccentPaletteId,
  ColorTheme,
  createColorTheme,
} from '../constants/theme';

export type ThemePreference = 'system' | 'dark' | 'light';

interface ThemeContextType {
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => Promise<void>;
  accentPalette: AccentPaletteId;
  setAccentPalette: (palette: AccentPaletteId) => Promise<void>;
  colorScheme: 'light' | 'dark';
  isDark: boolean;
  theme: ColorTheme;
}

const THEME_STORAGE_KEY = '@carlogix_theme_preference';
const ACCENT_STORAGE_KEY = '@carlogix_accent_palette';

const VALID_PALETTES = new Set<AccentPaletteId>(ACCENT_PALETTES.map((p) => p.id));

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useSystemColorScheme();
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [accentPalette, setAccentPaletteState] = useState<AccentPaletteId>('pink');

  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const [savedTheme, savedAccent] = await Promise.all([
          AsyncStorage.getItem(THEME_STORAGE_KEY),
          AsyncStorage.getItem(ACCENT_STORAGE_KEY),
        ]);

        if (savedTheme === 'system' || savedTheme === 'dark' || savedTheme === 'light') {
          setThemePreferenceState(savedTheme);
          try {
            if (typeof Appearance?.setColorScheme === 'function') {
              Appearance.setColorScheme(savedTheme === 'system' ? 'unspecified' : savedTheme);
            }
          } catch {
            // Ignore on platforms where Appearance.setColorScheme is not supported
          }
        }

        if (savedAccent && VALID_PALETTES.has(savedAccent as AccentPaletteId)) {
          setAccentPaletteState(savedAccent as AccentPaletteId);
        }
      } catch (e) {
        console.warn('Error loading theme preference:', e);
      }
    };
    loadSavedTheme();
  }, []);

  const setThemePreference = async (preference: ThemePreference) => {
    setThemePreferenceState(preference);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch (e) {
      console.warn('Error saving theme preference:', e);
    }
    try {
      if (typeof Appearance?.setColorScheme === 'function') {
        Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
      }
    } catch {
      // Ignore on platforms where Appearance.setColorScheme is not supported
    }
  };

  const setAccentPalette = async (palette: AccentPaletteId) => {
    if (!VALID_PALETTES.has(palette)) return;
    setAccentPaletteState(palette);
    try {
      await AsyncStorage.setItem(ACCENT_STORAGE_KEY, palette);
    } catch (e) {
      console.warn('Error saving accent palette:', e);
    }
  };

  const resolvedScheme: 'light' | 'dark' =
    themePreference === 'system'
      ? systemColorScheme === 'light'
        ? 'light'
        : 'dark'
      : themePreference;

  const isDark = resolvedScheme === 'dark';
  const theme = useMemo(
    () => createColorTheme(resolvedScheme, accentPalette),
    [resolvedScheme, accentPalette]
  );

  return (
    <ThemeContext.Provider
      value={{
        themePreference,
        setThemePreference,
        accentPalette,
        setAccentPalette,
        colorScheme: resolvedScheme,
        isDark,
        theme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

/**
 * Drop-in replacement for React Native's useColorScheme that respects user's manual override
 */
export const useAppColorScheme = (): 'light' | 'dark' => {
  const context = useContext(ThemeContext);
  const systemColorScheme = useSystemColorScheme();
  if (context) {
    return context.colorScheme;
  }
  return systemColorScheme === 'light' ? 'light' : 'dark';
};
