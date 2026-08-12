import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import NotificationsListView from '../../../components/notifications/NotificationsListView';
import { resolveNotificationTarget } from '../../notifications/utils/resolveNotificationTarget';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerNotifications'>;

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
        canViewRelated={(data) => {
          const resolved = resolveNotificationTarget(data, { role: 'seller' });
          return !!resolved && resolved.stack === 'seller' && !!resolved.screen;
        }}
        onViewRelated={(data) => {
          const resolved = resolveNotificationTarget(data, { role: 'seller' });
          if (!resolved || resolved.stack !== 'seller' || !resolved.screen) return;
          navigation.navigate({ name: resolved.screen, params: resolved.params } as never);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default SellerNotificationsScreen;
