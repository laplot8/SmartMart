

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screen: 16,
} as const;


export const SCREEN_PADDING = SPACING.lg;

export const RADIUS = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const FONT_SIZE = {
  xs: 11,
  sm: 12,
  md: 13,
  lg: 14,
  xl: 16,
  '2xl': 18,
  '3xl': 20,
  '4xl': 22,
  display: 25,
  hero: 28,
} as const;

export const FONT_WEIGHT = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const;

export const FONT_LINE_HEIGHT = {
  tight: 18,
  snug: 20,
  normal: 22,
  relaxed: 24,
} as const;



export const SEMANTIC = {
  success: '#22C55E',
  successBg: '#E8F5E9',
  successText: '#16A34A',
  danger: '#E74C3C',
  dangerBg: '#FDECEA',
  dangerText: '#E74C3C',
  warning: '#F39C12',
  warningBg: '#FFF8E1',
  warningText: '#D68910',
  star: '#F39C12',
  info: '#3B82F6',
  infoBg: '#EAF1FE',
  muted: '#888888',
} as const;

// Fixed-order categorical palette for multi-series charts (pie/donut
// legends, status/category breakdowns). Assign by index in this order —
// never cycle or reassign per-render, so a given slice/series keeps the
// same color across re-renders and filters. Colorblind-safe (Okabe-Ito
// derived): passes the dataviz-skill palette validator (lightness band,
// chroma floor, CVD adjacent-pair separation, normal-vision floor) against
// a light surface — see scripts/validate_palette.js in the dataviz skill.
// A category beyond this list should fold into "Other" (muted, below)
// rather than generating a new hue.
export const CHART_PALETTE = [
  '#0072B2', // blue
  '#E69F00', // amber
  '#009E73', // teal green
  '#D55E00', // vermillion
  '#CC79A7', // pink
  '#56B4E9', // sky blue
  '#8B5CF6', // violet
] as const;

// Color for an "Other"/overflow bucket — deliberately outside CHART_PALETTE
// so it never collides with a real category's assigned hue.
export const CHART_OTHER_COLOR = '#6B7280';

export const getCategoricalColor = (index: number): string =>
  CHART_PALETTE[index % CHART_PALETTE.length];


export const shadow = (level: 1 | 2 | 3 = 2) => {
  const presets = {
    1: { opacity: 0.04, radius: 4, height: 1, elevation: 1 },
    2: { opacity: 0.06, radius: 8, height: 2, elevation: 3 },
    3: { opacity: 0.1, radius: 12, height: 4, elevation: 6 },
  } as const;
  const p = presets[level];
  return {
    shadowColor: '#000',
    shadowOpacity: p.opacity,
    shadowRadius: p.radius,
    shadowOffset: { width: 0, height: p.height },
    elevation: p.elevation,
  };
};


export const cardSurface = (colors: any, extra?: object) => ({
  backgroundColor: colors.card,
  borderRadius: RADIUS.md,
  ...shadow(2),
  ...extra,
});


export const sectionTitleStyle = (colors: any, extra?: object) => ({
  fontSize: FONT_SIZE['2xl'],
  fontWeight: FONT_WEIGHT.bold,
  color: colors.text,
  marginBottom: SPACING.md,
  paddingHorizontal: SCREEN_PADDING,
  ...extra,
});


export const primaryButton = (colors: any, extra?: object) => ({
  backgroundColor: colors.primary,
  borderRadius: RADIUS.md,
  paddingVertical: SPACING.lg,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  ...shadow(3),
  ...extra,
});
