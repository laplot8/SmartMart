import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { adminApi } from '../../../features/admin/api/adminApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminBroadcast'>;
type BroadcastType = 'promotion' | 'system';
type Audience = 'all' | 'customer' | 'seller';
type Destination = '' | 'Main' | 'BestSellers' | 'Wishlist';

const TYPE_OPTIONS: { value: BroadcastType; label: string; hint: string }[] = [
  { value: 'promotion', label: 'Offer / Promotion', hint: 'Sales, discounts, new deals' },
  { value: 'system', label: 'System Announcement', hint: 'Maintenance, upgrades, general notices' },
];

const AUDIENCE_OPTIONS: { value: Audience; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'customer', label: 'Customers' },
  { value: 'seller', label: 'Sellers' },
];

// Deliberately a small, safe allow-list (matches the backend's
// broadcastNotificationSchema) rather than an arbitrary deep-link field —
// every option here is a screen every account can reach regardless of role.
const DESTINATION_OPTIONS: { value: Destination; label: string }[] = [
  { value: '', label: 'No destination' },
  { value: 'Main', label: 'Home' },
  { value: 'BestSellers', label: 'Best Sellers' },
  { value: 'Wishlist', label: 'Wishlist' },
];

const AdminBroadcastScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<BroadcastType>('promotion');
  const [audience, setAudience] = useState<Audience>('all');
  const [destination, setDestination] = useState<Destination>('');
  const [sending, setSending] = useState(false);

  const canSend = title.trim().length > 0 && body.trim().length > 0 && !sending;
  const audienceLabel = AUDIENCE_OPTIONS.find(a => a.value === audience)!.label;

  const handleSend = () => {
    if (!canSend) return;
    showAlert({
      title: `Send to ${audienceLabel}?`,
      message: `This notification will be sent immediately to ${
        audience === 'all'
          ? 'every customer, seller, and admin using the app'
          : audience === 'customer'
          ? 'every customer'
          : 'every seller'
      }. This cannot be undone.`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setSending(true);
            try {
              await adminApi.sendBroadcastNotification({
                title: title.trim(),
                body: body.trim(),
                type,
                audience,
                navigateTo: destination || undefined,
              });
              showToast.success(`Notification sent to ${audienceLabel.toLowerCase()}.`);
              setTitle('');
              setBody('');
              setDestination('');
            } catch (e) {
              logger.error('AdminBroadcastScreen: sendBroadcastNotification error', e);
              showToast.error('Failed to send notification. Please try again.');
            } finally {
              setSending(false);
            }
          },
        },
      ],
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Send Notification" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SEND TO</Text>
        <View style={styles.audienceRow}>
          {AUDIENCE_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.audienceChip,
                { backgroundColor: colors.card, borderColor: colors.border },
                audience === opt.value && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setAudience(opt.value)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.audienceChipLabel,
                  { color: audience === opt.value ? colors.primaryText : colors.text },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.sm }]}>TYPE</Text>
        <View style={styles.typeRow}>
          {TYPE_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.typeChip,
                { backgroundColor: colors.card, borderColor: colors.border },
                type === opt.value && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setType(opt.value)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.typeChipLabel,
                  { color: type === opt.value ? colors.primaryText : colors.text },
                ]}
              >
                {opt.label}
              </Text>
              <Text
                style={[
                  styles.typeChipHint,
                  { color: type === opt.value ? colors.primaryText : colors.textSecondary },
                ]}
              >
                {opt.hint}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <InputField
          label="Title"
          type="text"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Big Summer Sale!"
          maxLength={100}
          required
          compact
        />

        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.sm }]}>MESSAGE</Text>
        <TextInput
          style={[styles.messageInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
          placeholder="Write the notification message everyone will see..."
          placeholderTextColor={colors.textSecondary}
          value={body}
          onChangeText={setBody}
          multiline
          numberOfLines={5}
          maxLength={500}
          textAlignVertical="top"
        />
        <Text style={[styles.charCount, { color: colors.textSecondary }]}>{body.length}/500</Text>

        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.sm }]}>
          DESTINATION (OPTIONAL)
        </Text>
        <View style={styles.destinationRow}>
          {DESTINATION_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.destinationChip,
                { backgroundColor: colors.card, borderColor: colors.border },
                destination === opt.value && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setDestination(opt.value)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.audienceChipLabel,
                  { color: destination === opt.value ? colors.primaryText : colors.text },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {(title.trim() || body.trim()) && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.sm }]}>
              PREVIEW
            </Text>
            <View style={[styles.previewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.previewIconBox, { backgroundColor: colors.primary + '18' }]}>
                <Ionicons name={type === 'promotion' ? 'pricetag-outline' : 'megaphone-outline'} size={18} color={colors.primary} />
              </View>
              <View style={styles.previewText}>
                <Text style={[styles.previewTitle, { color: colors.text }]} numberOfLines={1}>
                  {title.trim() || 'Notification title'}
                </Text>
                <Text style={[styles.previewBody, { color: colors.textSecondary }]} numberOfLines={2}>
                  {body.trim() || 'Notification message will appear here.'}
                </Text>
              </View>
            </View>
          </>
        )}

        <Button
          title={sending ? 'Sending...' : `Send to ${audienceLabel}`}
          onPress={handleSend}
          loading={sending}
          disabled={!canSend}
          style={styles.sendButton}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.lg },
    sectionLabel: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      marginBottom: SPACING.xs,
    },
    audienceRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
    audienceChip: {
      flex: 1,
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingVertical: SPACING.sm,
      alignItems: 'center',
    },
    audienceChipLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    // Destination labels vary a lot in length ("No destination" vs "Home"),
    // so unlike the 3 equal-length audience chips these can't share a
    // flex:1 row — that squeezed the longest label onto two lines while its
    // neighbors stayed on one. Content-sized chips that wrap instead.
    destinationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.sm },
    destinationChip: {
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
      alignItems: 'center',
    },
    typeRow: { gap: SPACING.xs, marginBottom: SPACING.sm },
    typeChip: {
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.sm,
      ...shadow(1),
    },
    typeChipLabel: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    typeChipHint: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    messageInput: {
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      fontSize: FONT_SIZE.md,
      minHeight: 80,
    },
    charCount: {
      fontSize: FONT_SIZE.xs,
      textAlign: 'right',
      marginTop: SPACING.xxs,
    },
    sendButton: { marginTop: SPACING.md },
    previewCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      gap: SPACING.sm,
      ...shadow(1),
    },
    previewIconBox: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewText: { flex: 1 },
    previewTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
    previewBody: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs, lineHeight: 18 },
  });

export default AdminBroadcastScreen;
