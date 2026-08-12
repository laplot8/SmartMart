import React from 'react';
import { StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ProfileSection from '../../../components/cards/ProfileSection';
import { SPACING } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminMenu'>;

const AdminMenuScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="More" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <ProfileSection
          title="Catalog"
          items={[
            { icon: 'cube-outline', label: 'Manage Products', onPress: () => navigation.navigate('AdminProducts') },
            { icon: 'grid-outline', label: 'Categories', onPress: () => navigation.navigate('Categories') },
            { icon: 'pricetag-outline', label: 'Coupons', onPress: () => navigation.navigate('Coupons') },
            { icon: 'images-outline', label: 'Home Banners', onPress: () => navigation.navigate('AdminBanners') },
          ]}
        />

        <ProfileSection
          title="Operations"
          items={[
            { icon: 'people-outline', label: 'Manage Users', onPress: () => navigation.navigate('Users') },
            { icon: 'time-outline', label: 'Pending Deletions', onPress: () => navigation.navigate('PendingDeletions') },
            { icon: 'clipboard-outline', label: 'View Orders', onPress: () => navigation.navigate('AdminOrders') },
            { icon: 'close-circle-outline', label: 'Cancelled Orders', onPress: () => navigation.navigate('CancelledOrders') },
            { icon: 'cash-back-outline', label: 'Refund Requests', onPress: () => navigation.navigate('RefundRequests') },
            { icon: 'cash-outline', label: 'Withdrawal Requests', onPress: () => navigation.navigate('AdminWithdrawals') },
            { icon: 'storefront-outline', label: 'Sellers', onPress: () => navigation.navigate('Sellers') },
            { icon: 'person-add-outline', label: 'Seller Applications', onPress: () => navigation.navigate('SellerApplications') },
            { icon: 'flag-outline', label: 'Reports', onPress: () => navigation.navigate('AdminReports') },
          ]}
        />

        <ProfileSection
          title="Insights & Communication"
          items={[
            { icon: 'stats-chart-outline', label: 'Analytics', onPress: () => navigation.navigate('AdminAnalytics') },
            { icon: 'megaphone-outline', label: 'Send Notification', onPress: () => navigation.navigate('AdminBroadcast') },
            { icon: 'trending-down-outline', label: 'Customer Churn', onPress: () => navigation.navigate('CustomerChurn') },
            { icon: 'heart-outline', label: 'User Interests', onPress: () => navigation.navigate('UserInterests') },
          ]}
        />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
});

export default AdminMenuScreen;
