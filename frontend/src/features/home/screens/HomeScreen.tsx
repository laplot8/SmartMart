import React, { useRef, useEffect, useCallback, useState } from 'react';
import { FlatList, Text, View, StyleSheet, BackHandler, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import Header from '../../../components/common/Header';
import Banner from '../../../components/common/Banner';
import CategoryCard from '../../../components/cards/CategoryCard';
import ProductCard from '../../../components/cards/ProductCard';
import EmptyState from '../../../components/common/EmptyState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useRefresh } from '../../../hooks/useRefresh';
import { SPACING, sectionTitleStyle } from '../../../app/theme/design';
import { productApi, mapProduct, MappedProduct } from '../../../features/products/api/productApi';
import { categoryApi, ApiCategory } from '../../../features/categories/api/categoryApi';

interface MappedCategory {
  id: string;
  title: string;
  image?: any;
}

const HomeScreen = () => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const scrollRef = useRef<FlatList | null>(null);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('tabPress', (e: any) => {
      if (isFocused) {
        e.preventDefault();
        scrollRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });
    return unsubscribe;
  }, [navigation, isFocused]);

  const [homeProducts, setHomeProducts] = useState<MappedProduct[]>([]);
  const [homeCategories, setHomeCategories] = useState<MappedCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        productApi.list({ featured: true, limit: 20 }),
        categoryApi.list(),
      ]);
      setHomeProducts(productsRes.data.products.map(mapProduct));
      setHomeCategories(
        categoriesRes.data.categories.map((c: ApiCategory) => ({
          id: c._id,
          title: c.name,
          image: c.image ? { uri: c.image } : undefined,
        })),
      );
    } catch (error) {
      console.error('HomeScreen: fetchData error', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchData();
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

  const renderProduct = useCallback(
    ({ item }: { item: MappedProduct }) => <ProductCard key={item.id} product={item as any} />,
    [],
  );

  const renderCategory = useCallback(
    ({ item }: { item: MappedCategory }) => (
      <CategoryCard
        key={item.id}
        title={item.title}
        image={item.image}
        onPress={() =>
          navigation.navigate('CategoryDetail', { categoryName: item.title })
        }
      />
    ),
    [navigation],
  );

  const HomeHeader = (
    <>
      <View style={{ marginHorizontal: -SPACING.screen }}>
        <Banner />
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
        <ActivityIndicator style={{ padding: SPACING.xl }} color={colors.primary} />
      ) : (
        <FlatList
          horizontal
          data={homeCategories}
          keyExtractor={item => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
          initialNumToRender={homeCategories.length}
          maxToRenderPerBatch={homeCategories.length}
          removeClippedSubviews={true}
          renderItem={renderCategory}
        />
      )}
      <Text
        style={[
          styles.sectionTitle,
          sectionTitleStyle(colors, { paddingHorizontal: 0, textAlign: 'left' }),
        ]}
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
        data={homeProducts}
        keyExtractor={item => item.id}
        renderItem={renderProduct}
        ListHeaderComponent={HomeHeader}
        ListEmptyComponent={
          loading ? null : <EmptyState icon="search-outline" title="No products found" />
        }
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
    listContent: { paddingHorizontal: SPACING.screen, paddingBottom: SPACING.xl },
  });

export default HomeScreen;