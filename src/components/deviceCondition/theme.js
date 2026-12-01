// Shared Device Condition module — IDENTICAL in the Customer, Partner and
// Employee apps (src/components/deviceCondition/). Edit it in one app, copy the
// folder to the other two. Self-contained: palette and text scaling are local
// so the three apps render the same sizes and colours.
import { Dimensions, PixelRatio } from 'react-native';

export const BRAND = {
  green: '#035C6C',
  red: '#F32C26',
  ink: '#111111',
  bg: '#F3F4F6',
  line: '#F3F4F6',
  yellow: '#FAA700',
  card: '#FFFFFF',
  muted: 'rgba(17,17,17,0.55)',
  body: 'rgba(17,17,17,0.80)',
  ring: 'rgba(17,17,17,0.25)',
  hairline: 'rgba(17,17,17,0.14)',
  inkSoft: 'rgba(17,17,17,0.06)',
  greenDeep: '#035C6C',
  greenSoft: 'rgba(3,92,108,0.10)',
  greenFaint: 'rgba(3,92,108,0.05)',
  greenLine: 'rgba(3,92,108,0.45)',
  divider: 'rgba(17,17,17,0.08)',
  redSoft: 'rgba(243,44,38,0.10)',
  yellowSoft: 'rgba(250,167,0,0.18)',
  yellowLine: 'rgba(250,167,0,0.45)',
  amberInk: '#9A6700',
};

export const cardShadow = {
  shadowColor: '#1C3053', shadowOpacity: 0.05, shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 }, elevation: 2,
};

// Same text scaling as the Customer app (375pt guideline, OS font scale capped at 1.2).
const { width, height } = Dimensions.get('window');
const fontScale = Math.min(Math.max(Math.min(width, height) / 375, 0.88), 1.12);
const osFontScale = PixelRatio.getFontScale() || 1;
const cappedOsScale = Math.min(osFontScale, 1.2);
const osCorrection = cappedOsScale / osFontScale;
export const rf = (size) => PixelRatio.roundToNearestPixel(size * fontScale * osCorrection);
export const rlh = (size) => PixelRatio.roundToNearestPixel(size * fontScale * cappedOsScale);
