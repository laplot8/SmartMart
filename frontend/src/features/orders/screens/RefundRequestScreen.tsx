import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import Button from '../../../components/buttons/Button';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { orderApi, RefundCategory } from '../api/orderApi';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'RefundRequest'>;

interface SelectedImage {
  uri: string;
  name: string;
  type: string;
}

const MAX_PHOTOS = 5;

const REFUND_REASONS: { label: string; value: RefundCategory }[] = [
  { label: 'Item damaged or defective', value: 'damaged' },
  { label: 'Wrong item received', value: 'wrong_item' },
  { label: 'Item not as described', value: 'not_as_described' },
  { label: 'Missing parts or accessories', value: 'missing_parts' },
  { label: 'Quality not as expected', value: 'quality' },
  { label: 'Delivered late / never arrived', value: 'late_delivery' },
  { label: 'Other', value: 'other' },
];

const SectionCard = ({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) => {
  const { colors } = useTheme();
  return (
    <View style={[sectionCardStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={sectionCardStyles.cardHeader}>
        <View style={[sectionCardStyles.cardIconBox, { backgroundColor: colors.primary + '18' }]}>
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
        <View style={sectionCardStyles.cardHeaderText}>
          <Text style={[sectionCardStyles.cardTitle, { color: colors.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[sectionCardStyles.cardSubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
};

const sectionCardStyles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    marginBottom: SPACING.xs,
    ...shadow(1),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xxs,
  },
  cardIconBox: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  cardHeaderText: { flex: 1 },
  cardTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
  cardSubtitle: { fontSize: FONT_SIZE.xs, marginTop: 1 },
});

const RefundRequestScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { orderId } = route.params;

  const [orderInfo, setOrderInfo] = useState<{ orderNumber?: string; date?: string; time?: string } | null>(null);
  const [isReRequest, setIsReRequest] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<SelectedImage[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ reason?: string; details?: string }>({});

  useEffect(() => {
    let active = true;
    orderApi
      .getOrderTracking(orderId)
      .then(res => {
        if (active) {
          setOrderInfo({
            orderNumber: res.data.trackingNumber ?? undefined,
            date: res.data.orderDate,
            time: res.data.orderTime,
          });
          const count = res.data.refundRequestCount ?? 0;
          setIsReRequest(res.data.refundStatus === 'rejected' && count === 1);
        }
      })
      .catch(e => logger.error('RefundRequestScreen: fetch order info error', e));
    return () => {
      active = false;
    };
  }, [orderId]);

  const pickPhotos = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      maxWidth: 1200,
      maxHeight: 1200,
      quality: 0.8,
      selectionLimit: MAX_PHOTOS - photos.length,
    });
    if (!result.didCancel && result.assets) {
      const picked: SelectedImage[] = result.assets.map(asset => ({
        uri: asset.uri ?? '',
        name: asset.fileName ?? `photo_${Date.now()}.jpg`,
        type: asset.type ?? 'image/jpeg',
      }));
      setPhotos(prev => [...prev, ...picked].slice(0, MAX_PHOTOS));
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const doSubmit = useCallback(() => {
    setSubmitting(true);
    orderApi
      .requestRefund(orderId, reason as RefundCategory, details.trim())
      .then(() => {
        showAlert({
          title: 'Refund Requested',
          message:
            'Your refund request has been submitted. Our team will review it and you will be notified once it is processed.',
          variant: 'success',
          actions: [{ text: 'OK' }],
        });
        navigation.goBack();
      })
      .catch(() => showToast.error('Failed to submit refund request'))
      .finally(() => setSubmitting(false));
  }, [reason, details, orderId, navigation]);

  const handleSubmit = useCallback(() => {
    const nextErrors: { reason?: string; details?: string } = {};
    if (!reason) nextErrors.reason = 'Please select a refund reason';
    if (!details.trim()) {
      nextErrors.details = 'Please provide additional details';
    } else if (details.trim().length < 10) {
      nextErrors.details = 'Please provide a little more detail (at least 10 characters)';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    showAlert({
      title: isReRequest ? 'Submit Refund Request Again?' : 'Request a Refund?',
      message:
        'Please review the details you entered carefully — once submitted, you cannot edit your refund request.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit Request',
          style: 'destructive',
          onPress: doSubmit,
        },
      ],
    });
  }, [reason, details, isReRequest, doSubmit]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={isReRequest ? 'Request Refund Again' : 'Request Refund'} />
      <KeyboardScreen contentContainerStyle={styles.content}>
        {isReRequest && (
          <View style={[styles.reRequestNote, { backgroundColor: colors.primary + '12' }]}>
            <Ionicons name="refresh-circle-outline" size={20} color={colors.primary} />
            <Text style={[styles.reRequestNoteText, { color: colors.primary }]}>
              Your previous refund request was not approved. You have one more
              chance to submit a new request.
            </Text>
          </View>
        )}
        <SectionCard icon="receipt-outline" title="Order" subtitle="Refunding the amount you paid for this order">
          <View style={styles.orderRow}>
            <View style={[styles.orderIconBox, { backgroundColor: colors.primary + '12' }]}>
              <Ionicons name="cube-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.orderText}>
              <Text style={[styles.orderNumber, { color: colors.text }]}>
                {orderInfo?.orderNumber
                  ? `Order #${orderInfo.orderNumber}`
                  : `Order #${orderId.slice(-6)}`}
              </Text>
              {orderInfo?.date ? (
                <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
                  Placed on {orderInfo.date} at {orderInfo.time}
                </Text>
              ) : null}
            </View>
          </View>
        </SectionCard>

        <SectionCard icon="alert-circle-outline" title="Reason for Refund" subtitle="Tell us why you want a refund">
          <Dropdown
            label="Select a reason"
            value={reason}
            options={REFUND_REASONS}
            onChange={value => {
              setReason(value);
              if (errors.reason) setErrors(e => ({ ...e, reason: '' }));
            }}
            placeholder="Choose a reason"
            error={errors.reason}
            searchable
            compact
            required
          />

          <InputField
            label="Additional Details"
            placeholder="Describe the issue in detail — e.g. what's wrong with the product..."
            value={details}
            onChangeText={text => {
              setDetails(text);
              if (errors.details) setErrors(e => ({ ...e, details: '' }));
            }}
            error={errors.details}
            multiline
            numberOfLines={3}
            maxLength={500}
            returnKeyType="default"
            compact
            required
          />
        </SectionCard>

        <SectionCard
          icon="images-outline"
          title="Photo Evidence"
          subtitle={`Attach photos (optional, up to ${MAX_PHOTOS})`}
        >
          {photos.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.photoScroll}
            >
              {photos.map((img, index) => (
                <View key={`${img.uri}-${index}`} style={styles.photoContainer}>
                  <Image source={{ uri: img.uri }} style={styles.photo} />
                  <TouchableOpacity
                    style={styles.photoRemoveBtn}
                    onPress={() => removePhoto(index)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="close" size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
          {photos.length < MAX_PHOTOS && (
            <TouchableOpacity
              style={[styles.addPhotoBtn, { borderColor: colors.primary }]}
              onPress={pickPhotos}
              activeOpacity={0.7}
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={[styles.addPhotoText, { color: colors.primary }]}>
                {photos.length === 0 ? 'Add Photos' : 'Add More'}
              </Text>
            </TouchableOpacity>
          )}
        </SectionCard>

        <View style={[styles.infoBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            Refunds are reviewed by our support team and typically processed
            within 3–5 business days after approval.
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('RefundPolicy')}
          activeOpacity={0.7}
          style={styles.policyLinkRow}
        >
          <Text style={[styles.policyLinkText, { color: colors.primary }]}>
            Read our Refund Policy
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </TouchableOpacity>

        <Button
          title={isReRequest ? 'Submit Refund Request Again' : 'Submit Refund Request'}
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingTop: SPACING.sm, paddingBottom: SPACING.lg },
    orderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: SPACING.xxs,
    },
    orderIconBox: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.sm,
    },
    orderText: { flex: 1 },
    orderNumber: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    orderDate: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    photoScroll: { marginTop: SPACING.sm, marginBottom: SPACING.xs },
    photoContainer: {
      position: 'relative',
      marginRight: SPACING.sm,
    },
    photo: {
      width: 84,
      height: 84,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.surface,
    },
    photoRemoveBtn: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    addPhotoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      marginTop: SPACING.xxs,
    },
    addPhotoText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    infoBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.sm,
      marginTop: SPACING.xxs,
      marginBottom: SPACING.sm,
    },
    infoText: { flex: 1, fontSize: FONT_SIZE.xs, lineHeight: 16 },
    reRequestNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
    },
    reRequestNoteText: { flex: 1, fontSize: FONT_SIZE.sm, lineHeight: 18, fontWeight: FONT_WEIGHT.medium },
    policyLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.xxs,
      marginBottom: SPACING.sm,
    },
    policyLinkText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  });

export default RefundRequestScreen;
