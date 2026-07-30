import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, Modal, FlatList, StyleSheet, TextInput } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';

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
  dropdownStyle?: any;
  triggerStyle?: any;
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
  dropdownStyle,
  triggerStyle,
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

  const triggerColors = variant === 'filled'
    ? { bg: colors.surface, border: colors.border }
    : variant === 'outline'
    ? { bg: 'transparent', border: colors.primary }
    : { bg: colors.card, border: colors.border };

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.trigger, { backgroundColor: triggerColors.bg, borderColor: triggerColors.border }, error ? { borderColor: SEMANTIC.danger } : null, disabled && styles.disabled, triggerStyle]}
        onPress={() => !disabled && setOpen(true)}
        activeOpacity={0.7}
        disabled={disabled}
      >
        <Text style={[styles.triggerText, { color: selectedOption ? colors.text : colors.textSecondary }]}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
      </TouchableOpacity>
      {error ? <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{error}</Text> : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={[styles.dropdown, { backgroundColor: colors.card, borderColor: colors.border }, dropdownStyle, shadow(3)]}>
            {searchable ? (
              <View style={[styles.searchBar, { borderColor: colors.border }]}>
                <Ionicons name="search" size={18} color={colors.textSecondary} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search..."
                  placeholderTextColor={colors.textSecondary}
                  value={query}
                  onChangeText={setQuery}
                  autoFocus
                />
              </View>
            ) : null}
            <FlatList
              data={filtered}
              keyExtractor={item => String(item.value)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.option, item.disabled && styles.optionDisabled]}
                  onPress={() => { if (!item.disabled) { onChange(item.value); setOpen(false); setQuery(''); } }}
                  activeOpacity={0.7}
                  disabled={item.disabled}
                >
                  <Text style={[
                    styles.optionText,
                    { color: item.disabled ? colors.textSecondary : colors.text },
                    value === item.value && { color: colors.primary, fontWeight: FONT_WEIGHT.semibold },
                  ]}>
                    {item.label}
                  </Text>
                  {value === item.value ? <Ionicons name="checkmark" size={16} color={colors.primary} /> : null}
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={[styles.emptyText, { color: colors.textSecondary }]}>No options found</Text>}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const Dropdown = DropdownInner as <T = string>(props: DropdownProps<T>) => React.JSX.Element;

const styles = StyleSheet.create({
  container: { width: '100%' },
  label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs },
  trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.sm, borderWidth: 1 },
  triggerText: { flex: 1, fontSize: FONT_SIZE.md },
  errorText: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xs },
  disabled: { opacity: 0.5 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', paddingHorizontal: SPACING.screen },
  dropdown: { borderRadius: RADIUS.lg, borderWidth: 1, maxHeight: 240, overflow: 'hidden' },
  searchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderBottomWidth: 1, borderColor: 'transparent' },
  searchInput: { flex: 1, marginLeft: SPACING.sm, fontSize: FONT_SIZE.md },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  optionDisabled: { opacity: 0.4 },
  optionText: { fontSize: FONT_SIZE.md, flex: 1 },
  emptyText: { textAlign: 'center', paddingVertical: SPACING.lg, fontSize: FONT_SIZE.md },
});

export default Dropdown;