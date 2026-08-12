import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import Button from '../../../components/buttons/Button';
import ModalSheet from '../../../components/layouts/ModalSheet';
import InputField from '../../../components/inputs/InputField';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { adminApi, AdminSellerApplicationData } from '../../../features/admin/api/adminApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'SellerApplications'>;

const SellerApplicationsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [applications, setApplications] = useState<AdminSellerApplicationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminSellerApplicationData | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getSellerApplications();
      setApplications(res.data.applications);
    } catch (e) {
      logger.error('SellerApplicationsScreen: fetchApplications error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchApplications();
    }, [fetchApplications]),
  );

  const handleApprove = (item: AdminSellerApplicationData) => {
    showAlert({
      title: 'Approve Seller',
      message: `Do you want to approve this user (${item.name}) as a seller? They will get full seller dashboard access.`,
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setBusyId(item._id);
            try {
              await adminApi.approveSellerApplication(item._id);
              showToast.success('Seller approved');
              fetchApplications();
            } catch (e: any) {
              logger.error('SellerApplicationsScreen: approve error', e);
              showToast.error(e?.response?.data?.error?.message || 'Failed to approve');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    });
  };

  // A reason is required (the backend now rejects the request without one)
  // and is shown to the applicant in their rejection notification, so this
  // collects it via a small sheet rather than a plain confirm dialog.
  const handleReject = (item: AdminSellerApplicationData) => {
    setRejectReason('');
    setRejectTarget(item);
  };

  const submitReject = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      showToast.error('Please enter a reason for rejecting this application');
      return;
    }
    setBusyId(rejectTarget._id);
    try {
      await adminApi.rejectSellerApplication(rejectTarget._id, reason);
      showToast.success('Application rejected');
      setRejectTarget(null);
      fetchApplications();
    } catch (e: any) {
      logger.error('SellerApplicationsScreen: reject error', e);
      showToast.error(e?.response?.data?.error?.message || 'Failed to reject');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Seller Applications" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : applications.length === 0 ? (
          <EmptyState icon="storefront-outline" title="No pending applications" />
        ) : (
          applications.map((item) => {
            const isBusy = busyId === item._id;
            return (
              <View key={item._id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.shopName, { color: colors.text }]}>{item.application.shopName}</Text>
                <Text style={[styles.applicant, { color: colors.textSecondary }]}>{item.name} · {item.email}</Text>
                <Text style={[styles.metaLine, { color: colors.textSecondary }]}>Phone: {item.application.phone}</Text>
                <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                  {item.application.sellsFromHome ? 'Sells from home' : `Location: ${item.application.location || 'N/A'}`}
                </Text>
                {item.application.description ? (
                  <Text style={[styles.description, { color: colors.text }]}>{item.application.description}</Text>
                ) : null}
                <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                  Submitted {new Date(item.application.submittedAt).toLocaleDateString()}
                </Text>

                <View style={styles.actions}>
                  <Button
                    title="Approve"
                    onPress={() => handleApprove(item)}
                    variant="primary"
                    loading={isBusy}
                    disabled={isBusy}
                    size="sm"
                    fullWidth={false}
                    style={styles.actionBtn}
                  />
                  <Button
                    title="Reject"
                    onPress={() => handleReject(item)}
                    variant="danger-outline"
                    disabled={isBusy}
                    size="sm"
                    fullWidth={false}
                    style={styles.actionBtn}
                  />
                </View>
              </View>
            );
          })
        )}
      </ModalScrollView>

      <ModalSheet
        visible={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject Application"
      >
        <View style={styles.rejectModalContent}>
          <Text style={[styles.rejectModalHint, { color: colors.textSecondary }]}>
            {rejectTarget
              ? `Tell ${rejectTarget.name} why "${rejectTarget.application.shopName}" wasn't approved. They'll see this reason and can submit a new application.`
              : ''}
          </Text>
          <InputField
            label="Rejection reason"
            value={rejectReason}
            onChangeText={setRejectReason}
            placeholder="e.g. Business description was incomplete"
            multiline
            numberOfLines={4}
          />
          <View style={styles.rejectModalActions}>
            <Button
              title="Cancel"
              variant="outline"
              onPress={() => setRejectTarget(null)}
              fullWidth={false}
              style={styles.actionBtn}
            />
            <Button
              title="Reject Application"
              variant="danger"
              onPress={submitReject}
              loading={!!rejectTarget && busyId === rejectTarget._id}
              disabled={!!rejectTarget && busyId === rejectTarget._id}
              fullWidth={false}
              style={styles.actionBtn}
            />
          </View>
        </View>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    shopName: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    applicant: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    metaLine: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    description: { fontSize: FONT_SIZE.md, marginTop: SPACING.sm },
    actions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
    actionBtn: { paddingHorizontal: SPACING.lg },
    rejectModalContent: { padding: SPACING.screen, paddingTop: 0, gap: SPACING.md },
    rejectModalHint: { fontSize: FONT_SIZE.sm, lineHeight: 20 },
    rejectModalActions: { flexDirection: 'row', gap: SPACING.sm, justifyContent: 'flex-end' },
  });

export default SellerApplicationsScreen;
