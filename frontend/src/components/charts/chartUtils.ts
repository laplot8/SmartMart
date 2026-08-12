// Small shared geometry helpers used by LineChart and AreaChart so both
// build their SVG paths from the exact same point-scaling logic instead of
// two slightly-drifting copies.

export interface ChartDatum {
  label: string;
  value: number;
}

export interface ScaledPoint {
  x: number;
  y: number;
  value: number;
  label: string;
}

// Scales `data` into plot-space pixel coordinates. Baseline is always 0
// (every metric these charts render — revenue, order counts — is
// non-negative), matching AnimatedBarChart's own `Math.max(1, ...)` convention
// so a chart with a single non-zero value still renders sensibly instead of
// dividing by zero.
export const scaleToPoints = (data: ChartDatum[], width: number, height: number): ScaledPoint[] => {
  if (data.length === 0) return [];
  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const step = data.length > 1 ? width / (data.length - 1) : 0;
  return data.map((d, i) => ({
    x: data.length > 1 ? i * step : width / 2,
    y: height - (Math.max(0, d.value) / maxValue) * height,
    value: d.value,
    label: d.label,
  }));
};

export const buildLinePath = (points: ScaledPoint[]): string => {
  if (points.length === 0) return '';
  if (points.length === 1) return '';
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
};

// Closes the line path down to the zero baseline, for the area chart's fill.
export const buildAreaPath = (points: ScaledPoint[], height: number): string => {
  if (points.length < 2) return '';
  const line = buildLinePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(2)} ${height} L ${first.x.toFixed(2)} ${height} Z`;
};
