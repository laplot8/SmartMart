import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SPACING } from '../../../app/theme/design';
import CategoryCard from '../../../components/cards/CategoryCard';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import Skeleton from '../../../components/skeletons/Skeleton';
import { useRefresh } from '../../../hooks/useRefresh';
import { ModalFlatList, ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { categoryApi, ApiCategory } from '../../../features/categories/api/categoryApi';
import { logger } from '../../../utils/logger';
import { useLanguage } from '../../../context/LanguageContext';

type Props = NativeStackScreenProps<RootStackParamList, 'AllCategories'>;

interface MappedCategory {
  id: string;
  title: string;
  image?: any;
}

const AllCategoriesScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { t } = useLanguage();
  const navigation = useNavigation<any>();

  const [categories, setCategories] = useState<MappedCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await categoryApi.list();
      setCategories(
        res.data.categories.map((c: ApiCategory) => ({
          id: c._id,
          title: c.name,
          image: c.image ? { uri: c.image } : undefined,
        })),
      );
      setHasError(false);
    } catch (error) {
      logger.error('AllCategoriesScreen: fetch error', error);
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchCategories();
    }, [fetchCategories]),
  );

  const renderCategory = useCallback(
    ({ item }: { item: MappedCategory }) => (
      <CategoryCard
        title={item.title}
        image={item.image}
        onPress={() =>
          navigation.navigate('CategoryDetail', { categoryName: item.title })
        }
      />
    ),
    [navigation],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScreenHeader title="All Categories" />
        <ModalScrollView contentContainerStyle={styles.skeletonGrid} showsVerticalScrollIndicator={false}>
          {Array.from({ length: 9 }).map((_, i) => (
            <View key={i} style={styles.skeletonItem}>
              <Skeleton width={60} height={60} borderRadius={30} />
              <Skeleton width={50} height={10} style={{ marginTop: SPACING.sm }} />
            </View>
          ))}
        </ModalScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="All Categories" />
      <ModalFlatList
        data={categories}
        keyExtractor={item => item.id}
        numColumns={3}
        contentContainerStyle={styles.list}
        renderItem={renderCategory}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          hasError ? (
            <ErrorState
              title={t('connectivity.loadFailed')}
              onRetry={fetchCategories}
              retryLabel={t('action.retry')}
            />
          ) : (
            <EmptyState icon="grid-outline" title="No categories found" />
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
    skeletonGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-around',
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.xl,
    },
    skeletonItem: { width: 92, alignItems: 'center', marginVertical: SPACING.sm },
  });

export default AllCategoriesScreen;
