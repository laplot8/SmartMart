import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { adminApi, PendingDeletionData } from '../../../features/admin/api/adminApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'PendingDeletions'>;

const roleColors: Record<string, { bg: string; text: string }> = {
  admin: { bg: '#EDE9FE', text: '#7C3AED' },
  seller: { bg: '#E3F2FD', text: '#1E88E5' },
  customer: { bg: '#E8F5E9', text: '#43A047' },
};

const daysRemaining = (purgeAt: string): number =>
  Math.max(0, Math.ceil((new Date(purgeAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[styles.separator, { backgroundColor: colors.border }]} />;
};

const PendingDeletionsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const rowStyles = createStyles(colors);
  const [accounts, setAccounts] = useState<PendingDeletionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchAccounts = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getPendingDeletions();
      setAccounts(res.data.users ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchAccounts();
    }, [fetchAccounts]),
  );

  const renderRow = ({ item }: { item: PendingDeletionData }) => (
    <View style={[rowStyles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={rowStyles.rowLeft}>
        <Text style={[rowStyles.name, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[rowStyles.email, { color: colors.textSecondary }]} numberOfLines={1}>{item.email}</Text>
        <Text style={[rowStyles.meta, { color: colors.textSecondary }]}>
          {item.deletionInitiator === 'self' ? 'Requested by user' : 'Deleted by admin'}
        </Text>
      </View>
      <View style={rowStyles.rowRight}>
        <View style={[rowStyles.roleBadge, { backgroundColor: (roleColors[item.role] ?? roleColors.customer).bg }]}>
          <Text style={[rowStyles.roleText, { color: (roleColors[item.role] ?? roleColors.customer).text }]}>{item.role}</Text>
        </View>
        <Text style={[rowStyles.countdown, { color: colors.textSecondary }]}>
          {daysRemaining(item.purgeAt)} day{daysRemaining(item.purgeAt) === 1 ? '' : 's'} left
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[rowStyles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Pending Deletions" />
      {error ? (
        <ErrorState
          title="Could not load pending deletions"
          message="Something went wrong while loading this list. Please try again."
          onRetry={fetchAccounts}
        />
      ) : (
        <ModalScrollView
          contentContainerStyle={rowStyles.content}
          refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text style={[rowStyles.hint, { color: colors.textSecondary }]}>
            These accounts are soft-deleted and hidden from customers/sellers, but their data is
            still kept. Their products and images are permanently purged once the countdown ends.
          </Text>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
          ) : accounts.length === 0 ? (
            <EmptyState icon="time-outline" title="No accounts pending deletion" />
          ) : (
            <FlatList
              data={accounts}
              keyExtractor={item => item._id}
              renderItem={renderRow}
              ItemSeparatorComponent={RowSeparator}
              scrollEnabled={false}
            />
          )}
        </ModalScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    hint: { fontSize: FONT_SIZE.sm, marginBottom: SPACING.md },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      gap: SPACING.sm,
    },
    rowLeft: { flex: 1 },
    rowRight: { alignItems: 'flex-end', gap: SPACING.xs },
    name: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    email: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    meta: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    roleBadge: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xxs, borderRadius: RADIUS.pill },
    roleText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
    countdown: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
  });

export default PendingDeletionsScreen;
