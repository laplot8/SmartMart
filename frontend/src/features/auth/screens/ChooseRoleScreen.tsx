import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'ChooseRole'>;

const ChooseRoleScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const handleSelect = (role: string) => {
    navigation.navigate('Register', { from: role });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
        <View style={styles.headerSection}>
          <Ionicons name="people-outline" size={64} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>
            Join as a
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.roleCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => handleSelect('customer')}
          activeOpacity={0.8}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.primary + '15' }]}>
            <Ionicons name="cart-outline" size={36} color={colors.primary} />
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleTitle, { color: colors.text }]}>
              Customer
            </Text>
            <Text style={[styles.roleDesc, { color: colors.textSecondary }]}>
              Browse products, shop, and track your orders
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.roleCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => handleSelect('seller')}
          activeOpacity={0.8}
        >
          <View style={[styles.iconBox, { backgroundColor: '#22C55E' + '15' }]}>
            <Ionicons name="storefront-outline" size={36} color="#22C55E" />
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleTitle, { color: colors.text }]}>
              Seller
            </Text>
            <Text style={[styles.roleDesc, { color: colors.textSecondary }]}>
              Apply to sell — list products, manage inventory, and grow your business (subject to a quick review)
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>
            Skip for now
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: SPACING.screen,
    },
    headerSection: {
      alignItems: 'center',
      marginBottom: SPACING.xxxl,
    },
    title: {
      fontSize: FONT_SIZE.hero,
      fontWeight: FONT_WEIGHT.bold,
      marginTop: SPACING.md,
    },
    roleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.xl,
      marginBottom: SPACING.lg,
      ...shadow(2),
    },
    iconBox: {
      width: 64,
      height: 64,
      borderRadius: RADIUS.lg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.lg,
    },
    roleInfo: {
      flex: 1,
    },
    roleTitle: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
    },
    roleDesc: {
      fontSize: FONT_SIZE.md,
      lineHeight: 18,
    },
    skipButton: {
      alignItems: 'center',
      padding: SPACING.lg,
      marginTop: SPACING.md,
    },
    skipText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.medium,
    },
  });

export default ChooseRoleScreen;