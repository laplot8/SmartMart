import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { showToast } from '../../../utils/toast';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'ShopProfile'>;

const ShopProfileScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [shopName, setShopName] = useState('SmartMart Store');
  const [description, setDescription] = useState('Your one-stop shop for electronics, clothing, accessories, and more. We offer quality products at competitive prices with fast shipping.');
  const [location, setLocation] = useState('New York, NY, USA');
  const [email, setEmail] = useState('shop@smartmart.com');
  const [phone, setPhone] = useState('+1 800-555-0199');
  const [website, setWebsite] = useState('www.smartmart.com');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      await AsyncStorage.setItem('@shop_profile', JSON.stringify({ shopName, description, location, email, phone, website }));
      showToast.success('Shop profile updated');
    } catch {
      showToast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Shop Profile" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.avatarContainer, { backgroundColor: colors.primary + '20' }]}>
          <Ionicons name="storefront" size={48} color={colors.primary} />
          <Text style={[styles.shopName, { color: colors.text }]}>{shopName}</Text>
        </View>

        <InputField label="Shop Name" value={shopName} onChangeText={setShopName} error={!shopName.trim() ? 'Shop name is required' : undefined} type="text" />

            <InputField label="Description" value={description} onChangeText={setDescription} type="text" />

        <InputField label="Location" value={location} onChangeText={setLocation} type="text" />

        <InputField label="Email" value={email} onChangeText={setEmail} type="email" />

        <InputField label="Phone" value={phone} onChangeText={setPhone} type="phone" />

        <InputField label="Website" value={website} onChangeText={setWebsite} type="text" />

        <Button title="Save Profile" onPress={handleSave} loading={loading} disabled={loading} style={{ marginTop: SPACING.lg }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    scroll: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xl },
    avatarContainer: { alignItems: 'center', paddingVertical: SPACING.xxl, borderRadius: RADIUS.lg, marginBottom: SPACING.lg },
    shopName: { fontSize: FONT_SIZE['3xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.md },
  });

export default ShopProfileScreen;