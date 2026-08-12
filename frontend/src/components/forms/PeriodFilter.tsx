import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import DatePicker from './DatePicker';

export type PeriodOption = 'week' | 'month' | 'year';

export interface PeriodFilterValue {
  mode: 'period' | 'custom';
  period?: PeriodOption;
  // YYYY-MM-DD, only set when mode === 'custom'.
  startDate?: string;
  endDate?: string;
}

interface PeriodFilterProps {
  // Which quick-period chips to offer, in order. Defaults to all three.
  periods?: PeriodOption[];
  value: PeriodFilterValue;
  onChange: (value: PeriodFilterValue) => void;
  // Mirrors the backend's cap (utils/analyticsService.MAX_CUSTOM_RANGE_DAYS).
  maxRangeDays?: number;
}

const PERIOD_LABELS: Record<PeriodOption, string> = { week: 'Week', month: 'Month', year: 'Year' };
const DEFAULT_PERIODS: PeriodOption[] = ['week', 'month', 'year'];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Reusable period control: a row of quick-period chips (week/month/year)
// plus a "Custom" chip that reveals a start/end DatePicker pair. Fully
// controlled — the caller owns `value` and re-fetches whenever it changes.
const PeriodFilter: React.FC<PeriodFilterProps> = ({
  periods = DEFAULT_PERIODS,
  value,
  onChange,
  maxRangeDays = 730,
}) => {
  const { colors } = useTheme();
  const [draftStart, setDraftStart] = useState(value.startDate ?? '');
  const [draftEnd, setDraftEnd] = useState(value.endDate ?? '');
  const [rangeError, setRangeError] = useState<string | null>(null);

  const isCustom = value.mode === 'custom';

  const applyCustomRange = (start: string, end: string) => {
    if (!start || !end) return;
    if (new Date(end) <= new Date(start)) {
      setRangeError('End date must be after start date.');
      return;
    }
    const rangeDays = (new Date(end).getTime() - new Date(start).getTime()) / MS_PER_DAY;
    if (rangeDays > maxRangeDays) {
      setRangeError(`Range can't exceed ${Math.round(maxRangeDays / 365)} years.`);
      return;
    }
    setRangeError(null);
    onChange({ mode: 'custom', startDate: start, endDate: end });
  };

  return (
    <View>
      <View style={styles.chipRow}>
        {periods.map((p) => {
          const selected = value.mode === 'period' && value.period === p;
          return (
            <TouchableOpacity
              key={p}
              style={[styles.chip, { borderColor: colors.border }, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => onChange({ mode: 'period', period: p })}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, { color: selected ? colors.primaryText : colors.textSecondary }]}>
                {PERIOD_LABELS[p]}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.chip, { borderColor: colors.border }, isCustom && { backgroundColor: colors.primary, borderColor: colors.primary }]}
          onPress={() => {
            if (!isCustom) {
              // Entering custom mode: seed a sensible default (last 30 days)
              // so the screen shows something the moment both pickers are
              // filled, rather than staying stuck on the old period's data.
              const end = todayStr();
              const start = new Date(Date.now() - 29 * MS_PER_DAY);
              const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
              setDraftStart(startStr);
              setDraftEnd(end);
              setRangeError(null);
              onChange({ mode: 'custom', startDate: startStr, endDate: end });
            }
          }}
          activeOpacity={0.7}
        >
          <Text style={[styles.chipText, { color: isCustom ? colors.primaryText : colors.textSecondary }]}>
            Custom
          </Text>
        </TouchableOpacity>
      </View>

      {isCustom && (
        <View style={styles.rangeRow}>
          <View style={styles.rangeField}>
            <DatePicker
              label="From"
              value={draftStart}
              maxDate={draftEnd || todayStr()}
              onChange={(d) => {
                setDraftStart(d);
                applyCustomRange(d, draftEnd);
              }}
            />
          </View>
          <View style={styles.rangeField}>
            <DatePicker
              label="To"
              value={draftEnd}
              minDate={draftStart}
              maxDate={todayStr()}
              onChange={(d) => {
                setDraftEnd(d);
                applyCustomRange(draftStart, d);
              }}
            />
          </View>
        </View>
      )}
      {rangeError ? (
        <Text style={[styles.errorText, { color: colors.danger }]}>{rangeError}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  rangeField: {
    flex: 1,
  },
  errorText: {
    fontSize: FONT_SIZE.sm,
    marginTop: SPACING.xs,
  },
});

export default PeriodFilter;
