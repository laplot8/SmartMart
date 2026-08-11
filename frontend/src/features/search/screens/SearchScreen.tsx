import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Animated,
  LayoutAnimation,
  Easing,
  Keyboard,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import ProductCard from '../../../components/cards/ProductCard';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';
import FiltersModal from '../../../components/modals/FiltersModal';
import {
  SearchFilters,
  EMPTY_FILTERS,
  PRICE_RANGES,
  RATING_OPTIONS,
  countActive,
  applyFilters,
} from '../../../components/forms/SearchFilters';
import { productApi, mapProduct, MappedProduct } from '../../../features/products/api/productApi';

const RECENT_KEY = '@recent_searches';
const MAX_RECENT = 8;
const DEBOUNCE_MS = 180;

const SearchScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { currentUserId } = useAuth();
  const { width: screenWidth } = useWindowDimensions();

  const recentKey = `${RECENT_KEY}_${currentUserId ?? 'guest'}`;

  const cardWidth = (screenWidth - SPACING.screen * 2 - SPACING.sm) / 2;

  const [inputValue, setInputValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);

  const [allProducts, setAllProducts] = useState<MappedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [popularSearches, setPopularSearches] = useState<{ id: string; name: string }[]>([]);

  const fetchPopularSearches = useCallback(async () => {
    try {
      const res = await productApi.getPopularSearches();
      setPopularSearches(res.data.products.map(p => ({ id: p._id, name: p.name })));
    } catch (error) {
      logger.error('SearchScreen: fetch popular searches error', error);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await productApi.list({ limit: 100 });
        setAllProducts(res.data.products.map(mapProduct));
      } catch (error) {
        logger.error('SearchScreen: fetch products error', error);
      } finally {
        setLoading(false);
      }
    })();
    fetchPopularSearches();
  }, [fetchPopularSearches]);

  const brandList = useMemo(
    () => Array.from(new Set(allProducts.map(p => p.brand).filter(Boolean))).sort(),
    [allProducts],
  );

  const isIdle = searchQuery.trim() === '' && countActive(filters) === 0;

  const computeResults = useCallback(
    () => (isIdle ? [] : applyFilters(allProducts as any, filters, searchQuery)),
    [isIdle, filters, searchQuery, allProducts],
  );

  const [results, setResults] = useState<MappedProduct[]>([]);

  useEffect(() => {
    setResults(computeResults());
  }, [computeResults]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      try {
        const res = await productApi.list({ limit: 100 });
        setAllProducts(res.data.products.map(mapProduct));
      } catch (error) {
        logger.error('SearchScreen: refresh error', error);
      }
      await fetchPopularSearches();
    }, [fetchPopularSearches]),
  );

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(recentKey);
        if (raw) setRecent(JSON.parse(raw));
      } catch (e) { logger.error('SearchScreen: loadRecent error', e); }
    })();
  }, [recentKey]);

  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(inputValue), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [inputValue]);

  useEffect(() => {
    LayoutAnimation.configureNext({
      duration: 220,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: { type: LayoutAnimation.Types.easeInEaseOut, duration: 220 },
      delete: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
    });
  }, [isIdle]);

  const activeCount = countActive(filters);

  const saveRecent = useCallback(
    async (term: string) => {
      const trimmed = term.trim();
      if (!trimmed) return;
      const next = [trimmed, ...recent.filter(r => r !== trimmed)].slice(
        0,
        MAX_RECENT,
      );
      setRecent(next);
      try {
        await AsyncStorage.setItem(recentKey, JSON.stringify(next));
      } catch (e) { logger.error('SearchScreen: saveRecent error', e); }
      productApi.trackSearch(trimmed);
    },
    [recent, recentKey],
  );

  const clearSearch = () => {
    setInputValue('');
    setSearchQuery('');
    setFilters(EMPTY_FILTERS);
    Keyboard.dismiss();
  };

  const searchFromChip = (term: string) => {
    setInputValue(term);
    setSearchQuery(term);
    saveRecent(term);
  };

  const clearRecent = async () => {
    setRecent([]);
    try {
      await AsyncStorage.removeItem(recentKey);
    } catch (e) { logger.error('SearchScreen: clearRecent error', e); }
  };

  const clearAllFilters = () => setFilters(EMPTY_FILTERS);

  const renderActiveChip = useCallback(
    ({ item }: { item: { key: string; label: string; onRemove: () => void } }) => (
      <View style={[styles.activeChip, { borderColor: colors.border }]}>
        <Text style={[styles.activeChipText, { color: colors.text }]}>
          {item.label}
        </Text>
        <TouchableOpacity
          onPress={item.onRemove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={14} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    ),
    [colors, styles],
  );

  const renderResultCard = useCallback(
    ({ item, index }: { item: MappedProduct; index: number }) => (
      <AnimatedProductCard product={item as any} index={index} width={cardWidth} />
    ),
    [cardWidth],
  );

  const removeFilterValue = (key: 'brands' | 'priceRanges', value: string) => {
    setFilters(f => ({ ...f, [key]: f[key].filter(v => v !== value) }));
  };

  const renderActiveChips = () => {
    if (activeCount === 0) return null;
    const chips: { key: string; label: string; onRemove: () => void }[] = [];

    filters.brands.forEach(b =>
      chips.push({
        key: `brand-${b}`,
        label: b,
        onRemove: () => removeFilterValue('brands', b),
      }),
    );
    filters.priceRanges.forEach(r => {
      const range = PRICE_RANGES.find(x => x.key === r);
      chips.push({
        key: `price-${r}`,
        label: range?.label ?? r,
        onRemove: () => removeFilterValue('priceRanges', r),
      });
    });
    if (filters.minRating > 0) {
      const rating = RATING_OPTIONS.find(r => r.value === filters.minRating);
      chips.push({
        key: 'rating',
        label: rating?.label ?? `${filters.minRating}★`,
        onRemove: () => setFilters(f => ({ ...f, minRating: 0 })),
      });
    }
    if (filters.inStockOnly) {
      chips.push({
        key: 'stock',
        label: 'In stock',
        onRemove: () => setFilters(f => ({ ...f, inStockOnly: false })),
      });
    }

    return (
      <View style={styles.activeChipsWrap}>
        <FlatList
          horizontal
          data={chips}
          keyExtractor={item => item.key}
          showsHorizontalScrollIndicator={false}
          renderItem={renderActiveChip}
          removeClippedSubviews={true}
          contentContainerStyle={styles.activeChipsContent}
        />
        <TouchableOpacity onPress={clearAllFilters}>
          <Text style={[styles.clearAllText, { color: colors.primary }]}>
            Clear all
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderDiscovery = () => (
    <View style={styles.discovery}>
      {recent.length > 0 && (
        <View style={[styles.block, styles.recentBlock]}>
          <View style={[styles.blockHeader, styles.recentHeader]}>
            <Text style={[styles.blockTitle, styles.recentBlockTitle, { color: colors.text }]}>
              Recent Searches
            </Text>
            <TouchableOpacity onPress={clearRecent}>
              <Text style={[styles.clearAllText, { color: colors.primary }]}>Clear</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.chipWrap}>
            {recent.map(term => (
              <TouchableOpacity
                key={term}
                style={[styles.suggestionChip, styles.recentChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => searchFromChip(term)}
                activeOpacity={0.8}
              >
                <Ionicons name="time-outline" size={15} color={colors.textSecondary} style={styles.suggestionIcon} />
                <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>{term}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
      {popularSearches.length > 0 && (
        <View style={[styles.block, styles.recentBlock]}>
          <Text style={[styles.blockTitle, styles.popularBlockTitle, { color: colors.text }]}>
            Popular Searches
          </Text>
          <View style={styles.chipWrap}>
            {popularSearches.map(p => (
              <TouchableOpacity
                key={p.id}
                style={[styles.suggestionChip, styles.recentChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => searchFromChip(p.name)}
                activeOpacity={0.8}
              >
                <Ionicons name="trending-up-outline" size={15} color={colors.primary} style={styles.suggestionIcon} />
                <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>{p.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  const renderNoResults = () => (
    <View style={styles.noResults}>
      <View style={[styles.noResultsIcon, { backgroundColor: colors.surface }]}>
        <Ionicons name="search-outline" size={40} color={colors.textSecondary} />
      </View>
      <Text style={[styles.noResultsTitle, { color: colors.text }]}>No Results Found</Text>
      <Text style={[styles.noResultsSub, { color: colors.textSecondary }]}>
        {searchQuery.trim()
          ? `We couldn't find anything for "${searchQuery.trim()}"`
          : 'Try adjusting your filters to see more products.'}
      </Text>
      {activeCount > 0 && (
        <TouchableOpacity style={[styles.noResultsBtn, { borderColor: colors.primary }]} onPress={clearAllFilters}>
          <Text style={[styles.noResultsBtnText, { color: colors.primary }]}>Clear Filters</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <View style={[styles.searchRow, { paddingTop: SPACING.xl }]}>
          <ActivityIndicator size="large" color={colors.primary} style={styles.flex1} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.searchRow}>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: colors.surface,
              borderColor: focused || inputValue.length > 0 ? colors.primary : colors.border,
            },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.primary} style={styles.icon} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="Search products, brands..."
            placeholderTextColor={colors.textSecondary}
            value={inputValue}
            onChangeText={setInputValue}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            returnKeyType="search"
            onSubmitEditing={() => saveRecent(inputValue)}
            clearButtonMode="never"
            autoCorrect={false}
          />
          {inputValue.length > 0 && (
            <TouchableOpacity onPress={clearSearch} style={styles.clearButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[
            styles.filterButton,
            {
              borderColor: activeCount > 0 ? colors.primary : colors.border,
              backgroundColor: activeCount > 0 ? colors.primary + '12' : colors.surface,
            },
          ]}
          onPress={() => setShowFilters(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={18} color={activeCount > 0 ? colors.primary : colors.icon} />
          {activeCount > 0 && (
            <View style={[styles.filterBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.filterBadgeText}>{activeCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {!isIdle && (
        <View style={styles.resultsHeader}>
          <Text style={[styles.resultsCount, { color: colors.textSecondary }]}>
            {results.length} {results.length === 1 ? 'result' : 'results'}
            {searchQuery.trim() ? ` for "${searchQuery.trim()}"` : ''}
          </Text>
        </View>
      )}

      {renderActiveChips()}

      {isIdle ? (
        <ModalScrollView
          contentContainerStyle={styles.discoveryScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {renderDiscovery()}
        </ModalScrollView>
      ) : results.length === 0 ? (
        renderNoResults()
      ) : (
        <ModalFlatList
          data={results}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          renderItem={renderResultCard}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={true}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}

      <FiltersModal
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        filters={filters}
        onChange={setFilters}
        brands={brandList}
        products={allProducts as any}
        query={searchQuery}
      />
    </SafeAreaView>
  );
};

const AnimatedProductCard = ({
  product,
  index,
  width,
}: {
  product: any;
  index: number;
  width: number;
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    const delay = Math.min(index * 35, 350);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        delay,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        delay,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, [index, opacity, translateY]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }], width, marginBottom: SPACING.sm }}>
      <ProductCard product={product} compact />
    </Animated.View>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    flex1: { flex: 1 },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.sm,
      gap: SPACING.sm,
    },
    inputContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1.5,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      height: 40,
      ...shadow(1),
    },
    icon: { marginRight: SPACING.sm },
    input: { flex: 1, fontSize: FONT_SIZE.md, height: '100%', paddingVertical: 0 },
    clearButton: { paddingLeft: SPACING.sm },
    filterButton: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.pill,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    filterBadge: {
      position: 'absolute',
      top: -6,
      right: -6,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    filterBadgeText: { color: '#FFFFFF', fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
    resultsHeader: { paddingHorizontal: SPACING.screen, paddingBottom: SPACING.xs },
    resultsCount: { fontSize: FONT_SIZE.md },
    activeChipsWrap: { paddingHorizontal: SPACING.screen, marginBottom: SPACING.xs },
    activeChipsContent: { paddingVertical: SPACING.xs },
    activeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      marginRight: SPACING.sm,
    },
    activeChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium, marginRight: SPACING.xs },
    clearAllText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, paddingVertical: SPACING.sm },
    discoveryScroll: { paddingHorizontal: SPACING.screen, paddingBottom: SPACING.sm },
    discovery: { flex: 1 },
    block: { marginBottom: SPACING.xl },
    recentBlock: { marginBottom: SPACING.lg },
    recentHeader: { marginBottom: SPACING.xs },
    recentBlockTitle: { marginBottom: 0 },
    popularBlockTitle: { marginBottom: SPACING.md },
    recentChip: { marginRight: SPACING.xs, marginBottom: SPACING.xs, paddingVertical: SPACING.xs },
    blockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
    blockTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.sm },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
    suggestionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      marginRight: SPACING.sm,
      marginBottom: SPACING.sm,
      maxWidth: 240,
    },
    suggestionIcon: { marginRight: SPACING.xs },
    suggestionText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    grid: { paddingHorizontal: SPACING.screen, paddingBottom: SPACING.xxxl, paddingTop: SPACING.xs },
    columnWrapper: { flexDirection: 'row', justifyContent: 'flex-start', gap: SPACING.sm },
    noResults: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.screen,
      paddingBottom: SPACING.xxxl,
    },
    noResultsIcon: {
      width: 84,
      height: 84,
      borderRadius: 42,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.md,
      ...shadow(1),
    },
    noResultsTitle: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    noResultsSub: { fontSize: FONT_SIZE.md, textAlign: 'center', marginTop: SPACING.xs, marginBottom: SPACING.lg },
    noResultsBtn: { paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, borderRadius: RADIUS.pill, borderWidth: 1.5 },
    noResultsBtnText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  });

export default SearchScreen;