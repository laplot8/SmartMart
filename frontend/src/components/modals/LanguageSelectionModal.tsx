import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import { ModalFlatList } from '../layouts/ModalScrollViews';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { Language } from './types';

interface LanguageSelectionModalProps {
  visible: boolean;
  onClose: () => void;
  languages: Language[];
  selectedCode: string;
  onSelect: (language: Language) => void;
}

const LanguageSelectionModal = ({
  visible,
  onClose,
  languages,
  selectedCode,
  onSelect,
}: LanguageSelectionModalProps) => {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return languages;
    const q = query.trim().toLowerCase();
    return languages.filter(
      (l) => l.label.toLowerCase().includes(q) || l.nativeLabel.toLowerCase().includes(q),
    );
  }, [languages, query]);

  const handleSelect = (lang: Language) => {
    onSelect(lang);
    onClose();
  };

  return (
    <ModalSheet visible={visible} onClose={onClose} title="Select Language">
      <View style={styles.searchWrap}>
        <View style={[styles.searchBox, { borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search language"
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="language-outline" size={40} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No languages match "{query}".
          </Text>
        </View>
      ) : (
        <ModalFlatList
          data={filtered}
          keyExtractor={(l) => l.code}
          contentContainerStyle={{ paddingBottom: SPACING.lg }}
          renderItem={({ item }) => {
            const selected = item.code === selectedCode;
            return (
              <TouchableOpacity
                style={[styles.row, { borderBottomColor: colors.border }]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
              >
                <View>
                  <Text style={[styles.rowLabel, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[styles.rowNative, { color: colors.textSecondary }]}>{item.nativeLabel}</Text>
                </View>
                {selected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    gap: SPACING.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    paddingVertical: SPACING.sm + 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  rowLabel: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.medium,
  },
  rowNative: {
    fontSize: FONT_SIZE.md,
    marginTop: 2,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxl,
  },
  emptyText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZE.lg,
    textAlign: 'center',
  },
});

export default LanguageSelectionModal;
