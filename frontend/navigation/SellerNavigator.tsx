import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import SellerDashboardScreen from '../screens/SellerDashboardScreen';
import SellerAnalyticsScreen from '../screens/SellerAnalyticsScreen';
import SellerProductListScreen from '../screens/SellerProductListScreen';
import AddProductScreen from '../screens/AddProductScreen';
import EditProductScreen from '../screens/EditProductScreen';
import SellerOrderListScreen from '../screens/SellerOrderListScreen';
import SellerOrderDetailsScreen from '../screens/SellerOrderDetailsScreen';
import SellerCustomersScreen from '../screens/SellerCustomersScreen';
import SellerEarningsScreen from '../screens/SellerEarningsScreen';
import WithdrawScreen from '../screens/WithdrawScreen';
import ShopProfileScreen from '../screens/ShopProfileScreen';
import SellerSettingsScreen from '../screens/SellerSettingsScreen';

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