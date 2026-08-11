import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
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

const TYPE_OPTIONS: { value: BroadcastType; label: string; hint: string }[] = [
  { value: 'promotion', label: 'Offer / Promotion', hint: 'Sales, discounts, new deals' },
  { value: 'system', label: 'System Announcement', hint: 'Maintenance, upgrades, general notices' },
];

const AUDIENCE_OPTIONS: { value: Audience; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'customer', label: 'Customers' },
  { value: 'seller', label: 'Sellers' },
];

const AdminBroadcastScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<BroadcastType>('promotion');
  const [audience, setAudience] = useState<Audience>('all');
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
              await adminApi.sendBroadcastNotification({ title: title.trim(), body: body.trim(), type, audience });
              showToast.success(`Notification sent to ${audienceLabel.toLowerCase()}.`);
              setTitle('');
              setBody('');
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

        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.md }]}>TYPE</Text>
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
        />

        <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: SPACING.md }]}>MESSAGE</Text>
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
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    sectionLabel: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      marginBottom: SPACING.sm,
    },
    audienceRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    audienceChip: {
      flex: 1,
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingVertical: SPACING.sm,
      alignItems: 'center',
    },
    audienceChipLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    typeRow: { gap: SPACING.sm, marginBottom: SPACING.md },
    typeChip: {
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      ...shadow(1),
    },
    typeChipLabel: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    typeChipHint: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    messageInput: {
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      fontSize: FONT_SIZE.md,
      minHeight: 110,
    },
    charCount: {
      fontSize: FONT_SIZE.xs,
      textAlign: 'right',
      marginTop: SPACING.xxs,
    },
    sendButton: { marginTop: SPACING.xl },
  });

export default AdminBroadcastScreen;
