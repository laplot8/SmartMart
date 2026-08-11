import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, Switch } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import Button from '../../../components/buttons/Button';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { authApi, SellerApplicationData } from '../api/authApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'SellerApplication'>;

const STATUS_COPY: Record<SellerApplicationData['status'], { title: string; message: string; color: keyof typeof SEMANTIC }> = {
  pending: {
    title: 'Application Under Review',
    message: "We've received your application. Our team will review it within 24-48 hours (it may take longer). We'll notify you as soon as a decision is made.",
    color: 'warning',
  },
  approved: {
    title: 'Application Approved',
    message: "Your seller application was approved! Head to your Profile to access the Seller Dashboard.",
    color: 'success',
  },
  rejected: {
    title: 'Application Not Approved',
    message: 'Your previous application was not approved. You can submit a new one below.',
    color: 'danger',
  },
};

const SellerApplicationScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { submitSellerApplication } = useAuth();

  const [loadingStatus, setLoadingStatus] = useState(true);
  const [application, setApplication] = useState<SellerApplicationData | null>(null);
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [sellsFromHome, setSellsFromHome] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const phoneRef = useRef<TextInput>(null);
  const locationRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setLoadingStatus(true);
      const res = await authApi.getSellerApplicationStatus();
      setApplication(res.data.application);
    } catch (e) {
      logger.error('SellerApplicationScreen: fetchStatus error', e);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSubmit = async () => {
    if (!shopName.trim() || !phone.trim()) {
      showToast.error('Shop name and phone are required');
      return;
    }
    if (!sellsFromHome && !location.trim()) {
      showToast.error('Location is required unless you sell from home');
      return;
    }
    setSubmitting(true);
    try {
      await submitSellerApplication({
        shopName: shopName.trim(),
        phone: phone.trim(),
        description: description.trim() || undefined,
        location: sellsFromHome ? undefined : location.trim(),
        sellsFromHome,
      });
      fetchStatus();
    } catch {
      // error toast already shown by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingStatus) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Become a Seller" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  const showForm = !application || application.status === 'rejected';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Become a Seller" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        {application && (
          <View style={[styles.statusCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statusTitle, { color: SEMANTIC[STATUS_COPY[application.status].color] }]}>
              {STATUS_COPY[application.status].title}
            </Text>
            <Text style={[styles.statusMessage, { color: colors.textSecondary }]}>
              {STATUS_COPY[application.status].message}
            </Text>
            {application.status === 'approved' && (
              <Button title="Done" onPress={() => navigation.goBack()} style={{ marginTop: SPACING.md }} />
            )}
          </View>
        )}

        {showForm && (
          <>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              Tell us about your shop. All fields marked required must be filled in — our team
              typically reviews applications within 24-48 hours.
            </Text>

            <Text style={[styles.label, { color: colors.text }]}>Shop Name *</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              placeholder="e.g. Sara's Electronics"
              placeholderTextColor={colors.textSecondary}
              value={shopName}
              onChangeText={setShopName}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => phoneRef.current?.focus()}
            />

            <Text style={[styles.label, { color: colors.text }]}>Phone Number *</Text>
            <TextInput
              ref={phoneRef}
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              placeholder="Phone number"
              placeholderTextColor={colors.textSecondary}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() =>
                sellsFromHome ? descriptionRef.current?.focus() : locationRef.current?.focus()
              }
            />

            <View style={styles.switchRow}>
              <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>
                I sell from home (no physical shop)
              </Text>
              <Switch
                value={sellsFromHome}
                onValueChange={setSellsFromHome}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            {!sellsFromHome && (
              <>
                <Text style={[styles.label, { color: colors.text }]}>Shop Location *</Text>
                <TextInput
                  ref={locationRef}
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  placeholder="Shop address / area"
                  placeholderTextColor={colors.textSecondary}
                  value={location}
                  onChangeText={setLocation}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => descriptionRef.current?.focus()}
                />
              </>
            )}

            <Text style={[styles.label, { color: colors.text }]}>Description (optional)</Text>
            <TextInput
              ref={descriptionRef}
              style={[styles.input, styles.multiline, { color: colors.text, borderColor: colors.border }]}
              placeholder="What do you plan to sell?"
              placeholderTextColor={colors.textSecondary}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <Button
              title="Submit Application"
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting}
              style={{ marginTop: SPACING.lg }}
            />
          </>
        )}
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    hint: { fontSize: FONT_SIZE.md, marginBottom: SPACING.lg },
    label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs, marginTop: SPACING.md },
    input: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, fontSize: FONT_SIZE.md },
    multiline: { minHeight: 100 },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.lg },
    statusCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.lg },
    statusTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xs },
    statusMessage: { fontSize: FONT_SIZE.md },
  });

export default SellerApplicationScreen;
