import { ComponentType } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTheme } from '../app/theme/ThemeContext';
import { useCart } from '../context/CartContext';
import { SEMANTIC, FONT_WEIGHT } from '../app/theme/design';
import HomeScreen from '../features/home/screens/HomeScreen';
import SearchScreen from '../features/search/screens/SearchScreen';
import CartScreen from '../features/cart/screens/CartScreen';
import ProfileScreen from '../features/customer/screens/ProfileScreen';
import Ionicons from 'react-native-vector-icons/Ionicons';

export type RootTabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  CartTab: undefined;
  ProfileTab: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const HomeIcon = ({ color, size }: { color: string; size: number }) => (
  <Ionicons name="home-outline" size={size} color={color} />
);

const SearchIcon = ({ color, size }: { color: string; size: number }) => (
  <Ionicons name="search-outline" size={size} color={color} />
);

const ProfileIcon = ({ color, size }: { color: string; size: number }) => (
  <Ionicons name="person-outline" size={size} color={color} />
);



const CartTabIcon = ({ color, size }: { color: string; size: number }) => {
  const { getTotalItems } = useCart();
  const cartCount = getTotalItems();
  return (
    <View style={styles.cartIconWrapper}>
      <Ionicons name="cart-outline" size={size} color={color} />
      {cartCount > 0 && (
        <View style={styles.cartBadge}>
          <Text style={styles.cartBadgeText}>
            {cartCount > 99 ? '99+' : cartCount}
          </Text>
        </View>
      )}
    </View>
  );
};

const BottomTabNavigator = () => {
  const { colors } = useTheme();

  const screenOptions = {
    headerShown: false,
    tabBarShowLabel: true,
    tabBarStyle: {
      backgroundColor: colors.card,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      height: 56,
      paddingTop: 0,
      paddingBottom: 6,
      elevation: 0,
      shadowColor: 'transparent',
      shadowOpacity: 0,
      shadowOffset: { width: 0, height: 0 },
      shadowRadius: 0,
    },
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarLabelStyle: { fontSize: 12, fontWeight: FONT_WEIGHT.medium },
  };

  return (
    <Tab.Navigator detachInactiveScreens screenOptions={screenOptions}>
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: HomeIcon,
        }}
      />
      <Tab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{
          tabBarLabel: 'Search',
          tabBarIcon: SearchIcon,
        }}
      />
      <Tab.Screen
        name="CartTab"
        component={CartScreen as ComponentType<any>}
        options={{
          tabBarLabel: 'Cart',
          tabBarIcon: CartTabIcon,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ProfileIcon,
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  cartIconWrapper: {
    position: 'relative',
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: SEMANTIC.danger,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
});

export default BottomTabNavigator;
