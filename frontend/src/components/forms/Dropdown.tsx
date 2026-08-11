import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet, TextInput } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';

export interface DropdownOption<T = string> {
  label: string;
  value: T;
  disabled?: boolean;
}

interface DropdownProps<T = string> {
  label?: string;
  value?: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string;
  searchable?: boolean;
  disabled?: boolean;
  variant?: 'default' | 'outline' | 'filled';
  style?: any;
  triggerStyle?: any;
  compact?: boolean;
  /** Shows a red * next to the label to mark the field as required. */
  required?: boolean;
}

function DropdownInner<T = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select...',
  error,
  searchable = false,
  disabled = false,
  variant = 'default',
  style,
  triggerStyle,
  compact = false,
  required = false,
}: DropdownProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!searchable) return options;
    const q = query.toLowerCase();
    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, query, searchable]);

  const selectedOption = useMemo(() => options.find(o => o.value === value), [options, value]);

  // Matches InputField's default surface fill so a Dropdown sitting next to
  // (or below) a text field never looks like a visually distinct control.
  const triggerColors = variant === 'outline'
    ? { bg: 'transparent', border: colors.primary }
    : { bg: colors.surface, border: colors.border };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text
            numberOfLines={1}
            style={[styles.label, compact && styles.labelCompact, { color: colors.text }]}
          >
            {label}
          </Text>
          {required ? (
            <Text style={styles.requiredMark}> *</Text>
          ) : null}
        </View>
      ) : null}
      <TouchableOpacity
        style={[
          styles.trigger,
          compact && styles.triggerCompact,
          { backgroundColor: triggerColors.bg, borderColor: triggerColors.border },
          error ? { borderColor: SEMANTIC.danger } : null,
          disabled && styles.disabled,
          triggerStyle,
        ]}
        onPress={() => !disabled && setOpen(true)}
        activeOpacity={0.7}
        disabled={disabled}
      >
        <Text
          numberOfLines={1}
          style={[styles.triggerText, { color: selectedOption ? colors.text : colors.textSecondary }]}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      {error ? <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{error}</Text> : null}

      <ModalSheet visible={open} onClose={close} title={label || placeholder}>
        <View style={styles.sheetBody}>
          {searchable ? (
            <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search..."
                placeholderTextColor={colors.textSecondary}
                value={query}
                onChangeText={setQuery}
                autoFocus
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={item => String(item.value)}
            renderItem={({ item }) => {
              const selected = value === item.value;
              return (
                <TouchableOpacity
                  style={[
                    styles.option,
                    { borderBottomColor: colors.border },
                    selected && { backgroundColor: colors.primary + '0F' },
                    item.disabled && styles.optionDisabled,
                  ]}
                  onPress={() => {
                    if (!item.disabled) {
                      onChange(item.value);
                      close();
                    }
                  }}
                  activeOpacity={0.7}
                  disabled={item.disabled}
                >
                  <Text
                    style={[
                      styles.optionText,
                      { color: item.disabled ? colors.textSecondary : colors.text },
                      selected && { color: colors.primary, fontWeight: FONT_WEIGHT.semibold },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={selected ? colors.primary : colors.border}
                  />
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No options found</Text>
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

const Dropdown = DropdownInner as <T = string>(props: DropdownProps<T>) => React.JSX.Element;

const styles = StyleSheet.create({
  container: { width: '100%' },
  label: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  labelCompact: {
    marginTop: SPACING.xs,
    marginBottom: SPACING.xxs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requiredMark: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.bold,
    color: SEMANTIC.danger,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  triggerCompact: {
    paddingVertical: SPACING.sm,
  },
  triggerText: { flex: 1, fontSize: FONT_SIZE.lg, marginRight: SPACING.sm },
  errorText: { marginTop: SPACING.xs, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
  disabled: { opacity: 0.5 },
  sheetBody: { flex: 1, paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.sm,
  },
  searchInput: { flex: 1, marginLeft: SPACING.sm, fontSize: FONT_SIZE.md, paddingVertical: SPACING.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    borderBottomWidth: 1,
    borderRadius: RADIUS.sm,
  },
  optionDisabled: { opacity: 0.4 },
  optionText: { fontSize: FONT_SIZE.lg, flex: 1 },
  emptyText: { textAlign: 'center', paddingVertical: SPACING.xl, fontSize: FONT_SIZE.md },
  listContent: { paddingBottom: SPACING.lg },
});

export default Dropdown;
