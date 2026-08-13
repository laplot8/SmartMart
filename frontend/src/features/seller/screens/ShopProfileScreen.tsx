import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TextInput } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { showToast } from '../../../utils/toast';
import { sellerApi } from '../../../features/seller/api/sellerApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'ShopProfile'>;

const ShopProfileScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [shopName, setShopName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const descriptionRef = useRef<TextInput>(null);
  const locationRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const websiteRef = useRef<TextInput>(null);

  const loadProfile = useCallback(async () => {
    try {
      const res = await sellerApi.getShopProfile();
      const p = res.data.shopProfile;
      setShopName(p.name || '');
      setDescription(p.description || '');
      setLocation(p.location || '');
      setEmail(p.email || '');
      setPhone(p.phone || '');
      setWebsite(p.website || '');
    } catch (e) {
      logger.error('ShopProfileScreen: loadProfile error', e);
    } finally {
      setFetching(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleSave = async () => {
    if (!shopName.trim()) {
      showToast.error('Shop name is required');
      return;
    }
    setLoading(true);
    try {
      await sellerApi.updateShopProfile({
        name: shopName,
        description,
        location,
        email,
        phone,
        website,
      });
      showToast.success('Shop profile updated');
    } catch (e) {
      logger.error('ShopProfileScreen: save error', e);
      showToast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Shop Profile" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Shop Profile" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <View style={[styles.avatarContainer, { backgroundColor: colors.primary + '20' }]}>
          <Ionicons name="storefront" size={32} color={colors.primary} />
          <Text style={[styles.shopName, { color: colors.text }]}>{shopName}</Text>
        </View>

        <InputField
          label="Shop Name"
          value={shopName}
          onChangeText={setShopName}
          error={!shopName.trim() ? 'Shop name is required' : undefined}
          type="text"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => descriptionRef.current?.focus()}
          required
          compact
        />

        <InputField
          ref={descriptionRef}
          label="Description"
          value={description}
          onChangeText={setDescription}
          type="text"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => locationRef.current?.focus()}
          compact
        />

        <InputField
          ref={locationRef}
          label="Location"
          value={location}
          onChangeText={setLocation}
          type="text"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => emailRef.current?.focus()}
          compact
        />

        <InputField
          ref={emailRef}
          label="Email"
          value={email}
          onChangeText={setEmail}
          type="email"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => phoneRef.current?.focus()}
          compact
        />

        <InputField
          ref={phoneRef}
          label="Phone"
          value={phone}
          onChangeText={setPhone}
          type="phone"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => websiteRef.current?.focus()}
          compact
        />

        <InputField
          ref={websiteRef}
          label="Website"
          value={website}
          onChangeText={setWebsite}
          type="text"
          returnKeyType="done"
          onSubmitEditing={handleSave}
          compact
        />

        <Button title="Save Profile" onPress={handleSave} loading={loading} disabled={loading} style={{ marginTop: SPACING.sm }} />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingTop: SPACING.sm, paddingBottom: SPACING.lg },
    avatarContainer: { alignItems: 'center', paddingVertical: SPACING.md, borderRadius: RADIUS.lg, marginBottom: SPACING.sm },
    shopName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xs },
  });

export default ShopProfileScreen;
