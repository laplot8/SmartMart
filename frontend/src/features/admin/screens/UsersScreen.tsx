import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { logger } from '../../../utils/logger';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import Divider from '../../../components/common/Divider';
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

const SUSPEND_DURATIONS = [10, 30, 60, 90];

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

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getUsers({ search: search || undefined });
      setUsers(res.data.users ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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
        <View style={[styles.roleBadge, { backgroundColor: (roleColors[item.role] ?? roleColors.customer).bg, alignSelf: 'center' }]}>
          <Text style={[styles.roleText, { color: (roleColors[item.role] ?? roleColors.customer).text }]}>{item.role}</Text>
        </View>
      </View>
      <View style={styles.colCenter}>
        <StatusBadge status={activityStatus(item)} />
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
      ) : (
        <ModalScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput placeholder="Search users..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>

          <View style={styles.tableHeader}>
            <View style={styles.colFlex}><Text style={[styles.headerText, { color: colors.textSecondary }]}>User</Text></View>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Role</Text>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Status</Text>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
          ) : users.length === 0 ? (
            <EmptyState icon="people-outline" title="No users found" />
          ) : (
            <FlatList data={users} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={Divider} scrollEnabled={false} />
          )}
        </ModalScrollView>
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
                  {
                    color:
                      selectedUser.honorScore >= 85
                        ? '#16A34A'
                        : selectedUser.honorScore >= 60
                        ? '#D68910'
                        : '#EF4444',
                  },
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
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Cancel"
                      onPress={() => setShowSuspendForm(false)}
                      variant="secondary"
                      disabled={actionLoading}
                      style={{ flex: 1 }}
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
    searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    headerTextCenter: { textAlign: 'center' },
    colFlex: { flex: 2 },
    colCenter: { flex: 1, alignItems: 'center' },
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
    durationChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.pill, borderWidth: 1 },
    durationChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    reasonInput: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.sm, fontSize: FONT_SIZE.md },
    suspendedUntilText: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
  });

export default UsersScreen;
