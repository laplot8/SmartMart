import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SPACING } from '../../../app/theme/design';
import BestSellerCard from '../../../components/cards/BestSellerCard';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import ProductCardSkeleton from '../../../components/skeletons/ProductCardSkeleton';
import { useRefresh } from '../../../hooks/useRefresh';
import { ModalFlatList, ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { productApi, mapProduct, MappedProduct } from '../../../features/products/api/productApi';
import { logger } from '../../../utils/logger';
import { useLanguage } from '../../../context/LanguageContext';

type Props = NativeStackScreenProps<RootStackParamList, 'BestSellers'>;

const PAGE_SIZE = 20;

const BestSellersScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { t } = useLanguage();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = (screenWidth - SPACING.screen * 2 - SPACING.sm) / 2;

  const [products, setProducts] = useState<MappedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productApi.list({ sort: 'best_selling', limit: PAGE_SIZE, page: 1 });
      setProducts(res.data.products.map(mapProduct));
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
      setHasError(false);
    } catch (error) {
      logger.error('BestSellersScreen: fetch error', error);
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchProducts();
    }, [fetchProducts]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await productApi.list({ sort: 'best_selling', limit: PAGE_SIZE, page: nextPage });
      setProducts((prev) => [...prev, ...res.data.products.map(mapProduct)]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch (error) {
      logger.error('BestSellersScreen: loadMore error', error);
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore]);

  const renderProduct = useCallback(
    ({ item, index }: { item: MappedProduct; index: number }) => (
      <BestSellerCard product={item} rank={index + 1} width={cardWidth} />
    ),
    [cardWidth],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Best Sellers" />
        <ModalScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {[0, 1, 2].map(row => (
            <View key={row} style={styles.columnWrapper}>
              <ProductCardSkeleton width={cardWidth} imageHeight={180} />
              <ProductCardSkeleton width={cardWidth} imageHeight={180} />
            </View>
          ))}
        </ModalScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Best Sellers" />
      <ModalFlatList
        data={products}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.list}
        renderItem={renderProduct}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.5}
        onEndReached={loadMore}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator color={colors.primary} style={styles.footerLoader} /> : null
        }
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          hasError ? (
            <ErrorState
              title={t('connectivity.loadFailed')}
              onRetry={fetchProducts}
              retryLabel={t('action.retry')}
            />
          ) : (
            <EmptyState icon="trending-up-outline" title="No best sellers yet" />
          )
        }
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    list: { flexGrow: 1, paddingHorizontal: SPACING.screen, paddingTop: SPACING.sm, paddingBottom: SPACING.xl },
    columnWrapper: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
    footerLoader: { paddingVertical: SPACING.lg },
  });

export default BestSellersScreen;
