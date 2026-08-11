import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../app/theme/ThemeContext';
import { sellerApi, SellerStatusData } from '../features/seller/api/sellerApi';
import { logger } from '../utils/logger';
import { SPACING, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../app/theme/design';
import SellerNavigator from './SellerNavigator';

const DEFAULT_STATUS: SellerStatusData = {
  suspended: false,
  reason: null,
  startedAt: null,
  deletionPending: false,
  deletionReason: null,
  deletionPurgeAt: null,
};

// Re-checked every time the "Seller" route gains focus (not just on first
// mount) so a seller who was deep inside e.g. SellerProductList when an
// admin locked their dashboard (or they requested shop deletion) sees the
// banner on their next visit without needing to relaunch the app.
//
// Unlike the old version of this gate, a locked/deletion-pending seller
// still gets the full SellerNavigator — orders and withdrawals must stay
// reachable so they can wind down existing business. Only product create/
// edit is actually blocked, enforced server-side (assertNotSuspended in
// sellerService.ts); this banner is purely informational.
const SellerAccessGate = () => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [status, setStatus] = useState<SellerStatusData>(DEFAULT_STATUS);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      sellerApi
        .getStatus()
        .then((res) => {
          if (active) setStatus(res.data);
        })
        .catch((e) => {
          logger.error('SellerAccessGate: getStatus error', e);
          // Fail open on a network hiccup rather than showing a stale lock
          // banner for a seller who simply has no connectivity right now.
          if (active) setStatus(DEFAULT_STATUS);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const locked = status.suspended || status.deletionPending;

  return (
    <View style={styles.container}>
      {locked && (
        <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="lock-closed-outline" size={16} color={SEMANTIC.danger} />
          <Text style={[styles.bannerText, { color: colors.text }]} numberOfLines={2}>
            {status.suspended
              ? `Your seller dashboard is locked${status.reason ? `: ${status.reason}` : ''}. You can still manage orders and withdraw earnings.`
              : `Your shop is scheduled for deletion${status.deletionPurgeAt ? ` on ${new Date(status.deletionPurgeAt).toLocaleDateString()}` : ''}. Email support from your account email to cancel this.`}
          </Text>
        </View>
      )}
      <SellerNavigator />
    </View>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderBottomWidth: 1,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    bannerText: {
      flex: 1,
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.medium,
      lineHeight: 15,
    },
  });

export default SellerAccessGate;
