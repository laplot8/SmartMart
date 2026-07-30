import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../app/theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import SellerDashboardScreen from '../features/seller/screens/SellerDashboardScreen';
import SellerAnalyticsScreen from '../features/analytics/screens/SellerAnalyticsScreen';
import SellerProductListScreen from '../features/seller/screens/SellerProductListScreen';
import AddProductScreen from '../features/seller/screens/AddProductScreen';
import EditProductScreen from '../features/seller/screens/EditProductScreen';
import SellerOrderListScreen from '../features/seller/screens/SellerOrderListScreen';
import SellerOrderDetailsScreen from '../features/seller/screens/SellerOrderDetailsScreen';
import SellerCustomersScreen from '../features/seller/screens/SellerCustomersScreen';
import SellerEarningsScreen from '../features/seller/screens/SellerEarningsScreen';
import WithdrawScreen from '../features/seller/screens/WithdrawScreen';
import ShopProfileScreen from '../features/seller/screens/ShopProfileScreen';
import SellerSettingsScreen from '../features/seller/screens/SellerSettingsScreen';

export type SellerStackParamList = {
  SellerDashboard: undefined;
  SellerAnalytics: undefined;
  SellerProductList: undefined;
  AddProduct: undefined;
  EditProduct: { productId: string };
  SellerOrderList: undefined;
  SellerOrderDetails: { orderId: string };
  SellerCustomers: undefined;
  SellerEarnings: undefined;
  Withdraw: undefined;
  ShopProfile: undefined;
  SellerSettings: undefined;
};

const Stack = createNativeStackNavigator<SellerStackParamList>();

const SellerNavigator = () => {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '600' },
      }}
    >
      <Stack.Screen name="SellerDashboard" component={SellerDashboardScreen} options={{ title: 'Dashboard' }} />
      <Stack.Screen name="SellerAnalytics" component={SellerAnalyticsScreen} options={{ title: 'Analytics' }} />
      <Stack.Screen name="SellerProductList" component={SellerProductListScreen} options={{ title: 'Products' }} />
      <Stack.Screen name="AddProduct" component={AddProductScreen} options={{ title: 'Add Product' }} />
      <Stack.Screen name="EditProduct" component={EditProductScreen} options={{ title: 'Edit Product' }} />
      <Stack.Screen name="SellerOrderList" component={SellerOrderListScreen} options={{ title: 'Orders' }} />
      <Stack.Screen name="SellerOrderDetails" component={SellerOrderDetailsScreen} options={{ title: 'Order Details' }} />
      <Stack.Screen name="SellerCustomers" component={SellerCustomersScreen} options={{ title: 'Customers' }} />
      <Stack.Screen name="SellerEarnings" component={SellerEarningsScreen} options={{ title: 'Earnings' }} />
      <Stack.Screen name="Withdraw" component={WithdrawScreen} options={{ title: 'Withdraw' }} />
      <Stack.Screen name="ShopProfile" component={ShopProfileScreen} options={{ title: 'Shop Profile' }} />
      <Stack.Screen name="SellerSettings" component={SellerSettingsScreen} options={{ title: 'Settings' }} />
    </Stack.Navigator>
  );
};

export default SellerNavigator;