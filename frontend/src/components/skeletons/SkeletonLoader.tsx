import React from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS } from '../../app/theme/design';

interface SkeletonLoaderProps {
  width?: string | number;
  height?: number;
  borderRadius?: number;
  flex?: number;
  style?: any;
}

const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width = '100%',
  height = 20,
  borderRadius = RADIUS.sm,
  style,
}) => {
  const { colors } = useTheme();
  const shimmerAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmerAnim]);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-0.3, 0.3],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          width,
          height,
          backgroundColor: colors.border,
          borderRadius,
          transform: [{ translateX }],
        },
        style,
      ]}
    />
  );
};

export const SkeletonText = () => (
  <View style={styles.row}>
    <SkeletonLoader width="60%" height={14} />
    <SkeletonLoader width="40%" height={14} />
  </View>
);

export const SkeletonCard = () => (
  <View style={styles.card}>
    <SkeletonLoader width="100%" height={120} borderRadius={RADIUS.md} />
    <View style={styles.cardBody}>
      <SkeletonLoader width="80%" height={16} />
      <SkeletonLoader width="50%" height={12} style={{ marginTop: SPACING.sm }} />
      <SkeletonLoader width="30%" height={14} style={{ marginTop: SPACING.md }} />
    </View>
  </View>
);

export const SkeletonTable = ({ rows = 5 }: { rows?: number }) => (
  <View>
    {Array.from({ length: rows }).map((_, i) => (
      <View key={i} style={styles.tableRow}>
        <SkeletonLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <SkeletonLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <SkeletonLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <SkeletonLoader width={60} height={12} />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  container: {
    opacity: 0.4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  card: {
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
    overflow: 'hidden',
  },
  cardBody: {
    padding: SPACING.md,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
});

export default SkeletonLoader;