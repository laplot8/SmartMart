import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { showToast } from '../../../utils/toast';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'Reviews'>;

interface Review {
  id: string;
  userName: string;
  rating: number;
  comment: string;
  date: string;
}

const DUMMY_REVIEWS: Review[] = [
  {
    id: 'r1',
    userName: 'Alice M.',
    rating: 5,
    comment: 'Absolutely love this product! Exceeded my expectations.',
    date: '2026-06-15',
  },
  {
    id: 'r2',
    userName: 'John D.',
    rating: 4,
    comment: 'Great quality for the price. Would recommend.',
    date: '2026-06-10',
  },
  {
    id: 'r3',
    userName: 'Sarah K.',
    rating: 3,
    comment: 'Decent product but could be better.',
    date: '2026-05-28',
  },
];

const ReviewsScreen = ({ route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { productName } = route.params;
  const [reviews] = useState<Review[]>(DUMMY_REVIEWS);
  const [userRating, setUserRating] = useState(0);
  const [userComment, setUserComment] = useState('');

  const handleSubmitReview = () => {
    if (userRating === 0) {
      showToast.error('Please select a rating');
      return;
    }
    if (!userComment.trim()) {
      showToast.error('Please write a comment');
      return;
    }
    showToast.success('Review submitted successfully!');
    setUserRating(0);
    setUserComment('');
  };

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
          <Button title="Submit Review" onPress={handleSubmitReview} />
        </View>

        <Text style={[styles.reviewsTitle, { color: colors.text }]}>
          {reviews.length} Review{reviews.length !== 1 ? 's' : ''}
        </Text>

        {reviews.map(review => (
          <View key={review.id} style={[styles.reviewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.reviewHeader}>
              <View style={[styles.avatar, { backgroundColor: colors.primary + '20' }]}>
                <Text style={[styles.avatarText, { color: colors.primary }]}>
                  {review.userName.charAt(0)}
                </Text>
              </View>
              <View style={styles.reviewUserInfo}>
                <Text style={[styles.reviewUserName, { color: colors.text }]}>
                  {review.userName}
                </Text>
                <Text style={[styles.reviewDate, { color: colors.textSecondary }]}>
                  {review.date}
                </Text>
              </View>
              <View style={styles.reviewStars}>
                {Array(5).fill(null).map((_, i) => (
                  <Ionicons
                    key={i}
                    name={i < review.rating ? 'star' : 'star-outline'}
                    size={14}
                    color={SEMANTIC.star}
                  />
                ))}
              </View>
            </View>
            <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
              {review.comment}
            </Text>
          </View>
        ))}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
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
    reviewUserName: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    reviewDate: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    reviewStars: {
      flexDirection: 'row',
    },
    reviewComment: {
      fontSize: FONT_SIZE.md,
      lineHeight: 20,
    },
  });

export default ReviewsScreen;