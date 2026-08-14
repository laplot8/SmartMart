import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
  TextInput,
} from 'react-native';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import ModalSheet from '../../../components/layouts/ModalSheet';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { ModalFlatList, ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNotifications } from '../../../context/NotificationContext';
import { logger } from '../../../utils/logger';
import { addressApi, ApiAddress, AddressInput } from '../api/addressApi';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'ShippingAddress'>;

type Address = ApiAddress;

const EMPTY_FIELDS: AddressInput = {
  label: '',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  isDefault: false,
};

const GUEST_ADDRESSES_KEY = '@addresses_guest_v2';

const ShippingAddressScreen = ({}: Props) => {
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();
  const { isAuthenticated, currentUserId } = useAuth();
  const styles = createStyles(colors);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);

  const isRealAccount = isAuthenticated && !!currentUserId && currentUserId !== 'guest';

  const [showAddressModal, setShowAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  const [form, setForm] = useState<AddressInput>({ ...EMPTY_FIELDS });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const fullNameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const line1Ref = useRef<TextInput>(null);
  const line2Ref = useRef<TextInput>(null);
  const cityRef = useRef<TextInput>(null);
  const stateRef = useRef<TextInput>(null);
  const postalCodeRef = useRef<TextInput>(null);
  const countryRef = useRef<TextInput>(null);

  const updateField = (key: keyof AddressInput, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const { addNotification } = useNotifications();
  const notifyAccountChange = (title: string, message: string) =>
    addNotification({ title, message, category: 'Address' });

  const loadAddresses = useCallback(async () => {
    try {
      if (isRealAccount) {
        const res = await addressApi.list();
        setAddresses(res.data.addresses);
      } else {
        const json = await AsyncStorage.getItem(GUEST_ADDRESSES_KEY);
        setAddresses(json ? JSON.parse(json) : []);
      }
    } catch (e) {
      logger.log('Error loading addresses', e);
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, [isRealAccount]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const { refreshing, onRefresh } = useRefresh(loadAddresses);

  const resetAddressForm = () => {
    setForm({ ...EMPTY_FIELDS });
    setEditingAddress(null);
    setErrors({});
  };

  const populateAddressForm = (addr: Address) => {
    setForm({
      label: addr.label,
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
      isDefault: addr.isDefault,
    });
    setErrors({});
  };

  const validateFields = (f: AddressInput): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!f.label.trim()) e.label = t('validation.fullNameRequired');
    if (!f.fullName.trim()) e.fullName = t('validation.fullNameRequired');
    if (!f.phone.trim()) e.phone = t('validation.phoneRequired');
    else if (!/^[0-9+()\- ]{7,15}$/.test(f.phone.trim())) e.phone = t('validation.phoneInvalid');
    if (!f.country.trim()) e.country = t('validation.countryRequired');
    if (!f.state.trim()) e.state = t('validation.stateRequired');
    if (!f.city.trim()) e.city = t('validation.cityRequired');
    if (!f.postalCode.trim()) e.postalCode = t('validation.postalRequired');
    else if (!/^[0-9A-Za-z\- ]{3,10}$/.test(f.postalCode.trim()))
      e.postalCode = t('validation.postalInvalid');
    if (!f.line1.trim()) e.line1 = t('validation.streetRequired');
    return e;
  };

  const handleSaveAddress = async () => {
    if (saving) return;

    const errs = validateFields(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      showAlert({
        title: t('msg.error'),
        message: t('address.requiredFields'),
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      if (isRealAccount) {
        const res = editingAddress
          ? await addressApi.update(editingAddress.id, form)
          : await addressApi.add(form);
        setAddresses(res.data.addresses);
      } else {
        const newAddress: Address = {
          id: editingAddress?.id || `addr_${Date.now()}`,
          ...form,
          isDefault: form.isDefault || addresses.length === 0,
        };
        let updated = [...addresses];
        if (newAddress.isDefault) {
          updated = updated.map(a => ({ ...a, isDefault: false }));
        }
        if (editingAddress) {
          const idx = updated.findIndex(a => a.id === editingAddress.id);
          if (idx >= 0) updated[idx] = newAddress;
        } else {
          updated.push(newAddress);
        }
        await AsyncStorage.setItem(GUEST_ADDRESSES_KEY, JSON.stringify(updated));
        setAddresses(updated);
      }

      setShowAddressModal(false);
      resetAddressForm();

      notifyAccountChange(
        t('address.updated'),
        t('address.updatedBody', {
          action: editingAddress ? 'updated' : 'added',
          location: form.city ? ` (${form.city})` : '',
        }),
      );
    } catch (e) {
      logger.error('ShippingAddressScreen: saveAddress error', e);
      showAlert({
        title: t('msg.error'),
        message: t('address.saveFailed'),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      if (isRealAccount) {
        const res = await addressApi.setDefault(id);
        setAddresses(res.data.addresses);
      } else {
        const updated = addresses.map(a => ({ ...a, isDefault: a.id === id }));
        await AsyncStorage.setItem(GUEST_ADDRESSES_KEY, JSON.stringify(updated));
        setAddresses(updated);
      }
      notifyAccountChange(t('address.defaultUpdated'), t('address.defaultUpdatedBody'));
    } catch (e) {
      logger.error('ShippingAddressScreen: setDefault error', e);
    }
  };

  const handleDeleteAddress = (id: string) => {
    showAlert({
      title: t('address.deleteTitle'),
      message: t('address.deleteMessage'),
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (isRealAccount) {
                const res = await addressApi.remove(id);
                setAddresses(res.data.addresses);
              } else {
                const updated = addresses.filter(a => a.id !== id);
                await AsyncStorage.setItem(GUEST_ADDRESSES_KEY, JSON.stringify(updated));
                setAddresses(updated);
              }
              if (editingAddress?.id === id) {
                setShowAddressModal(false);
                resetAddressForm();
              }
              notifyAccountChange(t('address.removed'), t('address.removedBody'));
            } catch (e) {
              logger.error('ShippingAddressScreen: delete error', e);
            }
          },
        },
      ],
    });
  };

  const openAddAddress = () => {
    resetAddressForm();
    setShowAddressModal(true);
  };

  const openEditAddress = (addr: Address) => {
    populateAddressForm(addr);
    setEditingAddress(addr);
    setShowAddressModal(true);
  };

  const renderAddressItem = ({ item }: { item: Address }) => (
    <View
      style={[
        styles.listCard,
        { backgroundColor: colors.card, borderColor: colors.border },
        shadow(1),
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconWrap, { backgroundColor: colors.primary + '14' }]}>
          <Ionicons
            name={item.isDefault ? 'home' : 'location-outline'}
            size={20}
            color={colors.primary}
          />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.nameRow}>
            <Text style={[styles.cardName, { color: colors.text }]}>{item.label}</Text>
            {item.isDefault && (
              <View style={[styles.defaultBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.defaultBadgeText}>Default</Text>
              </View>
            )}
          </View>
          <Text style={[styles.cardLinePrimary, { color: colors.text }]}>{item.fullName}</Text>
          <Text style={[styles.cardLine, { color: colors.textSecondary }]}>
            {item.line1}
            {item.line2 ? `, ${item.line2}` : ''}
          </Text>
          <Text style={[styles.cardLine, { color: colors.textSecondary }]}>
            {item.city}, {item.state} {item.postalCode}
          </Text>
          <Text style={[styles.cardLine, { color: colors.textSecondary }]}>
            {item.country} · {item.phone}
          </Text>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnEdit]}
            onPress={() => openEditAddress(item)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="create-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.actionBtnDelete,
              {
                backgroundColor: isDark ? SEMANTIC.danger + '1A' : SEMANTIC.dangerBg,
              },
            ]}
            onPress={() => handleDeleteAddress(item.id)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="trash-outline" size={18} color={SEMANTIC.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {!item.isDefault && (
        <TouchableOpacity style={styles.setDefaultRow} onPress={() => handleSetDefault(item.id)}>
          <Ionicons name="star-outline" size={16} color={colors.primary} />
          <Text style={styles.setDefaultText}>{t('address.setDefault')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const summary =
    addresses.length > 0 ? (
      <View style={[styles.summary, { backgroundColor: colors.primary + '12' }]}>
        <Ionicons name="location" size={16} color={colors.primary} style={styles.summaryIcon} />
        <Text style={[styles.summaryTitle, { color: colors.primary }]}>
          {addresses.length} {addresses.length === 1 ? 'address' : 'addresses'} saved
        </Text>
      </View>
    ) : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('address.title')} />

      {loading ? (
        <ModalScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={5} />
        </ModalScrollView>
      ) : addresses.length === 0 ? (
        <View style={styles.center}>
          <EmptyState
            icon="location-outline"
            title={t('address.noAddresses')}
            subtitle={t('address.noAddressesSub')}
          />
        </View>
      ) : (
        <ModalFlatList
          data={addresses}
          keyExtractor={item => item.id}
          renderItem={renderAddressItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={summary}
          initialNumToRender={6}
          removeClippedSubviews={true}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Button
          title={t('address.addTitle')}
          leftIcon={<Ionicons name="add" size={20} color={colors.primaryText} />}
          onPress={openAddAddress}
        />
      </View>

      <ModalSheet
        visible={showAddressModal}
        onClose={() => {
          setShowAddressModal(false);
          resetAddressForm();
        }}
        title={editingAddress ? t('address.editTitle') : t('address.addTitle')}
      >
        <KeyboardScreen
          contentContainerStyle={{
            paddingTop: SPACING.lg,
            paddingHorizontal: SPACING.lg,
            paddingBottom: SPACING.xl,
          }}
        >
          <InputField
            label={t('address.label')}
            type="text"
            maxLength={30}
            value={form.label}
            onChangeText={v => updateField('label', v)}
            placeholder="e.g. Home, Work"
            autoCapitalize="words"
            error={errors.label}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => fullNameRef.current?.focus()}
            required
          />
          <InputField
            ref={fullNameRef}
            label={t('address.fullName')}
            type="name"
            value={form.fullName}
            onChangeText={v => updateField('fullName', v)}
            placeholder="e.g. John Doe"
            autoCapitalize="words"
            error={errors.fullName}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => phoneRef.current?.focus()}
            required
          />
          <InputField
            ref={phoneRef}
            label={t('address.phoneNumber')}
            type="phone"
            value={form.phone}
            onChangeText={v => updateField('phone', v)}
            placeholder="e.g. 0300 1234567"
            keyboardType="phone-pad"
            error={errors.phone}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => line1Ref.current?.focus()}
            required
          />
          <InputField
            ref={line1Ref}
            label={t('address.line1')}
            type="text"
            maxLength={150}
            value={form.line1}
            onChangeText={v => updateField('line1', v)}
            placeholder="e.g. 12-B Main Boulevard"
            autoCapitalize="words"
            error={errors.line1}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => line2Ref.current?.focus()}
            required
          />
          <InputField
            ref={line2Ref}
            label={t('address.line2')}
            type="text"
            maxLength={150}
            value={form.line2 || ''}
            onChangeText={v => updateField('line2', v)}
            placeholder="e.g. DHA Phase 5"
            autoCapitalize="words"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => cityRef.current?.focus()}
          />
          <InputField
            ref={cityRef}
            label={t('address.city')}
            type="name"
            value={form.city}
            onChangeText={v => updateField('city', v)}
            placeholder="e.g. Lahore"
            autoCapitalize="words"
            error={errors.city}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => stateRef.current?.focus()}
            required
          />
          <InputField
            ref={stateRef}
            label={t('address.state')}
            type="name"
            value={form.state}
            onChangeText={v => updateField('state', v)}
            placeholder="e.g. Punjab"
            autoCapitalize="words"
            error={errors.state}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => postalCodeRef.current?.focus()}
            required
          />
          <InputField
            ref={postalCodeRef}
            label={t('address.postalCode')}
            type="number"
            value={form.postalCode}
            onChangeText={v => updateField('postalCode', v)}
            placeholder="e.g. 54000"
            keyboardType="number-pad"
            error={errors.postalCode}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => countryRef.current?.focus()}
            required
          />
          <InputField
            ref={countryRef}
            label={t('address.country')}
            type="name"
            value={form.country}
            onChangeText={v => updateField('country', v)}
            placeholder="e.g. Pakistan"
            autoCapitalize="words"
            error={errors.country}
            returnKeyType="done"
            onSubmitEditing={handleSaveAddress}
            required
          />

          <View style={[styles.prefsDivider, { backgroundColor: colors.border }]} />

          <View style={styles.toggleRow}>
            <View style={styles.toggleTextWrap}>
              <Text style={[styles.toggleText, { color: colors.text }]}>
                {t('address.defaultLabel')}
              </Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t('address.defaultSub')}
              </Text>
            </View>
            <Switch
              value={!!form.isDefault}
              onValueChange={v => setForm(prev => ({ ...prev, isDefault: v }))}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <Button
            title={saving ? t('address.saving') : t('address.save')}
            onPress={handleSaveAddress}
            loading={saving}
            disabled={saving}
            style={styles.saveButton}
          />
        </KeyboardScreen>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.screen,
    },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      marginBottom: SPACING.lg,
    },
    summaryIcon: {
      marginRight: SPACING.sm,
    },
    summaryTitle: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.bold,
    },
    listContent: {
      padding: SPACING.screen,
      flexGrow: 1,
    },
    listCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      marginBottom: SPACING.md,
      overflow: 'hidden',
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      padding: SPACING.lg,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    cardBody: {
      flex: 1,
      marginRight: SPACING.sm,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginBottom: SPACING.xxs,
    },
    cardName: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      marginRight: SPACING.sm,
    },
    cardLinePrimary: {
      fontSize: FONT_SIZE.md,
      lineHeight: FONT_LINE_HEIGHT.normal,
      fontWeight: FONT_WEIGHT.medium,
      marginBottom: SPACING.xxs,
    },
    cardLine: {
      fontSize: FONT_SIZE.sm,
      lineHeight: FONT_LINE_HEIGHT.normal,
    },
    cardActions: {
      flexDirection: 'column',
      alignItems: 'center',
    },
    actionBtn: {
      width: 40,
      height: 40,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBtnEdit: {
      backgroundColor: colors.primary + '14',
    },
    actionBtnDelete: {
      backgroundColor: SEMANTIC.dangerBg,
      marginTop: SPACING.xs,
    },
    setDefaultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary + '0F',
      borderRadius: RADIUS.md,
      marginHorizontal: SPACING.lg,
      marginVertical: SPACING.sm,
      paddingVertical: SPACING.md,
    },
    setDefaultText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginLeft: SPACING.xs,
      color: colors.primary,
    },
    defaultBadge: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.pill,
    },
    defaultBadgeText: {
      color: '#fff',
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.medium,
    },
    footer: {
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.md,
      borderTopWidth: 1,
    },
    prefsDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: SPACING.lg,
    },
    toggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      borderColor: colors.border,
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.lg,
      marginVertical: SPACING.sm,
    },
    toggleTextWrap: {
      flex: 1,
      marginRight: SPACING.md,
    },
    toggleText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    toggleSub: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    saveButton: {
      marginTop: SPACING.xl,
    },
  });

export default ShippingAddressScreen;
