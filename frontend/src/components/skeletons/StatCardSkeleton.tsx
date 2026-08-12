import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, shadow } from '../../app/theme/design';
import Skeleton from './Skeleton';

/** Mirrors StatCard's layout: title line, big value line, icon box. */
const StatCardSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <View style={styles.info}>
          <Skeleton width="60%" height={13} />
          <Skeleton width="45%" height={22} style={{ marginTop: SPACING.xs }} />
          <Skeleton width="35%" height={11} style={{ marginTop: SPACING.xxs }} />
        </View>
        <Skeleton width={48} height={48} borderRadius={RADIUS.md} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    minHeight: 140,
    justifyContent: 'center',
    ...shadow(2),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  info: {
    flex: 1,
    marginRight: SPACING.sm,
  },
});

export default StatCardSkeleton;
