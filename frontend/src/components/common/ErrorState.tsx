import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Button from '../buttons/Button';

interface ErrorStateProps {
  title?: string;
  message?: string;
  icon?: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: React.ReactNode;
}

const ErrorState = ({
  title = 'Something went wrong',
  message = 'An error occurred. Please try again.',
  icon = 'alert-circle-outline',
  onRetry,
  retryLabel = 'Retry',
  action,
}: ErrorStateProps) => {
  const { colors } = useTheme();
  // Same reasoning as EmptyState: this is almost always rendered inside a
  // ScrollView/FlatList (content-sized, not screen-sized), so `flex: 1`
  // has no real height to center within on its own.
  const { height } = useWindowDimensions();

  return (
    <View style={[styles.container, { minHeight: height * 0.6 }]}>
      <Ionicons name={icon} size={48} color={SEMANTIC.danger} />
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry ? (
        <Button title={retryLabel} onPress={onRetry} variant="primary" />
      ) : null}
      {action ? action : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xxl,
    gap: SPACING.md,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },
  message: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default ErrorState;