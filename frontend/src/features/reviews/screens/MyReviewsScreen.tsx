import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import RatingStars from '../../../components/common/RatingStars';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import Button from '../../../components/buttons/Button';
import { reviewApi, ApiReview, ApiReviewProduct, ReviewsStats } from '../api/reviewApi';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'MyReviews'>;

const PAGE_SIZE = 20;

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const getProduct = (review: ApiReview): ApiReviewProduct | null =>
  review.productId && typeof review.productId !== 'string' ? review.productId : null;

const getProductImage = (review: ApiReview): string | null =>
  getProduct(review)?.images?.[0]?.url ?? null;

const MyReviewsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [reviews, setReviews] = useState<ApiReview[]>([]);
  const [stats, setStats] = useState<ReviewsStats>({ total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadFirstPage = useCallback(async () => {
    try {
      const res = await reviewApi.mine(1, PAGE_SIZE);
      setReviews(res.data.reviews);
      setStats(res.data.stats);
      setPage(1);
      setTotal(res.data.pagination.total);
      setLoadError(false);
    } catch (e) {
      logger.error('MyReviewsScreen: load error', e);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch on every visit so a review submitted on another screen shows up
  // without a manual refresh.
  useFocusEffect(
    useCallback(() => {
      loadFirstPage();
    }, [loadFirstPage]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await loadFirstPage();
    }, [loadFirstPage]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || reviews.length >= total) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await reviewApi.mine(next, PAGE_SIZE);
      setReviews((prev) => [...prev, ...res.data.reviews]);
      setStats(res.data.stats);
      setPage(next);
      setTotal(res.data.pagination.total);
    } catch (e) {
      logger.error('MyReviewsScreen: loadMore error', e);
      showToast.error('Could not load more reviews.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, reviews.length, total, page]);

  // Tapping a review jumps straight to that product's reviews screen so the
  // customer sees the review in its original context.
  const handleOpenProductReviews = (review: ApiReview) => {
    const product = getProduct(review);
    if (!product) {
      showToast.error('Product no longer available.');
      return;
    }
    navigation.navigate('Reviews', { productId: product._id, productName: product.name });
  };

  const renderRow = (review: ApiReview) => {
    const product = getProduct(review);
    const image = getProductImage(review);
    return (
      <TouchableOpacity
        key={review._id}
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => handleOpenProductReviews(review)}
        activeOpacity={0.7}
      >
        <View style={[styles.thumbBox, { backgroundColor: colors.surface }]}>
          {image ? (
            <Image source={{ uri: image }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <Ionicons name="cube-outline" size={24} color={colors.textSecondary} />
          )}
        </View>
        <View style={styles.rowBody}>
          <View style={styles.rowTitleRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
              {product?.name ?? 'Product no longer available'}
            </Text>
          </View>
          <View style={styles.rowRatingRow}>
            <RatingStars rating={review.rating} reviewCount={1} showCount={false} size={13} />
            <Text style={[styles.rowDate, { color: colors.textSecondary }]}>
              · {formatDate(review.createdAt)}
            </Text>
          </View>
          <Text style={[styles.rowComment, { color: colors.textSecondary }]} numberOfLines={1}>
            {review.comment}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <ScreenHeader title="My Reviews" />

      {loading ? (
        <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={6} withAvatar />
        </ModalScrollView>
      ) : loadError && reviews.length === 0 ? (
        <ErrorState
          title="Couldn't load reviews"
          message="Something went wrong while fetching your reviews. Please try again."
          onRetry={loadFirstPage}
        />
      ) : (
        <>
          <View style={styles.countBar}>
            <Ionicons name="star-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.countBarText, { color: colors.textSecondary }]}>
              {stats.total} {stats.total === 1 ? 'review' : 'reviews'}
            </Text>
          </View>

          <ModalScrollView
            contentContainerStyle={styles.content}
            refreshControl={
              <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {reviews.length === 0 ? (
              <EmptyState
                icon="star-outline"
                title="No reviews yet"
                subtitle="Reviews you write on purchased products will show up here."
                action={
                  <Button
                    title="Explore Products"
                    onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
                    leftIcon={
                      <Ionicons name="storefront-outline" size={16} color={colors.primaryText} />
                    }
                  />
                }
              />
            ) : (
              <>
                {reviews.map(renderRow)}
                {reviews.length < total && (
                  <TouchableOpacity
                    style={[styles.loadMoreBtn, { borderColor: colors.border }]}
                    onPress={loadMore}
                    disabled={loadingMore}
                    activeOpacity={0.7}
                  >
                    {loadingMore ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                        Load More ({reviews.length} of {total})
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
              </>
            )}
          </ModalScrollView>
        </>
      )}
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    countBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.xs,
    },
    countBarText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
    content: { padding: SPACING.screen, paddingTop: SPACING.xs },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: SPACING.md,
      ...shadow(1),
    },
    thumbBox: {
      width: 56,
      height: 56,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    thumb: { width: '100%', height: '100%' },
    rowBody: { flex: 1 },
    rowTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    rowTitle: { flex: 1, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowRatingRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xxs },
    rowDate: { fontSize: FONT_SIZE.xs, marginLeft: SPACING.xs },
    rowComment: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    loadMoreBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
      marginTop: SPACING.xs,
    },
    loadMoreText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  });

export default MyReviewsScreen;
