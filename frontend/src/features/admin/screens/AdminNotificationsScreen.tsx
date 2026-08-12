import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import NotificationsListView from '../../../components/notifications/NotificationsListView';
import { resolveNotificationTarget } from '../../notifications/utils/resolveNotificationTarget';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminNotifications'>;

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
        canViewRelated={(data) => {
          const resolved = resolveNotificationTarget(data);
          return !!resolved && resolved.stack === 'admin' && !!resolved.screen;
        }}
        onViewRelated={(data) => {
          const resolved = resolveNotificationTarget(data);
          if (!resolved || resolved.stack !== 'admin' || !resolved.screen) return;
          navigation.navigate({ name: resolved.screen, params: resolved.params } as never);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default AdminNotificationsScreen;
