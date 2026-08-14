import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import ScreenHeader from '../../../components/common/ScreenHeader';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { useRefresh } from '../../../hooks/useRefresh';
import { authApi, HonorScoreData, HonorScoreEvent } from '../../../features/auth/api/authApi';
import { honorScoreBand, getHonorScoreReasonCopy } from '../../../utils/honorScore';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<RootStackParamList, 'HonorScore'>;

const formatEventDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

const HonorScoreScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [data, setData] = useState<HonorScoreData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const result = await authApi.getHonorScore();
      setData(result);
      setHasError(false);
    } catch (error) {
      logger.error('HonorScoreScreen: fetch error', error);
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchData();
    }, [fetchData]),
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Honor Score" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  if (hasError || !data) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Honor Score" />
        <ErrorState title="Could not load your honor score" onRetry={fetchData} />
      </SafeAreaView>
    );
  }

  const band = honorScoreBand(data.score);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Honor Score" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={[styles.scoreCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.scoreCircle, { borderColor: band.color, backgroundColor: band.color + '14' }]}>
            <Text style={[styles.scoreValue, { color: band.color }]}>{data.score}</Text>
            <Text style={[styles.scoreMax, { color: colors.textSecondary }]}>/ 100</Text>
          </View>
          <View style={[styles.scoreBadge, { backgroundColor: band.color + '1A' }]}>
            <Text style={[styles.scoreBadgeText, { color: band.color }]}>{band.label}</Text>
          </View>
          <Text style={[styles.scoreExplainer, { color: colors.textSecondary }]}>
            Your Honor Score reflects your trustworthiness as a SmartMart user — it starts at 100
            and changes based on your activity below.
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('HonorScoreHowItWorks')}
          activeOpacity={0.7}
          style={styles.policyLinkRow}
        >
          <Text style={[styles.policyLinkText, { color: colors.primary }]}>How It Works</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>History</Text>
        {data.history.length === 0 ? (
          <EmptyState icon="time-outline" title="No score changes yet" subtitle="Your Honor Score history will appear here." />
        ) : (
          <View style={styles.historyList}>
            {data.history.map((event: HonorScoreEvent) => {
              const copy = getHonorScoreReasonCopy(event.reason);
              const isPositive = event.delta > 0;
              const deltaColor = isPositive ? '#16A34A' : '#EF4444';
              return (
                <View
                  key={event._id}
                  style={[styles.historyRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <View style={[styles.historyIconBox, { backgroundColor: deltaColor + '18' }]}>
                    <Ionicons name={copy.icon as any} size={18} color={deltaColor} />
                  </View>
                  <View style={styles.historyText}>
                    <Text style={[styles.historyTitle, { color: colors.text }]}>{copy.label}</Text>
                    {event.note ? (
                      <Text style={[styles.historyNote, { color: colors.textSecondary }]} numberOfLines={2}>
                        {event.note}
                      </Text>
                    ) : null}
                    <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
                      {formatEventDate(event.createdAt)}
                    </Text>
                  </View>
                  <Text style={[styles.historyDelta, { color: deltaColor }]}>
                    {isPositive ? `+${event.delta}` : event.delta}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { justifyContent: 'flex-start' },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    scoreCard: {
      alignItems: 'center',
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.lg,
      ...shadow(1),
    },
    scoreCircle: {
      width: 120,
      height: 120,
      borderRadius: 60,
      borderWidth: 4,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.md,
    },
    scoreValue: { fontSize: FONT_SIZE['4xl'], fontWeight: FONT_WEIGHT.bold },
    scoreMax: { fontSize: FONT_SIZE.sm, marginTop: -SPACING.xxs },
    scoreBadge: {
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.pill,
      marginBottom: SPACING.sm,
    },
    scoreBadgeText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
    scoreExplainer: {
      fontSize: FONT_SIZE.sm,
      textAlign: 'center',
      lineHeight: 18,
    },
    sectionTitle: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.sm,
    },
    policyLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.xxs,
      marginBottom: SPACING.lg,
    },
    policyLinkText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    historyList: { gap: SPACING.sm },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      ...shadow(1),
    },
    historyIconBox: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.sm,
    },
    historyText: { flex: 1 },
    historyTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    historyNote: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    historyDate: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    historyDelta: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginLeft: SPACING.sm },
  });

export default HonorScoreScreen;
