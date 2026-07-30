import React, { useMemo } from 'react';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { StatusBarManager } from '../components/StatusBarManager';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import SellerNavigator from './SellerNavigator';
import { SellerStackParamList } from './SellerNavigator';
import AdminNavigator from './AdminNavigator';
import { AdminStackParamList } from './AdminNavigator';
import SplashScreen from '../screens/SplashScreen';
import BottomTabNavigator from './BottomTabNavigator';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import CartScreen from '../screens/CartScreen';
import NotificationScreen from '../screens/NotificationScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import CategoryDetailScreen from '../screens/CategoryDetailScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import MyOrdersScreen from '../screens/MyOrdersScreen';
import ShippingAddressScreen from '../screens/ShippingAddressScreen';
import PaymentMethodsScreen from '../screens/PaymentMethodsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import CustomerServiceScreen from '../screens/CustomerServiceScreen';
import AboutScreen from '../screens/AboutScreen';
import TermsScreen from '../screens/TermsScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import WishlistScreen from '../screens/WishlistScreen';
import OrderTrackingScreen from '../screens/OrderTrackingScreen';
import OrderDetailsScreen from '../screens/OrderDetailsScreen';
import ReviewsScreen from '../screens/ReviewsScreen';
import OTPVerificationScreen from '../screens/OTPVerificationScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import ChooseRoleScreen from '../screens/ChooseRoleScreen';
import ComponentPreviewScreen from '../screens/ComponentPreviewScreen';
import { useTheme } from '../theme/ThemeContext';
import { Product } from '../data/Products';
import { CartItem } from '../context/CartContext';

export type RootStackParamList = {
  Splash: undefined;
  Main: undefined;
  ProductDetail: { product: Product };
  Cart: undefined;
  CategoryDetail: { categoryName: string };
  Login: { from?: string; returnTo?: string };
  Register: { from?: string; returnTo?: string };
  Notification: undefined;
  Checkout:
    | { mode: 'cart'; cartItems: CartItem[] }
    | { mode: 'buynow'; product: Product; quantity: number };
  MyOrders: undefined;
  ShippingAddress: undefined;
  PaymentMethods: undefined;
  Settings: undefined;
  EditProfile: undefined;
  ChangePassword: undefined;
  CustomerService: undefined;
  About: undefined;
  Terms: undefined;
  Privacy: undefined;
  Wishlist: undefined;
  OrderTracking: { orderId: string };
  OrderDetails: { orderId: string };
  Reviews: { productId: string; productName: string };
  OTPVerification: { email: string; from: string };
  ForgotPassword: undefined;
  ResetPassword: { email: string; otp: string };
  ChooseRole: { from?: string };
  Seller: undefined;
  Admin: undefined;
  ComponentPreview: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const { colors, isDark } = useTheme();

  const navigationTheme = useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      colors: {
        ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
        background: colors.background,
        card: colors.card,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
      },
    }),
    [isDark, colors.background, colors.card, colors.text, colors.border, colors.primary],
  );

  return (
    <>
      <NavigationContainer theme={navigationTheme}>
        <StatusBarManager />
        <Stack.Navigator
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Main" component={BottomTabNavigator} />
          <Stack.Screen name="Notification" component={NotificationScreen} />
          <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
          <Stack.Screen name="Cart" component={CartScreen} />
          <Stack.Screen
            name="CategoryDetail"
            component={CategoryDetailScreen}
          />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="Checkout" component={CheckoutScreen} />
          <Stack.Screen name="MyOrders" component={MyOrdersScreen} />
          <Stack.Screen
            name="ShippingAddress"
            component={ShippingAddressScreen}
          />
          <Stack.Screen
            name="PaymentMethods"
            component={PaymentMethodsScreen}
          />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen
            name="ChangePassword"
            component={ChangePasswordScreen}
          />
          <Stack.Screen
            name="CustomerService"
            component={CustomerServiceScreen}
          />
          <Stack.Screen name="About" component={AboutScreen} />
          <Stack.Screen name="Terms" component={TermsScreen} />
          <Stack.Screen name="Privacy" component={PrivacyScreen} />
          <Stack.Screen name="Wishlist" component={WishlistScreen} />
          <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} />
          <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
          <Stack.Screen name="Reviews" component={ReviewsScreen} />
          <Stack.Screen name="OTPVerification" component={OTPVerificationScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          <Stack.Screen name="ChooseRole" component={ChooseRoleScreen} />
<Stack.Screen name="Seller" component={SellerNavigator} />
           <Stack.Screen name="Admin" component={AdminNavigator} />
           {__DEV__ ? <Stack.Screen name="ComponentPreview" component={ComponentPreviewScreen} /> : null}
         </Stack.Navigator>
      </NavigationContainer>
      <Toast />
    </>
  );
};

export default AppNavigator;
