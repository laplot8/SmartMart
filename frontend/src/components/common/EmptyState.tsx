import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface EmptyStateProps {
  icon?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}


const EmptyState = ({ icon, title, subtitle, action }: EmptyStateProps) => {
  const { colors } = useTheme();
  // Most call sites render this inside a ScrollView/FlatList — content that
  // sizes to its own height, not the screen's — so `flex: 1` alone has
  // nothing to fill against and the state ends up hugging the top instead
  // of sitting in the middle of the screen. A window-relative minHeight
  // gives it real space to center within regardless of what it's nested
  // inside, without every one of this component's 25+ call sites having to
  // restructure their scroll container just for this.
  const { height } = useWindowDimensions();
  return (
    <View style={[styles.container, { minHeight: height * 0.6 }]}>
      {icon ? (
        <Ionicons
          name={icon}
          size={56}
          color={colors.textSecondary}
          style={{ marginBottom: SPACING.md }}
        />
      ) : null}
      <Text style={[styles.title, { color: colors.textSecondary }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.screen,
  },
  title: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  action: {
    marginTop: SPACING.md,
  },
});

export default EmptyState;
