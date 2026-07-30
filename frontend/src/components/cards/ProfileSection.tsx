import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
} from '../../app/theme/design';
import ProfileMenuItem from './ProfileMenuItem';

export interface ProfileSectionItem {
  icon: string;
  label: string;
  onPress: () => void;
}

interface ProfileSectionProps {
  
  title?: string;
  items: ProfileSectionItem[];
}


const ProfileSection = ({ title, items }: ProfileSectionProps) => {
  const { colors } = useTheme();
  const styles = createStyles();

  if (!items || items.length === 0) return null;

  return (
    <View style={styles.section}>
      {title ? (
        <Text style={[styles.title, { color: colors.textSecondary }]}>
          {title}
        </Text>
      ) : null}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {items.map((item, index) => (
          <View key={item.label}>
            {index > 0 && (
              <View style={[styles.separator, { backgroundColor: colors.border }]} />
            )}
            <ProfileMenuItem
              icon={item.icon}
              label={item.label}
              onPress={item.onPress}
            />
          </View>
        ))}
      </View>
    </View>
  );
};

const createStyles = () =>
  StyleSheet.create({
    section: {
      marginTop: SPACING.md,
    },
    title: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      paddingHorizontal: SPACING.screen,
      marginBottom: SPACING.sm,
    },
    card: {
      width: '100%',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      overflow: 'hidden',
    },
    separator: {
      height: 1,
      marginHorizontal: SPACING.lg,
    },
  });

export default ProfileSection;
