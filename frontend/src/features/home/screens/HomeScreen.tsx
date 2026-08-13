import React, { useRef, useEffect, useCallback, useState } from 'react';
import { FlatList, Text, View, TouchableOpacity, StyleSheet, BackHandler, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Header from '../../../components/common/Header';
import Banner from '../../../components/common/Banner';
import CategoryCard from '../../../components/cards/CategoryCard';
import ProductCard from '../../../components/cards/ProductCard';
import BestSellerCard from '../../../components/cards/BestSellerCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import Skeleton from '../../../components/skeletons/Skeleton';
import ProductCardSkeleton from '../../../components/skeletons/ProductCardSkeleton';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useRefresh } from '../../../hooks/useRefresh';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, sectionTitleStyle, shadow } from '../../../app/theme/design';
import { productApi, mapProduct, MappedProduct } from '../../../features/products/api/productApi';
import { categoryApi, ApiCategory } from '../../../features/categories/api/categoryApi';
import { logger } from '../../../utils/logger';
import { useLanguage } from '../../../context/LanguageContext';

interface MappedCategory {
  id: string;
  title: string;
  image?: any;
}

const BEST_SELLERS_LIMIT = 10;
const CATEGORIES_LIMIT = 6;

const HomeScreen = () => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const scrollRef = useRef<FlatList | null>(null);
  const { t } = useLanguage();
  const { width: screenWidth } = useWindowDimensions();
  // Matches CategoryDetailScreen/BestSellersScreen's 2-column math exactly,
  // so every product grid in the app feels like the same layout system.
  const cardWidth = (screenWidth - SPACING.screen * 2 - SPACING.sm) / 2;

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('tabPress', (e: any) => {
      if (isFocused) {
        e.preventDefault();
        scrollRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });
    return unsubscribe;
  }, [navigation, isFocused]);

  const FEATURED_PAGE_SIZE = 10;
  const FEATURED_TOTAL = FEATURED_PAGE_SIZE * 2;
  const [homeProducts, setHomeProducts] = useState<MappedProduct[]>([]);
  const [visibleFeaturedCount, setVisibleFeaturedCount] = useState(FEATURED_PAGE_SIZE);
  const [homeCategories, setHomeCategories] = useState<MappedCategory[]>([]);
  const [bestSellers, setBestSellers] = useState<MappedProduct[]>([]);
  const [bestSellersHasMore, setBestSellersHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [bannerRefreshKey, setBannerRefreshKey] = useState(0);
  // Guards the halfway trigger below so it only fires once per fetched
  // batch — reset whenever fresh products come in (mount + pull-to-refresh).
  const loadedMoreFeaturedRef = useRef(false);

  const fetchData = useCallback(async () => {
    try {
      const [productsRes, categoriesRes, bestSellersRes] = await Promise.all([
        // Fetched once as a single 20-item random sample (not paginated —
        // /products/featured returns a fresh random set on every call), then
        // revealed 10-at-a-time client-side as the user scrolls. Re-fetching
        // for a "page 2" would risk a different random sample overlapping
        // with page 1.
        productApi.featured(FEATURED_TOTAL),
        categoryApi.list(),
        // One extra item past the cap just to know whether a "View All" tile
        // is worth showing — never rendered itself.
        productApi.list({ sort: 'best_selling', limit: BEST_SELLERS_LIMIT + 1 }),
      ]);
      setHomeProducts(productsRes.data.products.map(mapProduct));
      setVisibleFeaturedCount(FEATURED_PAGE_SIZE);
      loadedMoreFeaturedRef.current = false;
      setHomeCategories(
        categoriesRes.data.categories.map((c: ApiCategory) => ({
          id: c._id,
          title: c.name,
          image: c.image ? { uri: c.image } : undefined,
        })),
      );
      const bestSellerProducts = bestSellersRes.data.products.map(mapProduct);
      setBestSellers(bestSellerProducts.slice(0, BEST_SELLERS_LIMIT));
      setBestSellersHasMore(bestSellerProducts.length > BEST_SELLERS_LIMIT);
      setHasError(false);
    } catch (error) {
      logger.error('HomeScreen: fetchData error', error);
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, [FEATURED_TOTAL]);

  // Fetch once on mount (app open) — deliberately not on every focus, so
  // navigating back to Home from a product/cart/search screen doesn't
  // re-fetch. Manual pull-to-refresh (below) is the only other trigger.
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchData();
      setBannerRefreshKey(prev => prev + 1);
    }, [fetchData]),
  );

  const canExitRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isFocused) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (canExitRef.current) {
          BackHandler.exitApp();
          return true;
        }
        canExitRef.current = true;
        showAlert({
          title: 'Do you want to exit?',
          message: 'Press back again or tap Exit to leave the app.',
          variant: 'warning',
          actions: [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => { canExitRef.current = false; },
            },
            {
              text: 'Exit',
              style: 'destructive',
              onPress: () => BackHandler.exitApp(),
            },
          ],
          onRequestClose: () => BackHandler.exitApp(),
        });
        if (exitTimer.current) clearTimeout(exitTimer.current);
        exitTimer.current = setTimeout(() => { canExitRef.current = false; }, 2000);
        return true;
      },
    );
    return () => {
      subscription.remove();
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, [isFocused]);

  const visibleFeaturedProducts = homeProducts.slice(0, visibleFeaturedCount);

  // Reveals the next 10 already-fetched featured products as soon as the
  // user has scrolled halfway through the first 10 (5th item visible),
  // rather than waiting until they hit the end of the list.
  const handleFeaturedViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null; isViewable: boolean }> }) => {
      if (loadedMoreFeaturedRef.current) return;
      const reachedHalfway = viewableItems.some(
        v => v.isViewable && v.index != null && v.index >= Math.floor(FEATURED_PAGE_SIZE / 2) - 1,
      );
      if (reachedHalfway) {
        loadedMoreFeaturedRef.current = true;
        setVisibleFeaturedCount(prev => Math.min(prev + FEATURED_PAGE_SIZE, FEATURED_TOTAL));
      }
    },
  ).current;

  const featuredViewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;

  const renderProduct = useCallback(
    ({ item }: { item: MappedProduct }) => (
      <View style={{ width: cardWidth }}>
        <ProductCard product={item as any} />
      </View>
    ),
    [cardWidth],
  );

  const categoriesHasMore = homeCategories.length > CATEGORIES_LIMIT;
  const categoryRowData: Array<MappedCategory | { id: 'view-all' }> = categoriesHasMore
    ? [...homeCategories.slice(0, CATEGORIES_LIMIT), { id: 'view-all' }]
    : homeCategories;

  const renderCategory = useCallback(
    ({ item }: { item: MappedCategory | { id: 'view-all' } }) => {
      if (item.id === 'view-all') {
        return (
          <TouchableOpacity
            style={[styles.viewAllCategoryCard, { backgroundColor: colors.card }]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('AllCategories')}
          >
            <View style={[styles.viewAllIconBoxSmall, { backgroundColor: colors.primary + '18' }]}>
              <Ionicons name="arrow-forward" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.viewAllTextSmall, { color: colors.primary }]}>View All</Text>
          </TouchableOpacity>
        );
      }
      const category = item as MappedCategory;
      return (
        <CategoryCard
          key={category.id}
          title={category.title}
          image={category.image}
          onPress={() =>
            navigation.navigate('CategoryDetail', { categoryName: category.title })
          }
        />
      );
    },
    [navigation, styles, colors],
  );

  const bestSellerRowData: Array<MappedProduct | { id: 'view-all' }> = bestSellersHasMore
    ? [...bestSellers, { id: 'view-all' }]
    : bestSellers;

  const renderBestSeller = useCallback(
    ({ item, index }: { item: MappedProduct | { id: 'view-all' }; index: number }) => {
      if (item.id === 'view-all') {
        return (
          <TouchableOpacity
            style={[styles.viewAllCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('BestSellers')}
          >
            <View style={[styles.viewAllIconBox, { backgroundColor: colors.primary + '18' }]}>
              <Ionicons name="arrow-forward" size={22} color={colors.primary} />
            </View>
            <Text style={[styles.viewAllText, { color: colors.primary }]}>View All</Text>
          </TouchableOpacity>
        );
      }
      return <BestSellerCard product={item as MappedProduct} rank={index + 1} />;
    },
    [colors, navigation, styles],
  );

  const HomeHeader = (
    <>
      <View style={{ marginHorizontal: -SPACING.screen }}>
        <Banner refreshKey={bannerRefreshKey} />
      </View>
      <Text
        style={[
          styles.sectionTitle,
          sectionTitleStyle(colors, { paddingHorizontal: 0, textAlign: 'left' }),
        ]}
      >
        Categories
      </Text>
      {loading ? (
        <View style={[styles.categoryScroll, styles.skeletonRow]}>
          {Array.from({ length: 5 }).map((_, i) => (
            <View key={i} style={styles.categorySkeletonItem}>
              <Skeleton width={60} height={60} borderRadius={30} />
              <Skeleton width={50} height={10} style={{ marginTop: SPACING.xs }} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={categoryRowData}
          keyExtractor={item => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
          initialNumToRender={categoryRowData.length}
          maxToRenderPerBatch={categoryRowData.length}
          removeClippedSubviews={true}
          renderItem={renderCategory}
        />
      )}
      {loading || bestSellers.length > 0 ? (
        <>
          <Text
            style={[
              styles.sectionTitle,
              sectionTitleStyle(colors, { paddingHorizontal: 0, textAlign: 'left' }),
            ]}
          >
            Best Selling Products
          </Text>
          {loading ? (
            <View style={[styles.bestSellerScroll, styles.skeletonRow]}>
              {Array.from({ length: 3 }).map((_, i) => (
                <ProductCardSkeleton key={i} width={140} imageHeight={130} />
              ))}
            </View>
          ) : (
            <FlatList
              horizontal
              data={bestSellerRowData}
              keyExtractor={item => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bestSellerScroll}
              removeClippedSubviews={true}
              renderItem={renderBestSeller}
            />
          )}
        </>
      ) : null}
      <Text
        style={sectionTitleStyle(colors, { paddingHorizontal: 0, textAlign: 'left' })}
      >
        Featured Products
      </Text>
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header />
      <FlatList
        ref={scrollRef}
        data={visibleFeaturedProducts}
        keyExtractor={item => item.id}
        renderItem={renderProduct}
        numColumns={2}
        columnWrapperStyle={visibleFeaturedProducts.length > 0 ? styles.columnWrapper : undefined}
        ListHeaderComponent={HomeHeader}
        ListEmptyComponent={
          loading ? (
            <View>
              {[0, 1].map(row => (
                <View key={row} style={styles.skeletonGridRow}>
                  <ProductCardSkeleton width={cardWidth} imageHeight={180} />
                  <ProductCardSkeleton width={cardWidth} imageHeight={180} />
                </View>
              ))}
            </View>
          ) : hasError ? (
              <ErrorState
                title={t('connectivity.loadFailed')}
                onRetry={fetchData}
                retryLabel={t('action.retry')}
              />
            ) : (
              <EmptyState icon="search-outline" title="No products found" />
            )
        }
        onViewableItemsChanged={handleFeaturedViewableItemsChanged}
        viewabilityConfig={featuredViewabilityConfig}
        contentContainerStyle={styles.listContent}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    sectionTitle: { marginTop: SPACING.sm },
    categoryScroll: { paddingLeft: 0, paddingRight: 0 },
    bestSellerScroll: {
      paddingLeft: 0,
      paddingRight: 0,
      paddingBottom: SPACING.sm,
      gap: SPACING.sm,
    },
    skeletonRow: { flexDirection: 'row' },
    categorySkeletonItem: { width: 92, alignItems: 'center' },
    viewAllCard: {
      width: 100,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      ...shadow(1),
    },
    viewAllIconBox: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    viewAllText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
    viewAllCategoryCard: {
      width: 92,
      borderRadius: RADIUS.md,
      marginHorizontal: SPACING.xxs,
      marginVertical: SPACING.xs,
      padding: SPACING.md,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow(1),
    },
    viewAllIconBoxSmall: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.sm,
    },
    viewAllTextSmall: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, textAlign: 'center' },
    listContent: { paddingHorizontal: SPACING.screen, paddingBottom: SPACING.xl },
    columnWrapper: { justifyContent: 'space-between', marginBottom: SPACING.md },
    skeletonGridRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.md },
  });

export default HomeScreen;