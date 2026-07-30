import React, { useState, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { DUMMY_CUSTOMERS, SellerCustomer } from '../../../utils/sellerData';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerCustomers'>;

const SellerCustomersScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return DUMMY_CUSTOMERS;
    const q = search.toLowerCase();
    return DUMMY_CUSTOMERS.filter(c => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }, [search]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Customers" />
      <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
          <TextInput style={[styles.searchText, { color: colors.text }]} placeholder="Search customers..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} />
          {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textSecondary} /></TouchableOpacity> : null}
        </View>

        <Text style={[styles.countText, { color: colors.textSecondary }]}>{filtered.length} customer{filtered.length !== 1 ? 's' : ''}</Text>

        {filtered.map((customer, idx) => (
          <View key={customer.id} style={[styles.customerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.avatar, { backgroundColor: colors.primary + '20' }]}>
              <Text style={[styles.avatarText, { color: colors.primary }]}>{customer.name.charAt(0)}</Text>
            </View>
            <View style={styles.customerInfo}>
              <Text style={[styles.customerName, { color: colors.text }]}>{customer.name}</Text>
              <Text style={[styles.customerEmail, { color: colors.textSecondary }]}>{customer.email}</Text>
              <Text style={[styles.customerPhone, { color: colors.textSecondary }]}>{customer.phone}</Text>
            </View>
            <View style={styles.customerStats}>
              <Text style={[styles.statValue, { color: colors.text }]}>{customer.totalOrders}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>orders</Text>
            </View>
            <View style={styles.customerStats}>
              <Text style={[styles.statValue, { color: colors.primary }]}>{formatPrice(customer.totalSpent)}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>spent</Text>
            </View>
          </View>
        ))}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    searchInput: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, gap: SPACING.sm, marginBottom: SPACING.md },
    searchText: { flex: 1, fontSize: FONT_SIZE.md },
    countText: { fontSize: FONT_SIZE.sm, marginBottom: SPACING.md },
    customerCard: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: SPACING.md },
    avatarText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    customerInfo: { flex: 1 },
    customerName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    customerEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    customerPhone: { fontSize: FONT_SIZE.sm },
    customerStats: { alignItems: 'flex-end', marginLeft: SPACING.md },
    statValue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    statLabel: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerCustomersScreen;