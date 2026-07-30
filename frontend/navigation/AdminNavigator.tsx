import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AdminDashboardScreen from '../screens/AdminDashboardScreen';
import UsersScreen from '../screens/UsersScreen';
import SellersScreen from '../screens/SellersScreen';
import AdminProductsScreen from '../screens/AdminProductsScreen';
import AdminOrdersScreen from '../screens/AdminOrdersScreen';
import CategoriesScreen from '../screens/CategoriesScreen';
import RefundRequestsScreen from '../screens/RefundRequestsScreen';
import CouponsScreen from '../screens/CouponsScreen';
import AdminAnalyticsScreen from '../screens/AdminAnalyticsScreen';
import AdminNotificationsScreen from '../screens/AdminNotificationsScreen';
import AdminSettingsScreen from '../screens/AdminSettingsScreen';

export type AdminStackParamList = {
  AdminDashboard: undefined;
  Users: undefined;
  Sellers: undefined;
  AdminProducts: undefined;
  AdminOrders: undefined;
  Categories: undefined;
  RefundRequests: undefined;
  Coupons: undefined;
  AdminAnalytics: undefined;
  AdminNotifications: undefined;
  AdminSettings: undefined;
};

const Stack = createNativeStackNavigator<AdminStackParamList>();

const AdminNavigator = () => {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '600' },
      }}
    >
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Dashboard' }} />
      <Stack.Screen name="Users" component={UsersScreen} options={{ title: 'Users' }} />
      <Stack.Screen name="Sellers" component={SellersScreen} options={{ title: 'Sellers' }} />
      <Stack.Screen name="AdminProducts" component={AdminProductsScreen} options={{ title: 'Products' }} />
      <Stack.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: 'Orders' }} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
      <Stack.Screen name="RefundRequests" component={RefundRequestsScreen} options={{ title: 'Refund Requests' }} />
      <Stack.Screen name="Coupons" component={CouponsScreen} options={{ title: 'Coupons' }} />
      <Stack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} options={{ title: 'Analytics' }} />
      <Stack.Screen name="AdminNotifications" component={AdminNotificationsScreen} options={{ title: 'Notifications' }} />
      <Stack.Screen name="AdminSettings" component={AdminSettingsScreen} options={{ title: 'Settings' }} />
    </Stack.Navigator>
  );
};

export default AdminNavigator;