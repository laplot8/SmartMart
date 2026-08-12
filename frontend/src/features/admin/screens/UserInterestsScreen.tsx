import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Divider from '../../../components/common/Divider';
import EmptyState from '../../../components/common/EmptyState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi, UserInterestData } from '../../../features/admin/api/adminApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'UserInterests'>;

const STRENGTH_META: Record<UserInterestData['strength'], { label: string; color: string }> = {
  high: { label: 'High interest', color: '#16A34A' },
  medium: { label: 'Medium interest', color: '#D68910' },
  low: { label: 'Low interest', color: '#6B7280' },
};

// Debounced the same way other admin search screens (e.g. UsersScreen) do —
// avoids firing a request on every keystroke.
const SEARCH_DEBOUNCE_MS = 400;

const UserInterestsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [users, setUsers] = useState<UserInterestData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getUserInterests({
        search: debouncedSearch || undefined,
        limit: 50,
      });
      setUsers(res.data.users);
    } catch (e) {
      logger.error('UserInterestsScreen: fetchUsers error', e);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchUsers();
    }, [fetchUsers]),
  );

  const renderRow = ({ item }: { item: UserInterestData }) => {
    const meta = STRENGTH_META[item.strength];
    return (
      <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowHeader}>
          <View style={styles.rowInfo}>
            <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.rowEmail, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.email} · {item.role}
            </Text>
          </View>
          <View style={[styles.strengthBadge, { backgroundColor: meta.color + '1A' }]}>
            <Text style={[styles.strengthText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>
        <View style={styles.chipRow}>
          {item.interests.map((interest) => (
            <View key={interest.category} style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.chipText, { color: colors.text }]} numberOfLines={1}>
                {interest.category}
              </Text>
              <Text style={[styles.chipScore, { color: colors.textSecondary }]}>{interest.score.toFixed(1)}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="User Interests" />
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search users..."
          placeholderTextColor={colors.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        Interests are derived from browsing, search, wishlist, and purchase activity — highest-weighted categories per user, most active first.
      </Text>

      {loading && users.length === 0 ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      ) : users.length === 0 ? (
        <EmptyState icon="analytics-outline" title="No interest data yet" subtitle="Interest signals build up as users browse, search, and purchase." />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item._id}
          renderItem={renderRow}
          ItemSeparatorComponent={Divider}
          contentContainerStyle={styles.listContent}
          refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    searchBar: {
      marginHorizontal: SPACING.screen,
      marginTop: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      paddingHorizontal: SPACING.md,
    },
    searchInput: { fontSize: FONT_SIZE.md, paddingVertical: SPACING.sm },
    hint: {
      fontSize: FONT_SIZE.sm,
      marginHorizontal: SPACING.screen,
      marginTop: SPACING.sm,
      marginBottom: SPACING.sm,
      lineHeight: 18,
    },
    listContent: { padding: SPACING.screen, paddingTop: SPACING.xs },
    row: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.md,
      ...shadow(1),
    },
    rowHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: SPACING.sm },
    rowInfo: { flex: 1, marginRight: SPACING.sm },
    rowName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    strengthBadge: { paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xxs, borderRadius: RADIUS.pill },
    strengthText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xxs,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    chipText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.medium },
    chipScore: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
  });

export default UserInterestsScreen;
