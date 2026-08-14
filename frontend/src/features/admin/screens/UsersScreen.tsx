import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { logger } from '../../../utils/logger';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { adminApi, AdminUserData } from '../../../features/admin/api/adminApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'Users'>;

const roleColors: Record<string, { bg: string; text: string }> = {
  admin: { bg: '#EDE9FE', text: '#7C3AED' },
  seller: { bg: '#E3F2FD', text: '#1E88E5' },
  customer: { bg: '#E8F5E9', text: '#43A047' },
};

// Whether someone actually opens the app has nothing to do with order
// vocabulary — this is a real activity signal (last time they hit the
// backend, computed server-side in adminService.mapUserRow), not the
// account's admin-facing `status` field.
const activityStatus = (user: Pick<AdminUserData, 'suspension' | 'isActive'>): string => {
  if (user.suspension) return 'Suspended';
  return user.isActive ? 'Active' : 'Inactive';
};

const honorScoreColor = (score: number): string => {
  if (score >= 85) return '#16A34A';
  if (score >= 60) return '#D68910';
  return '#EF4444';
};

const SUSPEND_DURATIONS = [10, 30, 60, 90];
const PAGE_SIZE = 20;

const UsersScreen = ({ navigation: _navigation, route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState(route.params?.initialSearch || '');
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserData | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showSuspendForm, setShowSuspendForm] = useState(false);
  const [suspendDays, setSuspendDays] = useState<number>(SUSPEND_DURATIONS[0]);
  const [suspendReason, setSuspendReason] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getUsers({ page: 1, limit: PAGE_SIZE, search: search || undefined });
      setUsers(res.data.users ?? []);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await adminApi.getUsers({ page: nextPage, limit: PAGE_SIZE, search: search || undefined });
      setUsers(prev => [...prev, ...(res.data.users ?? [])]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, search]);

  // Deep-link from a "consider suspending this seller" notification — jumps
  // straight to that user's detail modal instead of making admin search.
  useEffect(() => {
    const userId = route.params?.initialUserId;
    if (!userId) return;
    adminApi
      .getUserById(userId)
      .then((res) => setSelectedUser(res.data.user))
      .catch((e) => logger.error('UsersScreen: getUserById error', e));
  }, [route.params?.initialUserId]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchUsers();
    }, [fetchUsers]),
  );

  const closeModal = () => {
    setSelectedUser(null);
    setShowSuspendForm(false);
    setSuspendDays(SUSPEND_DURATIONS[0]);
    setSuspendReason('');
  };

  const handleConfirmSuspend = async () => {
    if (!selectedUser) return;
    setActionLoading(true);
    try {
      await adminApi.suspendUser(selectedUser._id, { durationDays: suspendDays, reason: suspendReason || undefined });
      showToast.success(`User suspended for ${suspendDays} day${suspendDays === 1 ? '' : 's'}`);
      closeModal();
      fetchUsers();
    } catch (e: any) {
      logger.error('UsersScreen: suspendUser error', e);
      const message = e?.response?.data?.error?.message || 'Failed to suspend user';
      showToast.error(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleLiftSuspension = async () => {
    if (!selectedUser) return;
    setActionLoading(true);
    try {
      await adminApi.liftUserSuspension(selectedUser._id);
      showToast.success('Suspension lifted');
      closeModal();
      fetchUsers();
    } catch (e: any) {
      logger.error('UsersScreen: liftUserSuspension error', e);
      const message = e?.response?.data?.error?.message || 'Failed to lift suspension';
      showToast.error(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = () => {
    if (!selectedUser) return;
    const userId = selectedUser._id;
    showAlert({
      title: 'Delete User',
      message: `Are you sure you want to delete ${selectedUser.name}? This cannot be undone.`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.deleteUser(userId);
              showToast.success('User deleted');
              closeModal();
              fetchUsers();
            } catch {
              showToast.error('Failed to delete user');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
    });
  };

  const renderRow = ({ item }: { item: AdminUserData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelectedUser(item)}
      activeOpacity={0.7}
    >
      <View style={styles.colFlex}>
        <Text style={[styles.colName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.email}</Text>
      </View>
      <View style={styles.colCenter}>
        <View style={[styles.roleBadge, styles.badgeCenter, { backgroundColor: (roleColors[item.role] ?? roleColors.customer).bg }]}>
          <Text style={[styles.roleText, { color: (roleColors[item.role] ?? roleColors.customer).text }]}>{item.role}</Text>
        </View>
      </View>
      <View style={styles.colCenter}>
        <StatusBadge status={activityStatus(item)} size="sm" style={styles.badgeCenter} />
        {item.suspension ? (
          <Text style={[styles.suspendedUntilText, { color: colors.textSecondary }]}>
            until {new Date(item.suspension.endsAt).toLocaleDateString()}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Users" />
      {error ? (
        <ErrorState
          title="Could not load users"
          message="Something went wrong while loading users. Please try again."
          onRetry={fetchUsers}
        />
      ) : loading ? (
        <>
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: SPACING.screen, marginTop: SPACING.screen }]}>
            <TextInput placeholder="Search users..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>
          <View style={styles.skeletonWrap}>
            <ListRowSkeleton count={7} />
          </View>
        </>
      ) : (
        <ModalFlatList
          data={users}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          ListHeaderComponent={
            <>
              <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <TextInput placeholder="Search users..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              <View style={styles.tableHeader}>
                <View style={styles.colFlex}><Text style={[styles.headerText, { color: colors.textSecondary }]}>User</Text></View>
                <View style={styles.colCenter}><Text style={[styles.headerCenterText, { color: colors.textSecondary }]}>Role</Text></View>
                <View style={styles.colCenter}><Text style={[styles.headerCenterText, { color: colors.textSecondary }]}>Status</Text></View>
              </View>
            </>
          }
          ListEmptyComponent={<EmptyState icon="people-outline" title="No users found" />}
          contentContainerStyle={styles.content}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} /> : null
          }
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}

      <ModalSheet visible={!!selectedUser} onClose={closeModal} title="User Details">
        {selectedUser && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={[styles.modalName, { color: colors.text }]}>{selectedUser.name}</Text>
            <Text style={[styles.modalEmail, { color: colors.textSecondary }]}>{selectedUser.email}</Text>
            {selectedUser.phone ? (
              <Text style={[styles.modalEmail, { color: colors.textSecondary }]}>{selectedUser.phone}</Text>
            ) : null}
            <View style={styles.modalBadgeRow}>
              <View style={[styles.roleBadge, { backgroundColor: (roleColors[selectedUser.role] ?? roleColors.customer).bg }]}>
                <Text style={[styles.roleText, { color: (roleColors[selectedUser.role] ?? roleColors.customer).text }]}>{selectedUser.role}</Text>
              </View>
              <StatusBadge status={activityStatus(selectedUser)} />
            </View>
            <Text style={[styles.lastActiveText, { color: colors.textSecondary }]}>
              Last active {new Date(selectedUser.lastLogin).toLocaleDateString()}
            </Text>

            <View style={[styles.honorScoreRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.honorScoreLabel, { color: colors.textSecondary }]}>Honor Score</Text>
              <Text
                style={[
                  styles.honorScoreValue,
                  { color: honorScoreColor(selectedUser.honorScore) },
                ]}
              >
                {selectedUser.honorScore}/100
              </Text>
            </View>

            {selectedUser.suspension ? (
              <View style={[styles.suspensionNotice, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.suspensionText, { color: colors.text }]}>
                  Suspended until {new Date(selectedUser.suspension.endsAt).toLocaleDateString()}
                </Text>
                {selectedUser.suspension.reason ? (
                  <Text style={[styles.suspensionReason, { color: colors.textSecondary }]}>
                    Reason: {selectedUser.suspension.reason}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.modalActions}>
              {selectedUser.suspension ? (
                <Button
                  title="Lift Suspension"
                  onPress={handleLiftSuspension}
                  variant="primary"
                  loading={actionLoading}
                  disabled={actionLoading}
                />
              ) : showSuspendForm ? (
                <View>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>Duration</Text>
                  <View style={styles.durationRow}>
                    {SUSPEND_DURATIONS.map(days => (
                      <TouchableOpacity
                        key={days}
                        style={[
                          styles.durationChip,
                          { borderColor: colors.border },
                          suspendDays === days && { backgroundColor: colors.primary, borderColor: colors.primary },
                        ]}
                        onPress={() => setSuspendDays(days)}
                      >
                        <Text style={[styles.durationChipText, { color: suspendDays === days ? colors.primaryText : colors.text }]}>
                          {days}d
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    placeholder="Reason (optional)"
                    placeholderTextColor={colors.textSecondary}
                    value={suspendReason}
                    onChangeText={setSuspendReason}
                    style={[styles.reasonInput, { color: colors.text, borderColor: colors.border }]}
                  />
                  <View style={styles.durationRow}>
                    <Button
                      title="Confirm Suspend"
                      onPress={handleConfirmSuspend}
                      variant="secondary"
                      loading={actionLoading}
                      disabled={actionLoading}
                      style={styles.flexButton}
                    />
                    <Button
                      title="Cancel"
                      onPress={() => setShowSuspendForm(false)}
                      variant="secondary"
                      disabled={actionLoading}
                      style={styles.flexButton}
                    />
                  </View>
                </View>
              ) : (
                <Button
                  title="Suspend User"
                  onPress={() => setShowSuspendForm(true)}
                  variant="secondary"
                  disabled={actionLoading}
                />
              )}
              <Button
                title="Delete User"
                onPress={handleDelete}
                variant="danger-outline"
                disabled={actionLoading}
              />
            </View>
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    skeletonWrap: { paddingHorizontal: SPACING.screen },
    searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    // Horizontal padding and gap must match `row` exactly (SPACING.md /
    // SPACING.sm below) — the header has no border to eat into its box like
    // the row cards do, but sharing the same padding/gap keeps every column
    // lined up with the values underneath it instead of drifting left.
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    // Plain text style for the Role/Status header labels — the width comes
    // from wrapping each in a colCenter View (same box colCenter uses
    // below), not from a width/minWidth on the Text itself. A bare Text
    // with minWidth resolves its space-between position slightly
    // differently than a View with minWidth does, which is what was
    // pushing these headers out of line with the badges underneath them.
    headerCenterText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    colFlex: { flex: 2 },
    // Fixed width (not flex, not minWidth) so the header cell and the row
    // cell below it are always the exact same box — a minWidth cell grows
    // with a wide badge ("Suspended") and silently stops matching the
    // header. Sized to fit that longest label on one line.
    colCenter: { width: 90, alignItems: 'center' },
    // Both badges default to alignSelf:'flex-start', which overrides this
    // column's alignItems:'center' and pins them to the column's left edge
    // while the header label stays centered. This puts them back.
    badgeCenter: { alignSelf: 'center' },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    roleBadge: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xxs, borderRadius: RADIUS.pill, alignSelf: 'flex-start' },
    roleText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalEmail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    modalBadgeRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md, alignItems: 'center' },
    lastActiveText: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xs },
    honorScoreRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
      marginTop: SPACING.md,
    },
    honorScoreLabel: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    honorScoreValue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    modalActions: { gap: SPACING.sm, marginTop: SPACING.xl },
    suspensionNotice: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.md },
    suspensionText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    suspensionReason: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    fieldLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs },
    durationRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
    flexButton: { flex: 1 },
    durationChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.pill, borderWidth: 1 },
    durationChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    reasonInput: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.sm, fontSize: FONT_SIZE.md },
    suspendedUntilText: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
  });

export default UsersScreen;
