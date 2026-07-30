import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ModalSheet from '../layouts/ModalSheet';
import { ModalScrollView } from '../layouts/ModalScrollViews';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../app/theme/design';
import {
  SearchFilters,
  EMPTY_FILTERS,
  PRICE_RANGES,
  SORT_OPTIONS,
  RATING_OPTIONS,
  countActive,
  applyFilters,
} from '../forms/SearchFilters';

interface FiltersModalProps {
  visible: boolean;
  onClose: () => void;
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  brands: string[];
  products: any[];
  query: string;
}

const FiltersModal = ({
  visible,
  onClose,
  filters,
  onChange,
  brands,
  products,
  query,
}: FiltersModalProps) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const toggleArray = (key: 'brands' | 'priceRanges', value: string) =>
    onChange({
      ...filters,
      [key]: filters[key].includes(value)
        ? filters[key].filter(v => v !== value)
        : [...filters[key], value],
    });

  const setSort = (value: string) => onChange({ ...filters, sort: value });
  const setRating = (value: number) => onChange({ ...filters, minRating: value });

  const activeCount = countActive(filters);
  const resultCount = applyFilters(products, filters, query).length;

  const handleClearAll = () => onChange({ ...EMPTY_FILTERS });

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      right={
        <TouchableOpacity
          onPress={handleClearAll}
          disabled={activeCount === 0}
          style={styles.resetBtn}
        >
          <Text
            style={[
              styles.resetText,
              { color: activeCount === 0 ? colors.textSecondary : colors.primary },
            ]}
          >
            Reset
          </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.container}>
         <ModalScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Section title="Sort By">
            {SORT_OPTIONS.map(opt => {
              const selected = filters.sort === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={styles.sortRow}
                  onPress={() => setSort(opt.key)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.sortLabel,
                      { color: selected ? colors.primary : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <View
                    style={[
                      styles.radio,
                      {
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {selected ? (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </Section>

          <Section title="Brand">
            <View style={styles.chipWrap}>
              {brands.map(brand => (
                <Chip
                  key={brand}
                  label={brand}
                  selected={filters.brands.includes(brand)}
                  onPress={() => toggleArray('brands', brand)}
                />
              ))}
            </View>
          </Section>

          <Section title="Price">
            <View style={styles.chipWrap}>
              {PRICE_RANGES.map(r => (
                <Chip
                  key={r.key}
                  label={r.label}
                  selected={filters.priceRanges.includes(r.key)}
                  onPress={() => toggleArray('priceRanges', r.key)}
                />
              ))}
            </View>
          </Section>

          <Section title="Minimum Rating">
            <View style={styles.chipWrap}>
              {RATING_OPTIONS.map(r => (
                <Chip
                  key={String(r.value)}
                  label={r.label}
                  selected={filters.minRating === r.value}
                  onPress={() => setRating(r.value)}
                />
              ))}
            </View>
          </Section>

          <Section title="Availability" last>
            <View style={[styles.toggleRow, { borderColor: colors.border }]}>
              <View style={styles.toggleTextWrap}>
                <Text style={[styles.toggleText, { color: colors.text }]}>
                  In stock only
                </Text>
                <Text
                  style={[styles.toggleSub, { color: colors.textSecondary }]}
                >
                  Hide out-of-stock items
                </Text>
              </View>
              <Switch
                value={filters.inStockOnly}
                onValueChange={v => onChange({ ...filters, inStockOnly: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
          </Section>
         </ModalScrollView>

        <SafeAreaView style={[styles.footer, { borderTopColor: colors.border }]} edges={['bottom']}>
          <TouchableOpacity
            style={[styles.footerBtn, styles.footerGhost, { borderColor: colors.border }]}
            onPress={handleClearAll}
            disabled={activeCount === 0}
          >
            <Text
              style={[
                styles.footerGhostText,
                { color: activeCount === 0 ? colors.textSecondary : colors.text },
              ]}
            >
              Clear All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.footerBtn, styles.footerPrimary, { backgroundColor: colors.primary }]}
            onPress={onClose}
          >
            <Text style={[styles.footerPrimaryText, { color: colors.primaryText }]}>
              Show {resultCount} {resultCount === 1 ? 'Result' : 'Results'}
            </Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </ModalSheet>
  );
};

const Section = ({
  title,
  children,
  last,
}: {
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) => {
  const { colors } = useTheme();
  return (
    <View style={last ? sectionStyles.last : sectionStyles.base}>
      <Text
        style={[
          sectionTitleStyles.base,
          { color: colors.textSecondary },
        ]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
};

const Chip = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[
        chipStyles.base,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text
        style={[
          chipStyles.text,
          { color: selected ? colors.primaryText : colors.text },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const sectionStyles = StyleSheet.create({
  base: {
    marginBottom: SPACING.xl,
  },
  last: {
    marginBottom: 0,
  },
});

const sectionTitleStyles = StyleSheet.create({
  base: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.bold,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: SPACING.sm,
  },
});

const chipStyles = StyleSheet.create({
  base: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  text: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
  },
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    resetBtn: {
      paddingVertical: SPACING.xs,
      paddingLeft: SPACING.sm,
    },
    resetText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    body: {
      flex: 1,
    },
    bodyContent: {
      padding: SPACING.screen,
      paddingBottom: SPACING.lg,
    },
    sortRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    sortLabel: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.medium,
    },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioInner: {
      width: 11,
      height: 11,
      borderRadius: 6,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    toggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.md,
    },
    toggleTextWrap: {
      flex: 1,
      marginRight: SPACING.md,
    },
    toggleText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    toggleSub: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    footer: {
      flexDirection: 'row',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.md,
      borderTopWidth: 1,
    },
    footerBtn: {
      flex: 1,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footerGhost: {
      borderWidth: 1.5,
    },
    footerGhostText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    footerPrimary: {
      ...shadow(2),
    },
    footerPrimaryText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
  });

export default FiltersModal;
