import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useAuth } from '../../../context/AuthContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { reviewApi, mapReview, MappedReview } from '../api/reviewApi';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'Reviews'>;

const getErrorMessage = (e: any): string => {
  return e?.response?.data?.error?.message || e?.message || 'Something went wrong';
};

const ReviewsScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { productId, productName } = route.params;
  const { isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState<MappedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [userComment, setUserComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await reviewApi.list(productId);
      setReviews(res.data.reviews.map(mapReview));
    } catch (e) {
      logger.error('ReviewsScreen: fetch reviews error', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSubmitReview = async () => {
    if (userRating === 0) {
      showToast.error('Please select a rating');
      return;
    }
    if (!userComment.trim()) {
      showToast.error('Please write a comment');
      return;
    }
    setSubmitting(true);
    try {
      const res = await reviewApi.create({
        productId,
        rating: userRating,
        comment: userComment.trim(),
      });
      const mapped = mapReview(res.data.review);
      setReviews(prev => [mapped, ...prev]);
      showToast.success('Review submitted successfully!');
      setUserRating(0);
      setUserComment('');
    } catch (e) {
      const message = getErrorMessage(e);
      if (message.includes('purchased')) {
        showToast.error('You can only review products you have purchased');
      } else if (message.includes('already reviewed')) {
        showToast.error('You have already reviewed this product');
      } else if (message.includes('Authentication')) {
        showToast.error('Please log in to review this product');
      } else {
        showToast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderStars = (rating: number, size: number) => (
    <View style={styles.reviewStars}>
      {Array(5).fill(null).map((_, i) => (
        <Ionicons
          key={i}
          name={i < rating ? 'star' : 'star-outline'}
          size={size}
          color={SEMANTIC.star}
        />
      ))}
    </View>
  );

  const renderWriteCard = () => {
    if (!isAuthenticated) {
      return (
        <View style={[styles.writeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.writeTitle, { color: colors.text }]}>
            Write a Review
          </Text>
          <Text style={[styles.loginHint, { color: colors.textSecondary }]}>
            Log in to share your experience with this product.
          </Text>
          <Button
            title="Login to Review"
            onPress={() =>
              navigation.navigate('Login', {
                from: 'Reviews',
                returnTo: 'Reviews',
              })
            }
          />
        </View>
      );
    }

    return (
      <View style={[styles.writeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.writeTitle, { color: colors.text }]}>
          Write a Review
        </Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map(star => (
            <TouchableOpacity
              key={star}
              onPress={() => setUserRating(star)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={star <= userRating ? 'star' : 'star-outline'}
                size={32}
                color={SEMANTIC.star}
                style={{ marginRight: SPACING.xs }}
              />
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          style={[styles.commentInput, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          placeholder="Share your experience..."
          placeholderTextColor={colors.textSecondary}
          value={userComment}
          onChangeText={setUserComment}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
        <Button title="Submit Review" onPress={handleSubmitReview} loading={submitting} disabled={submitting} />
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Reviews" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Reviews" />
        <ErrorState
          title="Could not load reviews"
          message="Something went wrong while loading reviews. Please try again."
          onRetry={fetchReviews}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Reviews" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.productName, { color: colors.text }]}>
          {productName}
        </Text>

        {renderWriteCard()}

        <Text style={[styles.reviewsTitle, { color: colors.text }]}>
          {reviews.length} Review{reviews.length !== 1 ? 's' : ''}
        </Text>

        {reviews.length === 0 ? (
          <EmptyState
            icon="star-outline"
            title="No reviews yet"
            subtitle="Be the first to review this product."
          />
        ) : (
          reviews.map(review => (
            <View key={review.id} style={[styles.reviewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.reviewHeader}>
                <View style={[styles.avatar, { backgroundColor: colors.primary + '20' }]}>
                  <Text style={[styles.avatarText, { color: colors.primary }]}>
                    {review.userName.charAt(0)}
                  </Text>
                </View>
                <View style={styles.reviewUserInfo}>
                  <View style={styles.userNameRow}>
                    <Text style={[styles.reviewUserName, { color: colors.text }]}>
                      {review.userName}
                    </Text>
                    {review.verified && (
                      <View style={[styles.verifiedBadge, { backgroundColor: SEMANTIC.success + '1A' }]}>
                        <Ionicons name="checkmark-circle" size={12} color={SEMANTIC.success} />
                        <Text style={[styles.verifiedText, { color: SEMANTIC.success }]}>Verified</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.reviewDate, { color: colors.textSecondary }]}>
                    {review.date}
                  </Text>
                </View>
                {renderStars(review.rating, 14)}
              </View>
              {review.title ? (
                <Text style={[styles.reviewTitle, { color: colors.text }]}>
                  {review.title}
                </Text>
              ) : null}
              <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
                {review.comment}
              </Text>
            </View>
          ))
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      padding: SPACING.screen,
    },
    productName: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.lg,
    },
    writeCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.xl,
      ...shadow(1),
    },
    writeTitle: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.md,
    },
    loginHint: {
      fontSize: FONT_SIZE.md,
      marginBottom: SPACING.md,
    },
    starRow: {
      flexDirection: 'row',
      marginBottom: SPACING.md,
    },
    commentInput: {
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      minHeight: 100,
      fontSize: FONT_SIZE.lg,
      marginBottom: SPACING.md,
    },
    reviewsTitle: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.md,
    },
    reviewCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
      ...shadow(1),
    },
    reviewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    avatarText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    reviewUserInfo: {
      flex: 1,
    },
    userNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
    },
    reviewUserName: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    verifiedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      paddingHorizontal: SPACING.xs,
      paddingVertical: 1,
      borderRadius: RADIUS.xs,
    },
    verifiedText: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.semibold,
    },
    reviewDate: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    reviewStars: {
      flexDirection: 'row',
    },
    reviewTitle: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
    },
    reviewComment: {
      fontSize: FONT_SIZE.md,
      lineHeight: 20,
    },
  });

export default ReviewsScreen;
