import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
  ActivityIndicator,
  LayoutAnimation,
} from 'react-native';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import ModalSheet from '../../../components/layouts/ModalSheet';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNotifications, OrderProductInfo } from '../../../context/NotificationContext';
import { logger } from '../../../utils/logger';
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

// The full set of fields that make up a single postal address. Both the
// shipping and billing portions of an address record share this shape.
interface AddressFields {
  fullName: string;
  phoneNumber: string;
  country: string;
  state: string;
  city: string;
  area: string;
  postalCode: string;
  streetAddress: string;
  houseApartmentNumber: string;
}

// A saved address record now stores BOTH the shipping and billing address in
// a single record. When `sameAsBilling` is true the billing fields mirror the
// shipping fields.
interface Address {
  id: string;
  shipping: AddressFields;
  billing: AddressFields;
  isDefault: boolean;
  sameAsBilling: boolean;
}

const EMPTY_FIELDS: AddressFields = {
  fullName: '',
  phoneNumber: '',
  country: '',
  state: '',
  city: '',
  area: '',
  postalCode: '',
  streetAddress: '',
  houseApartmentNumber: '',
};

// Normalises an arbitrary object into a well-formed AddressFields object.
const toFields = (obj: any): AddressFields => ({
  fullName: obj?.fullName ?? '',
  phoneNumber: obj?.phoneNumber ?? '',
  country: obj?.country ?? '',
  state: obj?.state ?? '',
  city: obj?.city ?? '',
  area: obj?.area ?? '',
  postalCode: obj?.postalCode ?? '',
  streetAddress: obj?.streetAddress ?? '',
  houseApartmentNumber: obj?.houseApartmentNumber ?? '',
});

const getCurrentUserId = async () => {
  const id = await AsyncStorage.getItem('@current_user_id');
  return id && id !== 'guest' ? id : 'guest';
};

const ShippingAddressScreen = ({ navigation }: Props) => {
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);

  
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  
  const [shipping, setShipping] = useState<AddressFields>({ ...EMPTY_FIELDS });
  const [billing, setBilling] = useState<AddressFields>({ ...EMPTY_FIELDS });
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addrSameAsBilling, setAddrSameAsBilling] = useState(true);
  const [shipErrors, setShipErrors] = useState<Record<string, string>>({});
  const [billErrors, setBillErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const updateShipping = (key: keyof AddressFields, value: string) =>
    setShipping(prev => ({ ...prev, [key]: value }));
  const updateBilling = (key: keyof AddressFields, value: string) =>
    setBilling(prev => ({ ...prev, [key]: value }));

  const { addNotification } = useNotifications();
  const notifyAccountChange = (title: string, message: string) =>
    addNotification({
      orderType: 'system',
      title,
      message,
      products: [] as OrderProductInfo[],
      totalQuantity: 0,
      totalBill: 0,
      date: '',
      time: '',
    });

  const getAddressKey = (userId: string) => `@addresses_${userId}`;

  const migrateAddresses = (list: any[]): Address[] => {
    if (!Array.isArray(list)) return [];
    return list.map((a, index) => {
      const sameAsBilling = a?.sameAsBilling !== false;

      // Already in the new nested shape.
      if (a?.shipping) {
        const shippingFields = toFields(a.shipping);
        return {
          id: a.id ?? `addr_${Date.now()}_${index}`,
          shipping: shippingFields,
          billing:
            sameAsBilling || !a.billing
              ? { ...shippingFields }
              : toFields(a.billing),
          isDefault: !!a.isDefault,
          sameAsBilling,
        };
      }

      // Legacy flat record -> promote fields into shipping, mirror for billing.
      const shippingFields = toFields(a);
      return {
        id: a?.id ?? `addr_${Date.now()}_${index}`,
        shipping: shippingFields,
        billing: { ...shippingFields },
        isDefault: !!a?.isDefault,
        sameAsBilling,
      };
    });
  };

  const loadAddresses = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();
      const json = await AsyncStorage.getItem(getAddressKey(userId));
      if (json) setAddresses(migrateAddresses(JSON.parse(json)));
      else setAddresses([]);
    } catch (e) {
      logger.log('Error loading addresses', e);
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
    const unsubscribe = navigation.addListener('focus', () => {
      loadAddresses();
    });
    return unsubscribe;
  }, [loadAddresses, navigation]);

  const { refreshing, onRefresh } = useRefresh(loadAddresses);

  const resetAddressForm = () => {
    setShipping({ ...EMPTY_FIELDS });
    setBilling({ ...EMPTY_FIELDS });
    setAddrIsDefault(false);
    setAddrSameAsBilling(true);
    setEditingAddress(null);
    setShipErrors({});
    setBillErrors({});
  };

  const populateAddressForm = (addr: Address) => {
    setShipping({ ...addr.shipping });
    setBilling({ ...addr.billing });
    setAddrIsDefault(addr.isDefault);
    setAddrSameAsBilling(addr.sameAsBilling);
    setShipErrors({});
    setBillErrors({});
  };

  const validateFields = (f: AddressFields): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!f.fullName.trim()) e.fullName = t('validation.fullNameRequired');
    if (!f.phoneNumber.trim()) e.phoneNumber = t('validation.phoneRequired');
    else if (!/^[0-9+()\- ]{7,15}$/.test(f.phoneNumber.trim()))
      e.phoneNumber = t('validation.phoneInvalid');
    if (!f.country.trim()) e.country = t('validation.countryRequired');
    if (!f.state.trim()) e.state = t('validation.stateRequired');
    if (!f.city.trim()) e.city = t('validation.cityRequired');
    if (!f.area.trim()) e.area = t('validation.areaRequired');
    if (!f.postalCode.trim()) e.postalCode = t('validation.postalRequired');
    else if (!/^[0-9A-Za-z\- ]{3,10}$/.test(f.postalCode.trim()))
      e.postalCode = t('validation.postalInvalid');
    if (!f.streetAddress.trim()) e.streetAddress = t('validation.streetRequired');
    if (!f.houseApartmentNumber.trim())
      e.houseApartmentNumber = t('validation.houseRequired');
    return e;
  };

  const handleToggleSameAsBilling = (value: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddrSameAsBilling(value);
    if (value) setBillErrors({});
  };

  const handleSaveAddress = async () => {
    if (saving) return;

    const sErr = validateFields(shipping);
    const bErr = addrSameAsBilling ? {} : validateFields(billing);
    setShipErrors(sErr);
    setBillErrors(bErr);

    if (Object.keys(sErr).length > 0 || Object.keys(bErr).length > 0) {
      showAlert({
        title: t('msg.error'),
        message: t('address.requiredFields'),
        variant: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      const userId = await getCurrentUserId();

      const shippingData: AddressFields = { ...shipping };
      const billingData: AddressFields = addrSameAsBilling
        ? { ...shipping }
        : { ...billing };

      const newAddress: Address = {
        id: editingAddress?.id || `addr_${Date.now()}`,
        shipping: shippingData,
        billing: billingData,
        isDefault: addrIsDefault,
        sameAsBilling: addrSameAsBilling,
      };

      let updated = [...addresses];
      if (addrIsDefault) {
        updated = updated.map(a => ({ ...a, isDefault: false }));
      }
      if (editingAddress) {
        const idx = updated.findIndex(a => a.id === editingAddress.id);
        if (idx >= 0) updated[idx] = newAddress;
      } else {
        updated.push(newAddress);
      }

      await AsyncStorage.setItem(
        getAddressKey(userId),
        JSON.stringify(updated),
      );
      setAddresses(updated);
      setShowAddressModal(false);
      resetAddressForm();

      const location = [shipping.area, shipping.city].filter(Boolean).join(', ');
      notifyAccountChange(
        t('address.updated'),
        t('address.updatedBody', {
          action: editingAddress ? 'updated' : 'added',
          location: location ? ` (${location})` : '',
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
    const userId = await getCurrentUserId();
    const updated = addresses.map(a => ({ ...a, isDefault: a.id === id }));
    await AsyncStorage.setItem(getAddressKey(userId), JSON.stringify(updated));
    setAddresses(updated);
    notifyAccountChange(
      t('address.defaultUpdated'),
      t('address.defaultUpdatedBody'),
    );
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
            const userId = await getCurrentUserId();
            const updated = addresses.filter(a => a.id !== id);
            await AsyncStorage.setItem(
              getAddressKey(userId),
              JSON.stringify(updated),
            );
            setAddresses(updated);
            if (editingAddress?.id === id) {
              setShowAddressModal(false);
              resetAddressForm();
            }
            notifyAccountChange(
              t('address.removed'),
              t('address.removedBody'),
            );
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

  // Renders the shared set of address fields for either the shipping or the
  // billing section, keeping both forms perfectly in sync.
  const renderAddressFields = (
    fields: AddressFields,
    update: (key: keyof AddressFields, value: string) => void,
    fieldErrors: Record<string, string>,
  ) => (
    <>
      <InputField
        label={t('address.fullName')}
        type="name"
        value={fields.fullName}
        onChangeText={v => update('fullName', v)}
        placeholder="e.g. John Doe"
        autoCapitalize="words"
        error={fieldErrors.fullName}
      />
      <InputField
        label={t('address.phoneNumber')}
        type="phone"
        value={fields.phoneNumber}
        onChangeText={v => update('phoneNumber', v)}
        placeholder="e.g. 0300 1234567"
        keyboardType="phone-pad"
        error={fieldErrors.phoneNumber}
      />
      <InputField
        label={t('address.country')}
        type="name"
        value={fields.country}
        onChangeText={v => update('country', v)}
        placeholder="e.g. Pakistan"
        autoCapitalize="words"
        error={fieldErrors.country}
      />
      <InputField
        label={t('address.state')}
        type="name"
        value={fields.state}
        onChangeText={v => update('state', v)}
        placeholder="e.g. Punjab"
        autoCapitalize="words"
        error={fieldErrors.state}
      />
      <InputField
        label={t('address.city')}
        type="name"
        value={fields.city}
        onChangeText={v => update('city', v)}
        placeholder="e.g. Lahore"
        autoCapitalize="words"
        error={fieldErrors.city}
      />
      <InputField
        label={t('address.area')}
        type="name"
        value={fields.area}
        onChangeText={v => update('area', v)}
        placeholder="e.g. DHA Phase 5"
        autoCapitalize="words"
        error={fieldErrors.area}
      />
      <InputField
        label={t('address.postalCode')}
        type="number"
        value={fields.postalCode}
        onChangeText={v => update('postalCode', v)}
        placeholder="e.g. 54000"
        keyboardType="number-pad"
        error={fieldErrors.postalCode}
      />
      <InputField
        label={t('address.street')}
        type="text"
        maxLength={100}
        value={fields.streetAddress}
        onChangeText={v => update('streetAddress', v)}
        placeholder="e.g. Main Boulevard"
        autoCapitalize="words"
        error={fieldErrors.streetAddress}
      />
      <InputField
        label={t('address.house')}
        type="text"
        maxLength={20}
        value={fields.houseApartmentNumber}
        onChangeText={v => update('houseApartmentNumber', v)}
        placeholder="e.g. 12-B"
        autoCapitalize="characters"
        error={fieldErrors.houseApartmentNumber}
      />
    </>
  );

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
            <Text style={[styles.cardName, { color: colors.text }]}>
              {item.shipping.fullName}
            </Text>
            {item.isDefault && (
              <View style={[styles.defaultBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.defaultBadgeText}>Default</Text>
              </View>
            )}
          </View>
          <Text style={[styles.cardLinePrimary, { color: colors.text }]}>
            {item.shipping.houseApartmentNumber} {item.shipping.streetAddress}
          </Text>
          <Text style={[styles.cardLine, { color: colors.textSecondary }]}>
            {item.shipping.area}, {item.shipping.city}, {item.shipping.state}{' '}
            {item.shipping.postalCode}
          </Text>
          <Text style={[styles.cardLine, { color: colors.textSecondary }]}>
            {item.shipping.country} · {item.shipping.phoneNumber}
          </Text>
          <Text
            style={[
              styles.cardNote,
              { color: item.sameAsBilling ? colors.textSecondary : colors.primary },
            ]}
          >
            {item.sameAsBilling
              ? t('address.sameBillingNote')
              : t('address.differentBilling')}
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
                backgroundColor: isDark
                  ? SEMANTIC.danger + '1A'
                  : SEMANTIC.dangerBg,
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
          <TouchableOpacity
            style={styles.setDefaultRow}
            onPress={() => handleSetDefault(item.id)}
          >
          <Ionicons name="star-outline" size={16} color={colors.primary} />
          <Text style={styles.setDefaultText}>
            {t('address.setDefault')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const summary = addresses.length > 0 ? (
    <View style={[styles.summary, { backgroundColor: colors.primary + '12' }]}>
      <Ionicons
        name="location"
        size={16}
        color={colors.primary}
        style={styles.summaryIcon}
      />
      <Text style={[styles.summaryTitle, { color: colors.primary }]}>
        {addresses.length}{' '}
        {addresses.length === 1 ? 'address' : 'addresses'} saved
      </Text>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('address.title')} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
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
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.primary + '14' }]}>
              <Ionicons name="location-outline" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.prefsLabel, { color: colors.textSecondary }]}>
              {t('address.shippingSection')}
            </Text>
          </View>

          {renderAddressFields(shipping, updateShipping, shipErrors)}

          <View style={[styles.prefsDivider, { backgroundColor: colors.border }]} />
          <Text style={[styles.prefsLabel, { color: colors.textSecondary }]}>
            {t('address.preferences')}
          </Text>

          <View style={styles.toggleRow}>
            <View style={styles.toggleTextWrap}>
              <Text style={[styles.toggleText, { color: colors.text }]}>
                {t('address.defaultLabel')}
              </Text>
              <Text
                style={[styles.toggleSub, { color: colors.textSecondary }]}
              >
                {t('address.defaultSub')}
              </Text>
            </View>
            <Switch
              value={addrIsDefault}
              onValueChange={setAddrIsDefault}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleTextWrap}>
              <Text style={[styles.toggleText, { color: colors.text }]}>
                {t('address.sameAsBillingLabel')}
              </Text>
              <Text
                style={[styles.toggleSub, { color: colors.textSecondary }]}
              >
                {t('address.sameAsBillingSub')}
              </Text>
            </View>
            <Switch
              value={addrSameAsBilling}
              onValueChange={handleToggleSameAsBilling}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          {!addrSameAsBilling && (
            <View style={styles.billingSection}>
              <View style={[styles.prefsDivider, { backgroundColor: colors.border }]} />
              <View style={styles.sectionHeaderRow}>
                <View style={[styles.sectionIcon, { backgroundColor: colors.primary + '14' }]}>
                  <Ionicons name="receipt-outline" size={16} color={colors.primary} />
                </View>
                <Text style={[styles.prefsLabel, { color: colors.textSecondary }]}>
                  {t('address.billingSection')}
                </Text>
              </View>
              <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                {t('address.billingSectionSub')}
              </Text>

              {renderAddressFields(billing, updateBilling, billErrors)}
            </View>
          )}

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
    cardNote: {
      fontSize: FONT_SIZE.xs,
      marginTop: SPACING.xs,
      fontWeight: FONT_WEIGHT.medium,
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
    prefsLabel: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      marginBottom: SPACING.sm,
      textTransform: 'uppercase',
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
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    sectionIcon: {
      width: 28,
      height: 28,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.sm,
    },
    sectionSub: {
      fontSize: FONT_SIZE.sm,
      marginBottom: SPACING.xs,
    },
    billingSection: {
      overflow: 'hidden',
    },
    saveButton: {
      marginTop: SPACING.xl,
    },
  });

export default ShippingAddressScreen;
