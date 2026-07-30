import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  FlatList,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { products, Product } from '../../../constants/Products';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

const WISHLIST_KEY = '@wishlist_items';

type Props = NativeStackScreenProps<RootStackParamList, 'Wishlist'>;

const WishlistScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const loadWishlist = useCallback(async () => {
    try {
      const json = await AsyncStorage.getItem(WISHLIST_KEY);
      setWishlistIds(json ? JSON.parse(json) : []);
    } catch {
      setWishlistIds([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWishlist();
    }, [loadWishlist]),
  );

  const { refreshing, onRefresh } = useRefresh(loadWishlist);

  const toggleWishlist = async (productId: string) => {
    const updated = wishlistIds.includes(productId)
      ? wishlistIds.filter(id => id !== productId)
      : [...wishlistIds, productId];
    setWishlistIds(updated);
    await AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(updated));
  };

  const wishlistProducts = products.filter(p => wishlistIds.includes(p.id));

  const renderItem = ({ item }: { item: Product }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity
        style={styles.favButton}
        onPress={() => toggleWishlist(item.id)}
        activeOpacity={0.7}
      >
        <Ionicons name="heart" size={22} color={SEMANTIC.danger} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.cardContent}
        activeOpacity={0.8}
      >
        <Image source={item.image} style={styles.image} resizeMode="contain" />
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={[styles.price, { color: colors.primary }]}>
            ${item.priceNum.toFixed(2)}
          </Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color={SEMANTIC.star} />
            <Text style={[styles.rating, { color: colors.textSecondary }]}>
              {item.rating.toFixed(1)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Wishlist" />
      {wishlistProducts.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="Your wishlist is empty"
          subtitle="Tap the heart icon on any product to save it here"
        />
      ) : (
        <FlatList
          data={wishlistProducts}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    listContent: {
      padding: SPACING.screen,
    },
    card: {
      flexDirection: 'row',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      marginBottom: SPACING.md,
      overflow: 'hidden',
      ...shadow(1),
    },
    favButton: {
      position: 'absolute',
      top: SPACING.sm,
      right: SPACING.sm,
      zIndex: 1,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.9)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardContent: {
      flexDirection: 'row',
      flex: 1,
    },
    image: {
      width: 100,
      height: 100,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.surface,
    },
    info: {
      flex: 1,
      padding: SPACING.md,
      justifyContent: 'center',
    },
    name: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xs,
    },
    price: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
    },
    ratingRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    rating: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.medium,
      marginLeft: SPACING.xxs,
    },
  });

export default WishlistScreen;