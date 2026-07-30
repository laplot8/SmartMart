import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../app/theme/design';

interface ProfileHeaderProps {
  isGuest: boolean;
  name?: string;
  email?: string;
  photo: string | null;
  onEditPress: () => void;
}


const ProfileHeader = ({
  isGuest,
  name,
  email,
  photo,
  onEditPress,
}: ProfileHeaderProps) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);

  return (
    <View>
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('profile.title')}
          </Text>
      </View>

      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View
          style={[styles.avatarContainer, { backgroundColor: colors.surface }]}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatarImage} />
          ) : isGuest ? (
            <Ionicons
              name="person-outline"
              size={36}
              color={colors.primary}
            />
          ) : (
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {name?.charAt(0).toUpperCase() || 'U'}
            </Text>
          )}
        </View>

        <View style={styles.profileInfo}>
          {isGuest ? (
            <>
              <Text style={[styles.name, { color: colors.text }]}>
                Guest User
              </Text>
              <Text style={[styles.email, { color: colors.textSecondary }]}>
                You are exploring as a guest
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
              <Text style={[styles.email, { color: colors.textSecondary }]}>
                {email}
              </Text>
            </>
          )}
        </View>

        {!isGuest && (
          <TouchableOpacity style={styles.editChip} onPress={onEditPress}>
            <Ionicons name="create-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    headerBar: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
    },
    headerTitle: {
      color: colors.text,
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.md,
      marginHorizontal: SPACING.screen,
      marginTop: SPACING.sm,
      marginBottom: SPACING.xxs,
    },
    profileInfo: {
      flex: 1,
      marginLeft: SPACING.md,
      justifyContent: 'center',
    },
    editChip: {
      padding: SPACING.xs,
      marginLeft: SPACING.sm,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.surface,
    },
    avatarContainer: {
      width: 76,
      height: 76,
      borderRadius: 38,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: colors.primary,
      overflow: 'hidden',
      ...shadow(2),
    },
    avatarText: { fontSize: 32, fontWeight: FONT_WEIGHT.bold },
    avatarImage: {
      width: '100%',
      height: '100%',
    },
    name: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      color: colors.text,
      marginBottom: SPACING.xxs,
    },
    email: {
      fontSize: FONT_SIZE.md,
      color: colors.textSecondary,
    },
  });

export default ProfileHeader;
