import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import StatusBadge from '../../../components/common/StatusBadge';
import { adminApi, AdminUserData } from '../../../features/admin/api/adminApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'Users'>;

const roleColors: Record<string, { bg: string; text: string }> = {
  admin: { bg: '#EDE9FE', text: '#7C3AED' },
  seller: { bg: '#E3F2FD', text: '#1E88E5' },
  customer: { bg: '#E8F5E9', text: '#43A047' },
};

const STATUS_MAP: Record<string, string> = {
  active: 'Delivered',
  inactive: 'Paused',
  suspended: 'Cancelled',
};

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const UsersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getUsers({ search: search || undefined });
      setUsers(res.data.users);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const renderRow = ({ item }: { item: AdminUserData }) => (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.colFlex}>
        <Text style={[styles.colName, { color: colors.text }]}>{item.name}</Text>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]}>{item.email}</Text>
      </View>
      <View style={[styles.roleBadge, { backgroundColor: (roleColors[item.role] ?? roleColors.customer).bg }]}>
        <Text style={[styles.roleText, { color: (roleColors[item.role] ?? roleColors.customer).text }]}>{item.role}</Text>
      </View>
      <StatusBadge status={STATUS_MAP[item.status] ?? item.status} />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Users" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput placeholder="Search users..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
        </View>

        <View style={styles.tableHeader}>
          <View style={styles.colFlex}><Text style={[styles.headerText, { color: colors.textSecondary }]}>User</Text></View>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Role</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Status</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={users} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={RowSeparator} scrollEnabled={false} />
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    colFlex: { flex: 2 },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    roleBadge: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xxs, borderRadius: RADIUS.pill, alignSelf: 'flex-start' },
    roleText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
  });

export default UsersScreen;
