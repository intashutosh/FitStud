export const colors = {
  // Pure OLED black + neutral charcoal surfaces
  background: '#000000',
  surface: '#161618',
  surfaceElevated: '#1E1E20',
  surfaceSubtle: '#262628',
  surfaceTabBar: '#121212',
  surfacePrimary: 'rgba(248, 203, 70, 0.14)',
  surfaceBlue: '#2A2310', // kept so existing imports don't break; migrate to surfacePrimary

  // Blinkit Gold accent
  primary: '#F8CB46',
  primaryPressed: '#E0B432',
  primaryMuted: '#7A641F',
  onPrimary: '#0B0B0D', // use for text/icons placed on solid primary buttons

  // Text
  text: '#FFFFFF',
  textSecondary: '#8E8E93',
  textMuted: '#636366',

  // Borders
  border: '#2C2C2E',
  borderStrong: '#3A3A3C',
  borderSubtle: '#1C1C1E',

  // Semantic colors (tuned not to clash with gold)
  success: '#3FC24B',
  successSurface: '#2B4220',
  warning: '#FF8A00', // shifted to true orange so it stays distinct from Blinkit Gold
  danger: '#FF5C5C',

  white: '#FFFFFF',
  black: '#000000',
} as const;