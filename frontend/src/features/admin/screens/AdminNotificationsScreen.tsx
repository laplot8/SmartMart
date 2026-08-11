import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import NotificationsListView from '../../../components/notifications/NotificationsListView';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminNotifications'>;

type NavTarget =
  | { screen: 'RefundRequests' }
  | { screen: 'AdminWithdrawals' }
  | { screen: 'AdminReports' }
  | { screen: 'Users'; params: { initialUserId: string } }
  | { screen: 'SellerApplications' };

// Pure — no navigation here — so it's safe to call during render (to decide
// whether the "View" button should show) as well as on the button's press.
const resolveTarget = (data: Record<string, unknown> | undefined, type: string): NavTarget | null => {
  if (!data) return null;
  if (type === 'refund') return { screen: 'RefundRequests' };
  if (type === 'withdrawal') return { screen: 'AdminWithdrawals' };
  if (type === 'report') {
    if (data.type === 'report_suspend_consideration' && typeof data.sellerId === 'string') {
      return { screen: 'Users', params: { initialUserId: data.sellerId } };
    }
    if (data.type === 'report_threshold') return { screen: 'AdminReports' };
  }
  if (type === 'seller' && data.type === 'seller_application_new') {
    return { screen: 'SellerApplications' };
  }
  return null;
};

const AdminNotificationsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <NotificationsListView
        target="admin"
        title="Notifications"
        emptyTitle="No notifications yet"
        emptySubtitle="Refund and withdrawal requests will show up here."
        viewActionLabel="View Request"
        canViewRelated={(data, type) => resolveTarget(data, type) !== null}
        onViewRelated={(data, type) => {
          const target = resolveTarget(data, type);
          if (!target) return;
          if (target.screen === 'RefundRequests') {
            navigation.navigate('RefundRequests');
          } else if (target.screen === 'AdminWithdrawals') {
            navigation.navigate('AdminWithdrawals');
          } else if (target.screen === 'AdminReports') {
            navigation.navigate('AdminReports');
          } else if (target.screen === 'Users') {
            navigation.navigate('Users', target.params);
          } else if (target.screen === 'SellerApplications') {
            navigation.navigate('SellerApplications');
          }
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default AdminNotificationsScreen;
