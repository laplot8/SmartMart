import React, { useMemo } from 'react';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  NavigatorScreenParams,
} from '@react-navigation/native';
import { StatusBarManager } from '../components/common/StatusBarManager';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import { SellerStackParamList } from './SellerNavigator';
import SellerAccessGate from './SellerAccessGate';
import AdminNavigator, { AdminStackParamList } from './AdminNavigator';
import SplashScreen from '../features/auth/screens/SplashScreen';
import BottomTabNavigator, { RootTabParamList } from './BottomTabNavigator';
import ProductDetailScreen from '../features/products/screens/ProductDetailScreen';
import CartScreen from '../features/cart/screens/CartScreen';
import NotificationScreen from '../features/notifications/screens/NotificationScreen';
import LoginScreen from '../features/auth/screens/LoginScreen';
import RegisterScreen from '../features/auth/screens/RegisterScreen';
import CategoryDetailScreen from '../features/categories/screens/CategoryDetailScreen';
import AllCategoriesScreen from '../features/categories/screens/AllCategoriesScreen';
import BestSellersScreen from '../features/products/screens/BestSellersScreen';
import CheckoutScreen from '../features/checkout/screens/CheckoutScreen';
import MyOrdersScreen from '../features/orders/screens/MyOrdersScreen';
import ShippingAddressScreen from '../features/addresses/screens/ShippingAddressScreen';
import PaymentMethodsScreen from '../features/paymentMethods/screens/PaymentMethodsScreen';
import SettingsScreen from '../features/customer/screens/SettingsScreen';
import EditProfileScreen from '../features/customer/screens/EditProfileScreen';
import ChangePasswordScreen from '../features/customer/screens/ChangePasswordScreen';
import CustomerServiceScreen from '../features/support/screens/CustomerServiceScreen';
import AboutScreen from '../features/support/screens/AboutScreen';
import TermsScreen from '../features/support/screens/TermsScreen';
import PrivacyScreen from '../features/support/screens/PrivacyScreen';
import WishlistScreen from '../features/wishlist/screens/WishlistScreen';
import OrderTrackingScreen from '../features/orders/screens/OrderTrackingScreen';
import OrderDetailsScreen from '../features/orders/screens/OrderDetailsScreen';
import RefundRequestScreen from '../features/orders/screens/RefundRequestScreen';
import RefundPolicyScreen from '../features/orders/screens/RefundPolicyScreen';
import CancelOrderScreen from '../features/orders/screens/CancelOrderScreen';
import ReviewsScreen from '../features/reviews/screens/ReviewsScreen';
import MyReviewsScreen from '../features/reviews/screens/MyReviewsScreen';
import ReportProductScreen from '../features/reports/screens/ReportProductScreen';
import MyReportsScreen from '../features/reports/screens/MyReportsScreen';
import SellerApplicationScreen from '../features/auth/screens/SellerApplicationScreen';
import SellerTermsScreen from '../features/support/screens/SellerTermsScreen';
import OTPVerificationScreen from '../features/auth/screens/OTPVerificationScreen';
import ForgotPasswordScreen from '../features/auth/screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../features/auth/screens/ResetPasswordScreen';
import ChooseRoleScreen from '../features/auth/screens/ChooseRoleScreen';
import HonorScoreScreen from '../features/customer/screens/HonorScoreScreen';
import HonorScoreHowItWorksScreen from '../features/customer/screens/HonorScoreHowItWorksScreen';
import ComponentPreviewScreen from '../features/dev/screens/ComponentPreviewScreen';
import { useTheme } from '../app/theme/ThemeContext';
import { Product } from '../constants/Products';
import { CartItem } from '../context/CartContext';
import { navigationRef, flushPendingNavigation } from './RootNavigation';

export type RootStackParamList = {
  Splash: undefined;
  Main: NavigatorScreenParams<RootTabParamList> | undefined;
  ProductDetail: { productId: string };
  Cart: undefined;
  CategoryDetail: { categoryName: string };
  AllCategories: undefined;
  BestSellers: undefined;
  Login: { from?: string; returnTo?: string };
  Register: { from?: string; returnTo?: string };
  Notification: undefined;
  Checkout:
    | { mode: 'cart'; cartItems: CartItem[] }
    | { mode: 'buynow'; product: Product; quantity: number };
  MyOrders: { orderId?: string } | undefined;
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
  RefundRequest: { orderId: string };
  RefundPolicy: undefined;
  CancelOrder: { orderId: string };
  Reviews: { productId: string; productName: string };
  MyReviews: undefined;
  ReportProduct: { productId: string; productName: string };
  MyReports: { reportId?: string } | undefined;
  SellerApplication: undefined;
  SellerTerms: undefined;
  OTPVerification: { email: string; from: string; intendedRole?: 'customer' | 'seller' };
  ForgotPassword: undefined;
  ResetPassword: { email: string; otp: string };
  ChooseRole: { from?: string };
  HonorScore: undefined;
  HonorScoreHowItWorks: undefined;
  Seller: NavigatorScreenParams<SellerStackParamList> | undefined;
  Admin: NavigatorScreenParams<AdminStackParamList> | undefined;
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
      <NavigationContainer
        ref={navigationRef}
        theme={navigationTheme}
        onReady={flushPendingNavigation}
      >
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
          <Stack.Screen name="AllCategories" component={AllCategoriesScreen} />
          <Stack.Screen name="BestSellers" component={BestSellersScreen} />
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
          <Stack.Screen name="RefundRequest" component={RefundRequestScreen} />
          <Stack.Screen name="RefundPolicy" component={RefundPolicyScreen} />
          <Stack.Screen name="CancelOrder" component={CancelOrderScreen} />
          <Stack.Screen name="Reviews" component={ReviewsScreen} />
          <Stack.Screen name="MyReviews" component={MyReviewsScreen} />
          <Stack.Screen name="ReportProduct" component={ReportProductScreen} />
          <Stack.Screen name="MyReports" component={MyReportsScreen} />
          <Stack.Screen name="SellerApplication" component={SellerApplicationScreen} />
          <Stack.Screen name="SellerTerms" component={SellerTermsScreen} />
          {/* gestureEnabled: false — the header is already hidden app-wide
              (screenOptions above), but native-stack still allows the
              iOS/Android edge-swipe-back gesture (with its own back-arrow
              affordance) unless explicitly turned off per screen. Swiping
              away mid-verification would abandon a code that's already been
              sent, so it's disabled here specifically. */}
          <Stack.Screen
            name="OTPVerification"
            component={OTPVerificationScreen}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          <Stack.Screen name="ChooseRole" component={ChooseRoleScreen} />
          <Stack.Screen name="HonorScore" component={HonorScoreScreen} />
          <Stack.Screen name="HonorScoreHowItWorks" component={HonorScoreHowItWorksScreen} />
          <Stack.Screen name="Seller" component={SellerAccessGate} />
           <Stack.Screen name="Admin" component={AdminNavigator} />
           {__DEV__ ? <Stack.Screen name="ComponentPreview" component={ComponentPreviewScreen} /> : null}
         </Stack.Navigator>
      </NavigationContainer>
      <Toast />
    </>
  );
};

export default AppNavigator;
