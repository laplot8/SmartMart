import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, shadow } from '../../app/theme/design';
import Skeleton from './Skeleton';

interface ListRowSkeletonProps {
  /** How many placeholder rows to render. */
  count?: number;
  /** Show a small circular avatar/icon placeholder at the start of each row. */
  withAvatar?: boolean;
}

/**
 * Generic "table row" placeholder — a leading circle (optional) plus two
 * text lines, matching the shape most admin/seller/order list rows share
 * (name + secondary line, sometimes a leading avatar/icon).
 */
const ListRowSkeleton: React.FC<ListRowSkeletonProps> = ({ count = 5, withAvatar = false }) => {
  const { colors } = useTheme();
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {withAvatar && <Skeleton width={40} height={40} borderRadius={20} style={{ marginRight: SPACING.md }} />}
          <View style={styles.flex1}>
            <Skeleton width="60%" height={13} />
            <Skeleton width="40%" height={11} style={{ marginTop: SPACING.xs }} />
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    ...shadow(1),
  },
});

export default ListRowSkeleton;
