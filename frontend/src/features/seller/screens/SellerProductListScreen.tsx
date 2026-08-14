import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerProductData } from '../../../features/seller/api/sellerApi';
import { categoryApi } from '../../../features/categories/api/categoryApi';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerProductList'>;

const ITEMS_PER_PAGE = 5;

const SellerProductListScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [products, setProducts] = useState<SellerProductData[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [filterCategories, setFilterCategories] = useState<string[]>(['All']);

  useEffect(() => {
    categoryApi
      .list()
      .then(res => setFilterCategories(['All', ...res.data.categories.map(c => c.name)]))
      .catch(e => logger.error('SellerProductListScreen: fetch categories error', e));
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getMyProducts({
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        search: search || undefined,
      });
      setProducts(res.data.products);
      setTotalCount(res.data.pagination.total);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [currentPage, search]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchProducts();
    });
    return unsubscribe;
  }, [navigation, fetchProducts]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchProducts();
    }, [fetchProducts]),
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'All') return products;
    return products.filter(p => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const handleSearch = useCallback((text: string) => {
    setSearch(text);
    setCurrentPage(1);
  }, []);

  const handleEdit = (product: SellerProductData) => {
    navigation.navigate('EditProduct', { productId: product._id });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Products" right={
        <TouchableOpacity
          onPress={() => navigation.navigate('AddProduct')}
          activeOpacity={0.7}
        >
          <Ionicons name="add-circle" size={28} color={colors.primary} />
        </TouchableOpacity>
      } />

      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.searchRow}>
          <View style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchText, { color: colors.text }]}
              placeholder="Search products..."
              placeholderTextColor={colors.textSecondary}
              value={search}
              onChangeText={handleSearch}
            />
            {search ? (
              <TouchableOpacity onPress={() => handleSearch('')}>
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <FlatList
          data={filterCategories}
          horizontal
          keyExtractor={item => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
          renderItem={({ item }) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.categoryChip,
                { borderColor: colors.border },
                selectedCategory === item && { backgroundColor: colors.primary },
              ]}
              onPress={() => {
                setSelectedCategory(item);
                setCurrentPage(1);
              }}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  { color: selectedCategory === item ? colors.primaryText : colors.textSecondary },
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />

        <View style={styles.filterCount}>
          <Text style={[styles.filterCountText, { color: colors.textSecondary }]}>
            {totalCount} product{totalCount !== 1 ? 's' : ''}
          </Text>
        </View>

        {loading ? (
          <ListRowSkeleton count={6} withAvatar />
        ) : filteredProducts.length === 0 ? (
          <EmptyState icon="cube-outline" title="No products found" />
        ) : (
          <FlatList
            data={filteredProducts}
            keyExtractor={item => item._id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.productRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => handleEdit(item)}
                activeOpacity={0.7}
              >
                <View style={styles.productRowLeft}>
                  <View style={[styles.thumbnail, { backgroundColor: colors.surface }]}>
                    <Text style={styles.thumbnailEmoji}>📦</Text>
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={[styles.productName, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.productCategory, { color: colors.textSecondary }]}>
                      {item.category} · {item.stock} in stock
                    </Text>
                  </View>
                </View>
                <View style={styles.productRowRight}>
                  <Text style={[styles.productPrice, { color: colors.primary }]}>
                    {formatPrice(item.price)}
                  </Text>
                  <View style={styles.productMeta}>
                    <Text style={[styles.productSold, { color: colors.textSecondary }]}>
                      {item.totalSold} sold
                    </Text>
                    <Text style={[styles.productRevenue, { color: colors.text }]}>
                      {formatPrice(item.totalRevenue)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )}
          />
        )}

        {totalPages > 1 ? (
          <View style={styles.paginationRow}>
            <TouchableOpacity
              style={[styles.pageBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-back" size={20} color={currentPage === 1 ? colors.border : colors.primary} />
            </TouchableOpacity>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <TouchableOpacity
                key={page}
                style={[
                  styles.pageNum,
                  { borderColor: colors.border },
                  currentPage === page && { backgroundColor: colors.primary },
                ]}
                onPress={() => setCurrentPage(page)}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.pageNumText,
                  { color: currentPage === page ? colors.primaryText : colors.textSecondary },
                ]}>
                  {page}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[styles.pageBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-forward" size={20} color={currentPage === totalPages ? colors.border : colors.primary} />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    searchRow: { marginBottom: SPACING.md },
    searchInput: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.md,
      gap: SPACING.sm,
    },
    searchText: {
      flex: 1,
      fontSize: FONT_SIZE.md,
    },
    categoryRow: { gap: SPACING.sm, paddingBottom: SPACING.sm },
    categoryChip: {
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    categoryChipText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
    },
    filterCount: { paddingVertical: SPACING.sm },
    filterCountText: { fontSize: FONT_SIZE.sm },
    productRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
      ...shadow(1),
    },
    productRowLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, flex: 1 },
    thumbnail: {
      width: 56,
      height: 56,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbnailEmoji: { fontSize: 24 },
    productInfo: { flex: 1 },
    productName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    productCategory: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    productRowRight: { alignItems: 'flex-end', gap: SPACING.xs },
    productPrice: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    productMeta: { flexDirection: 'row', gap: SPACING.sm },
    productSold: { fontSize: FONT_SIZE.xs },
    productRevenue: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
    paginationRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: SPACING.xs,
      paddingVertical: SPACING.md,
    },
    pageBtn: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
    },
    pageNum: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageNumText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerProductListScreen;
