import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi } from '../../../features/admin/api/adminApi';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { ReportCategory, reportCategoryLabel } from '../../../features/reports/api/reportApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminReports'>;

const CATEGORY_ICONS: Record<ReportCategory, string> = {
  misleading_listing: 'image-outline',
  counterfeit: 'alert-circle-outline',
  abusive_content: 'warning-outline',
  product_quality: 'construct-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

const AdminReportsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [categories, setCategories] = useState<{ category: ReportCategory; openCount: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getReportCategorySummary();
      setCategories(res.data.categories);
    } catch (e) {
      logger.error('AdminReportsScreen: fetchSummary error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchSummary();
    }, [fetchSummary]),
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Reports" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Reports are grouped by category. Open a section to review, reply to, and resolve reports
          of that type.
        </Text>

        {loading ? (
          <ListRowSkeleton count={5} withAvatar />
        ) : (
          categories.map((c) => (
            <TouchableOpacity
              key={c.category}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => navigation.navigate('AdminReportCategory', { category: c.category })}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.primary + '15' }]}>
                <Ionicons name={CATEGORY_ICONS[c.category]} size={24} color={colors.primary} />
              </View>
              <Text style={[styles.cardLabel, { color: colors.text }]}>{reportCategoryLabel(c.category)}</Text>
              {c.openCount > 0 && (
                <View style={[styles.countBadge, { backgroundColor: SEMANTIC.warning }]}>
                  <Text style={styles.countBadgeText}>{c.openCount}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    hint: { fontSize: FONT_SIZE.md, marginBottom: SPACING.lg },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
      gap: SPACING.md,
      ...shadow(1),
    },
    iconBox: { width: 44, height: 44, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
    cardLabel: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, flex: 1 },
    countBadge: { minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.xs },
    countBadgeText: { color: '#fff', fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  });

export default AdminReportsScreen;
