import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const LOGO_FILL = require('../../assets/CarLogix_Logo_fill.png');
const LOGO_ACCENT = require('../../assets/CarLogix_Logo_accent.png');

export interface BrandLogoProps {
  /** Width and height of the square logo container */
  size?: number;
  /** Optional custom accent (neon outline & car) color; defaults to active theme accent */
  accentColor?: string;
  /** Optional custom fill (inner hexagon) color; defaults to active theme deep accent */
  fillColor?: string;
  /** Optional background color behind the hexagon; defaults to '#1A1A1A' */
  backgroundColor?: string;
  /** Optional style overrides for the outer container */
  style?: StyleProp<ViewStyle>;
}

/**
 * Dynamic theme-aware CarLogix logo.
 * Composes two transparent white mask layers extracted from CarLogix_Logo.png
 * and tints them in real time to match the active color palette.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 80,
  accentColor,
  fillColor,
  backgroundColor = '#1A1A1A',
  style,
}) => {
  const { theme } = useTheme();
  const resolvedAccent = accentColor ?? theme.logoAccent;
  const resolvedFill = fillColor ?? theme.deepViolet;

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, backgroundColor },
        style,
      ]}
    >
      <Image
        source={LOGO_FILL}
        style={[
          styles.layer,
          { width: size, height: size, tintColor: resolvedFill },
        ]}
        resizeMode="contain"
      />
      <Image
        source={LOGO_ACCENT}
        style={[
          styles.layer,
          { width: size, height: size, tintColor: resolvedAccent },
        ]}
        resizeMode="contain"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
