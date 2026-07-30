import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import { ModalScrollView } from '../layouts/ModalScrollViews';
import Button from '../buttons/Button';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { FilterState, DEFAULT_FILTER_STATE } from './types';

interface FilterModalProps {
  visible: boolean;
  onClose: () => void;
  categories: string[];
  value: FilterState;
  onApply: (next: FilterState) => void;
}

const SORT_OPTIONS: { key: FilterState['sortBy']; label: string }[] = [
  { key: 'popular', label: 'Most Popular' },
  { key: 'newest', label: 'Newest' },
  { key: 'price_low', label: 'Price: Low to High' },
  { key: 'price_high', label: 'Price: High to Low' },
  { key: 'rating', label: 'Top Rated' },
];

const RATINGS = [4, 3, 2, 1];

const FilterModal = ({ visible, onClose, categories, value, onApply }: FilterModalProps) => {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<FilterState>(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const toggleCategory = (cat: string) => {
    setDraft((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleClear = () => setDraft(DEFAULT_FILTER_STATE);

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      right={
        <TouchableOpacity onPress={handleClear}>
          <Text style={[styles.clear, { color: colors.textSecondary }]}>Clear all</Text>
        </TouchableOpacity>
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ModalScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sectionLabel, { color: colors.text }]}>Categories</Text>
          <View style={styles.chipWrap}>
            {categories.map((cat) => {
              const selected = draft.categories.includes(cat);
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => toggleCategory(cat)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                    },
                    selected ? { backgroundColor: colors.primary + '1a' } : styles.chipTransparent,
                  ]}
                >
                  <Text style={{ color: selected ? colors.primary : colors.text, fontSize: FONT_SIZE.md }}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, { color: colors.text }]}>Price Range</Text>
          <View style={styles.priceRow}>
            <View style={[styles.priceInput, { borderColor: colors.border }]}>
              <Text style={[styles.priceCurrency, { color: colors.textSecondary }]}>$</Text>
              <TextInput
                value={String(draft.minPrice)}
                onChangeText={(t) => setDraft((p) => ({ ...p, minPrice: Number(t.replace(/[^0-9]/g, '')) || 0 }))}
                keyboardType="number-pad"
                style={[styles.priceText, { color: colors.text }]}
              />
            </View>
            <View style={[styles.priceDash, { backgroundColor: colors.border }]} />
            <View style={[styles.priceInput, { borderColor: colors.border }]}>
              <Text style={[styles.priceCurrency, { color: colors.textSecondary }]}>$</Text>
              <TextInput
                value={String(draft.maxPrice)}
                onChangeText={(t) => setDraft((p) => ({ ...p, maxPrice: Number(t.replace(/[^0-9]/g, '')) || 0 }))}
                keyboardType="number-pad"
                style={[styles.priceText, { color: colors.text }]}
              />
            </View>
          </View>

          <Text style={[styles.sectionLabel, { color: colors.text }]}>Minimum Rating</Text>
          <View style={styles.chipWrap}>
            {RATINGS.map((r) => {
              const selected = draft.minRating === r;
              return (
                <TouchableOpacity
                  key={r}
                  onPress={() => setDraft((p) => ({ ...p, minRating: selected ? 0 : r }))}
                  style={[
                    styles.chip,
                    styles.ratingChip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                    },
                    selected ? { backgroundColor: colors.primary + '1a' } : styles.chipTransparent,
                  ]}
                >
                  <Ionicons name="star" size={13} color={selected ? colors.primary : colors.textSecondary} />
                  <Text style={[styles.ratingText, { color: selected ? colors.primary : colors.text, fontSize: FONT_SIZE.md }]}>
                    {r}+
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, { color: colors.text }]}>Sort By</Text>
          {SORT_OPTIONS.map((opt) => {
            const selected = draft.sortBy === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={styles.sortRow}
                onPress={() => setDraft((p) => ({ ...p, sortBy: opt.key }))}
              >
                <Text style={{ color: colors.text, fontSize: FONT_SIZE.lg }}>{opt.label}</Text>
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: selected ? colors.primary : colors.border },
                  ]}
                >
                  {selected && <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </ModalScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button title="Apply Filters" onPress={handleApply} />
        </View>
      </KeyboardAvoidingView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  sectionLabel: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipTransparent: {
    backgroundColor: 'transparent',
  },
  ratingText: {
    marginLeft: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  priceCurrency: {
    fontSize: FONT_SIZE.lg,
    marginRight: 4,
  },
  priceText: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    padding: 0,
  },
  priceDash: {
    width: 12,
    height: 1,
    marginHorizontal: SPACING.sm,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: RADIUS.pill,
  },
  clear: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
  },
  footer: {
    borderTopWidth: 1,
    padding: SPACING.lg,
  },
});

export default FilterModal;
