import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import NotificationsListView from '../../../components/notifications/NotificationsListView';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerNotifications'>;

type NavTarget =
  | { screen: 'SellerOrderDetails'; params: { orderId: string } }
  | { screen: 'Withdraw' }
  | { screen: 'EditProduct'; params: { productId: string } }
  | { screen: 'ShopProfile' }
  | { screen: 'SellerReports'; params: { reportId: string } };

// Pure — no navigation here — so it's safe to call during render (to decide
// whether the "View" button should show) as well as on the button's press.
const resolveTarget = (data: Record<string, unknown> | undefined, type: string): NavTarget | null => {
  if (!data) return null;
  // New-order and order-cancelled notifications are typed 'seller' at the
  // top level (with data.type: 'new_order' / 'order_cancelled_seller');
  // order-received notifications are typed 'order' directly — all carry
  // data.orderId.
  if (
    data.orderId &&
    (type === 'order' || data.type === 'new_order' || data.type === 'order_cancelled_seller')
  ) {
    return { screen: 'SellerOrderDetails', params: { orderId: String(data.orderId) } };
  }
  if (type === 'withdrawal') {
    return { screen: 'Withdraw' };
  }
  if (type === 'seller') {
    if ((data.type === 'new_review' || data.type === 'low_stock') && data.productId) {
      return { screen: 'EditProduct', params: { productId: String(data.productId) } };
    }
    if (data.type === 'seller_status') {
      return { screen: 'ShopProfile' };
    }
  }
  // Covers both a new report against your product (data.type: 'new_report')
  // and admin replying to a thread (data.type: 'report_reply') — both carry
  // a reportId. The general "you have N open reports" strike warning has no
  // single report to jump to, so it deliberately falls through to null.
  if (type === 'report' && data.reportId) {
    return { screen: 'SellerReports', params: { reportId: String(data.reportId) } };
  }
  return null;
};

const SellerNotificationsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <NotificationsListView
        target="seller"
        title="Notifications"
        emptyTitle="No notifications yet"
        emptySubtitle="New orders and withdrawal updates will show up here."
        viewActionLabel="View Details"
        canViewRelated={(data, type) => resolveTarget(data, type) !== null}
        onViewRelated={(data, type) => {
          const target = resolveTarget(data, type);
          if (!target) return;
          if (target.screen === 'SellerOrderDetails') {
            navigation.navigate('SellerOrderDetails', target.params);
          } else if (target.screen === 'Withdraw') {
            navigation.navigate('Withdraw');
          } else if (target.screen === 'EditProduct') {
            navigation.navigate('EditProduct', target.params);
          } else if (target.screen === 'ShopProfile') {
            navigation.navigate('ShopProfile');
          } else if (target.screen === 'SellerReports') {
            navigation.navigate('SellerReports', target.params);
          }
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default SellerNotificationsScreen;
