import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  FlatList,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useWishlist } from '../../../context/WishlistContext';
import { MappedWishlistProduct } from '../api/wishlistApi';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import RatingStars from '../../../components/common/RatingStars';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'Wishlist'>;

const WishlistScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const navigation = useNavigation<any>();
  const { products, loading, toggleWishlist, refreshWishlist } = useWishlist();

  useFocusEffect(
    useCallback(() => {
      refreshWishlist();
    }, [refreshWishlist]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await refreshWishlist();
    }, [refreshWishlist]),
  );

  const renderItem = ({ item }: { item: MappedWishlistProduct }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity
        style={styles.favButton}
        onPress={() => toggleWishlist(item)}
        activeOpacity={0.7}
      >
        <Ionicons name="heart" size={22} color={SEMANTIC.danger} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.cardContent}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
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
            <RatingStars rating={item.rating} reviewCount={item.reviewCount} size={13} />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Wishlist" />
      {loading ? (
        <ModalScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={5} withAvatar />
        </ModalScrollView>
      ) : products.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="Your wishlist is empty"
          subtitle="Tap the heart icon on any product to save it here"
        />
      ) : (
        <FlatList
          data={products}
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
    loadingIndicator: {
      marginTop: SPACING.xl,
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