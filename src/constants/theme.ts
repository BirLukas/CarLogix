export type AccentPaletteId = 'pink' | 'cyan' | 'emerald' | 'crimson' | 'amber';

export interface AccentPaletteMeta {
  id: AccentPaletteId;
  name: string;
  description: string;
  previewPrimary: string;
  previewSecondary: string;
}

export const ACCENT_PALETTES: AccentPaletteMeta[] = [
  {
    id: 'pink',
    name: 'Fialová & Růžová',
    description: 'Výchozí neonový styl CarLogix',
    previewPrimary: '#FF018F',
    previewSecondary: '#2A0C62',
  },
  {
    id: 'cyan',
    name: 'Modrá & Azurová',
    description: 'Elektrická azurová s hlubokou modrou',
    previewPrimary: '#00D4FF',
    previewSecondary: '#0A2463',
  },
  {
    id: 'emerald',
    name: 'Zelená & Limetková',
    description: 'Smaragdová s neonovou zelenou',
    previewPrimary: '#22F57A',
    previewSecondary: '#063C2A',
  },
  {
    id: 'crimson',
    name: 'Červená & Oranžová',
    description: 'Závodní červeno-oranžový akcent',
    previewPrimary: '#FF4D2E',
    previewSecondary: '#52101A',
  },
  {
    id: 'amber',
    name: 'Zlatá & Jantarová',
    description: 'Teplý zlatý a bronzový neon',
    previewPrimary: '#FFB800',
    previewSecondary: '#4A2B05',
  },
];

export interface ColorTheme {
  background: string;
  surface: string;
  card: string;
  cardElevated: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentHover: string;
  logoAccent: string;
  accentRgb: string;
  deepRgb: string;
  accentSoft: string;
  accentBorder: string;
  border: string;
  cardBorder: string;
  inputBg: string;
  tabBarBg: string;
  /** Semantic alias for active primary accent (kept for backward compatibility) */
  neonPink: string;
  /** Semantic alias for active deep secondary accent (kept for backward compatibility) */
  deepViolet: string;
  violetGlow: string;
  pinkGlow: string;
  ambientGlowPrimary: string;
  ambientGlowSecondary: string;
  badgeBg: string;
  badgeBorder: string;
  cardSurface: string;
  shadowColor: string;
  shadowOpacity: number;
  success: string;
  warning: string;
  danger: string;
}

interface PaletteSpec {
  lightAccent: string;
  lightAccentHover: string;
  lightAccentRgb: string;
  lightSecondaryGlowRgb: string;
  darkAccent: string;
  darkAccentHover: string;
  darkAccentRgb: string;
  logoAccent: string;
  deep: string;
  deepRgb: string;
  darkSurface: string;
  darkCard: string;
  darkCardElevated: string;
  darkBorder: string;
  darkInputBg: string;
  darkTabBarBg: string;
}

const PALETTE_SPECS: Record<AccentPaletteId, PaletteSpec> = {
  pink: {
    lightAccent: '#FF018F',
    lightAccentHover: '#E0007D',
    lightAccentRgb: '255, 1, 143',
    lightSecondaryGlowRgb: '99, 102, 241',
    darkAccent: '#FF018F',
    darkAccentHover: '#FF1B9B',
    darkAccentRgb: '255, 1, 143',
    logoAccent: '#FF018F',
    deep: '#2A0C62',
    deepRgb: '42, 12, 98',
    darkSurface: '#181622',
    darkCard: '#16151F',
    darkCardElevated: '#1F1D2B',
    darkBorder: '#2C2242',
    darkInputBg: '#121118',
    darkTabBarBg: '#160633',
  },
  cyan: {
    lightAccent: '#0284C7',
    lightAccentHover: '#0369A1',
    lightAccentRgb: '2, 132, 199',
    lightSecondaryGlowRgb: '14, 165, 233',
    darkAccent: '#00C2FF',
    darkAccentHover: '#38D6FF',
    darkAccentRgb: '0, 194, 255',
    logoAccent: '#00D4FF',
    deep: '#0A2463',
    deepRgb: '10, 36, 99',
    darkSurface: '#121926',
    darkCard: '#111722',
    darkCardElevated: '#182233',
    darkBorder: '#1E3256',
    darkInputBg: '#0D121B',
    darkTabBarBg: '#071633',
  },
  emerald: {
    lightAccent: '#059669',
    lightAccentHover: '#047857',
    lightAccentRgb: '5, 150, 105',
    lightSecondaryGlowRgb: '16, 185, 129',
    darkAccent: '#12E67C',
    darkAccentHover: '#3BF295',
    darkAccentRgb: '18, 230, 124',
    logoAccent: '#22F57A',
    deep: '#063C2A',
    deepRgb: '6, 60, 42',
    darkSurface: '#111E1A',
    darkCard: '#101B17',
    darkCardElevated: '#172721',
    darkBorder: '#1A3D30',
    darkInputBg: '#0C1411',
    darkTabBarBg: '#05241A',
  },
  crimson: {
    lightAccent: '#DC2626',
    lightAccentHover: '#B91C1C',
    lightAccentRgb: '220, 38, 38',
    lightSecondaryGlowRgb: '249, 115, 22',
    darkAccent: '#FF4D2E',
    darkAccentHover: '#FF6B52',
    darkAccentRgb: '255, 77, 46',
    logoAccent: '#FF4D2E',
    deep: '#52101A',
    deepRgb: '82, 16, 26',
    darkSurface: '#1F1517',
    darkCard: '#1B1315',
    darkCardElevated: '#271A1D',
    darkBorder: '#472127',
    darkInputBg: '#140E0F',
    darkTabBarBg: '#2B080E',
  },
  amber: {
    lightAccent: '#D97706',
    lightAccentHover: '#B45309',
    lightAccentRgb: '217, 119, 6',
    lightSecondaryGlowRgb: '245, 158, 11',
    darkAccent: '#F5A600',
    darkAccentHover: '#FFBE33',
    darkAccentRgb: '245, 166, 0',
    logoAccent: '#FFB800',
    deep: '#4A2B05',
    deepRgb: '74, 43, 5',
    darkSurface: '#1E1A14',
    darkCard: '#1A1712',
    darkCardElevated: '#262119',
    darkBorder: '#45341A',
    darkInputBg: '#14120E',
    darkTabBarBg: '#261704',
  },
};

export function createColorTheme(
  scheme: 'light' | 'dark',
  paletteId: AccentPaletteId = 'pink'
): ColorTheme {
  const spec = PALETTE_SPECS[paletteId] ?? PALETTE_SPECS.pink;

  if (scheme === 'light') {
    return {
      background: '#F8FAFC',
      surface: '#FFFFFF',
      card: '#FFFFFF',
      cardElevated: '#FFFFFF',
      textPrimary: '#0F172A',
      textSecondary: '#64748B',
      accent: spec.lightAccent,
      accentHover: spec.lightAccentHover,
      logoAccent: spec.logoAccent,
      accentRgb: spec.lightAccentRgb,
      deepRgb: spec.deepRgb,
      accentSoft: `rgba(${spec.lightAccentRgb}, 0.12)`,
      accentBorder: `rgba(${spec.lightAccentRgb}, 0.3)`,
      border: '#E2E8F0',
      cardBorder: '#E2E8F0',
      inputBg: '#F1F5F9',
      tabBarBg: '#FFFFFF',
      neonPink: spec.lightAccent,
      deepViolet: spec.deep,
      violetGlow: `rgba(${spec.deepRgb}, 0.08)`,
      pinkGlow: `rgba(${spec.lightAccentRgb}, 0.12)`,
      ambientGlowPrimary: `rgba(${spec.lightAccentRgb}, 0.07)`,
      ambientGlowSecondary: `rgba(${spec.lightSecondaryGlowRgb}, 0.07)`,
      badgeBg: `rgba(${spec.lightAccentRgb}, 0.08)`,
      badgeBorder: `rgba(${spec.lightAccentRgb}, 0.25)`,
      cardSurface: '#FFFFFF',
      shadowColor: '#64748B',
      shadowOpacity: 0.08,
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
    };
  }

  return {
    background: '#1A1A1A',
    surface: spec.darkSurface,
    card: spec.darkCard,
    cardElevated: spec.darkCardElevated,
    textPrimary: '#FFFFFF',
    textSecondary: '#9CA3AF',
    accent: spec.darkAccent,
    accentHover: spec.darkAccentHover,
    logoAccent: spec.logoAccent,
    accentRgb: spec.darkAccentRgb,
    deepRgb: spec.deepRgb,
    accentSoft: `rgba(${spec.darkAccentRgb}, 0.16)`,
    accentBorder: `rgba(${spec.darkAccentRgb}, 0.35)`,
    border: spec.darkBorder,
    cardBorder: spec.darkBorder,
    inputBg: spec.darkInputBg,
    tabBarBg: spec.darkTabBarBg,
    neonPink: spec.darkAccent,
    deepViolet: spec.deep,
    violetGlow: `rgba(${spec.deepRgb}, 0.6)`,
    pinkGlow: `rgba(${spec.darkAccentRgb}, 0.45)`,
    ambientGlowPrimary: `rgba(${spec.deepRgb}, 0.5)`,
    ambientGlowSecondary: `rgba(${spec.darkAccentRgb}, 0.14)`,
    badgeBg: `rgba(${spec.deepRgb}, 0.7)`,
    badgeBorder: `rgba(${spec.darkAccentRgb}, 0.35)`,
    cardSurface: spec.darkCard,
    shadowColor: spec.deep,
    shadowOpacity: 0.5,
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
  };
}

/** Default Pink/Violet theme presets (kept for backward compatibility) */
export const Colors = {
  light: createColorTheme('light', 'pink'),
  dark: createColorTheme('dark', 'pink'),
};
