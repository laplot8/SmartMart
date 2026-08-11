import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../app/theme/ThemeContext';
import { sellerApi, SellerStatusData } from '../features/seller/api/sellerApi';
import Button from '../components/buttons/Button';
import { logger } from '../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../app/theme/design';
import SellerNavigator from './SellerNavigator';

// Re-checked every time the "Seller" route gains focus (not just on first
// mount) — React Navigation keeps nested-stack state alive across
// navigating away and back, so a seller who was deep inside e.g.
// SellerProductList when an admin locked their dashboard would otherwise
// never see this gate on their next visit. Wrapping the whole navigator
// (rather than gating only SellerDashboardScreen) closes that gap.
const SellerAccessGate = () => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const navigation = useNavigation();
  const [status, setStatus] = useState<SellerStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      sellerApi
        .getStatus()
        .then((res) => {
          if (active) setStatus(res.data);
        })
        .catch((e) => {
          logger.error('SellerAccessGate: getStatus error', e);
          // Fail open on a network hiccup rather than locking out a seller
          // who simply has no connectivity right now.
          if (active) setStatus({ suspended: false, reason: null, startedAt: null });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  if (loading || !status) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      </SafeAreaView>
    );
  }

  if (!status.suspended) {
    return <SellerNavigator />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
        <View style={[styles.iconBox, { backgroundColor: SEMANTIC.dangerBg }]}>
          <Ionicons name="lock-closed" size={40} color={SEMANTIC.danger} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Seller Account Locked</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Your seller dashboard has been locked by SmartMart's team following a review of reports
          against your store. You cannot manage products, orders, or withdrawals while it is locked.
        </Text>

        {status.reason ? (
          <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Reason</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{status.reason}</Text>
          </View>
        ) : null}
        {status.startedAt ? (
          <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Locked Since</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {new Date(status.startedAt).toLocaleDateString()}
            </Text>
          </View>
        ) : null}

        <View style={[styles.noteBox, { backgroundColor: colors.primary + '12' }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={[styles.noteText, { color: colors.primary }]}>
            You can still browse and buy as a customer — only your seller account is affected.
          </Text>
        </View>

        <Button title="Go Back" onPress={() => navigation.goBack()} variant="secondary" style={styles.backBtn} />
      </View>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    loader: { flex: 1 },
    content: { flex: 1, padding: SPACING.xl, alignItems: 'center', justifyContent: 'center' },
    iconBox: {
      width: 84,
      height: 84,
      borderRadius: RADIUS.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.lg,
    },
    title: { fontSize: FONT_SIZE.hero, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    body: {
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
      lineHeight: 20,
      marginTop: SPACING.sm,
      marginBottom: SPACING.lg,
    },
    detailCard: {
      width: '100%',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    detailLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textTransform: 'uppercase', letterSpacing: 0.5 },
    detailValue: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs, lineHeight: 20 },
    noteBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginTop: SPACING.sm,
      marginBottom: SPACING.xl,
      width: '100%',
    },
    noteText: { flex: 1, fontSize: FONT_SIZE.sm, lineHeight: 18, fontWeight: FONT_WEIGHT.medium },
    backBtn: { width: '100%' },
  });

export default SellerAccessGate;
