import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../app/theme/ThemeContext';
import AdminDashboardScreen from '../features/admin/screens/AdminDashboardScreen';
import UsersScreen from '../features/admin/screens/UsersScreen';
import PendingDeletionsScreen from '../features/admin/screens/PendingDeletionsScreen';
import SellersScreen from '../features/admin/screens/SellersScreen';
import AdminProductsScreen from '../features/admin/screens/AdminProductsScreen';
import AdminOrdersScreen from '../features/admin/screens/AdminOrdersScreen';
import CategoriesScreen from '../features/admin/screens/CategoriesScreen';
import RefundRequestsScreen from '../features/admin/screens/RefundRequestsScreen';
import CancelledOrdersScreen from '../features/admin/screens/CancelledOrdersScreen';
import AdminWithdrawalsScreen from '../features/admin/screens/AdminWithdrawalsScreen';
import CouponsScreen from '../features/admin/screens/CouponsScreen';
import AdminAnalyticsScreen from '../features/admin/screens/AdminAnalyticsScreen';
import AdminNotificationsScreen from '../features/admin/screens/AdminNotificationsScreen';
import AdminBannersScreen from '../features/admin/screens/AdminBannersScreen';
import AdminBroadcastScreen from '../features/admin/screens/AdminBroadcastScreen';
import AdminMenuScreen from '../features/admin/screens/AdminMenuScreen';
import AdminReportsScreen from '../features/admin/screens/AdminReportsScreen';
import AdminReportCategoryScreen from '../features/admin/screens/AdminReportCategoryScreen';
import SellerApplicationsScreen from '../features/admin/screens/SellerApplicationsScreen';
import CustomerChurnScreen from '../features/admin/screens/CustomerChurnScreen';
import UserInterestsScreen from '../features/admin/screens/UserInterestsScreen';
import { ReportCategory } from '../features/reports/api/reportApi';

export type AdminStackParamList = {
  AdminDashboard: undefined;
  AdminMenu: undefined;
  Users: { initialSearch?: string; initialUserId?: string } | undefined;
  PendingDeletions: undefined;
  AdminReports: undefined;
  AdminReportCategory: { category: ReportCategory };
  SellerApplications: undefined;
  Sellers: undefined;
  AdminProducts: undefined;
  AdminOrders: undefined;
  Categories: undefined;
  RefundRequests: undefined;
  CancelledOrders: undefined;
  AdminWithdrawals: undefined;
  Coupons: undefined;
  AdminAnalytics: { scrollTo?: string } | undefined;
  AdminNotifications: undefined;
  AdminBanners: undefined;
  AdminBroadcast: undefined;
  CustomerChurn: undefined;
  UserInterests: undefined;
};

const Stack = createNativeStackNavigator<AdminStackParamList>();

const AdminNavigator = () => {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '600' },
      }}
    >
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Dashboard' }} />
      <Stack.Screen name="AdminMenu" component={AdminMenuScreen} options={{ title: 'More' }} />
      <Stack.Screen name="Users" component={UsersScreen} options={{ title: 'Users' }} />
      <Stack.Screen name="PendingDeletions" component={PendingDeletionsScreen} options={{ title: 'Pending Deletions' }} />
      <Stack.Screen name="Sellers" component={SellersScreen} options={{ title: 'Sellers' }} />
      <Stack.Screen name="AdminProducts" component={AdminProductsScreen} options={{ title: 'Products' }} />
      <Stack.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: 'Orders' }} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
      <Stack.Screen name="RefundRequests" component={RefundRequestsScreen} options={{ title: 'Refund Requests' }} />
      <Stack.Screen name="CancelledOrders" component={CancelledOrdersScreen} options={{ title: 'Cancelled Orders' }} />
      <Stack.Screen name="AdminWithdrawals" component={AdminWithdrawalsScreen} options={{ title: 'Withdrawal Requests' }} />
      <Stack.Screen name="Coupons" component={CouponsScreen} options={{ title: 'Coupons' }} />
      <Stack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} options={{ title: 'Analytics' }} />
      <Stack.Screen name="AdminNotifications" component={AdminNotificationsScreen} options={{ title: 'Notifications' }} />
      <Stack.Screen name="AdminBanners" component={AdminBannersScreen} options={{ title: 'Home Banners' }} />
      <Stack.Screen name="AdminBroadcast" component={AdminBroadcastScreen} options={{ title: 'Send Notification' }} />
      <Stack.Screen name="CustomerChurn" component={CustomerChurnScreen} options={{ title: 'Customer Churn' }} />
      <Stack.Screen name="UserInterests" component={UserInterestsScreen} options={{ title: 'User Interests' }} />
      <Stack.Screen name="AdminReports" component={AdminReportsScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="AdminReportCategory" component={AdminReportCategoryScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="SellerApplications" component={SellerApplicationsScreen} options={{ title: 'Seller Applications' }} />
    </Stack.Navigator>
  );
};

export default AdminNavigator;