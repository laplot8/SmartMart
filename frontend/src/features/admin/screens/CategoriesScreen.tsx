import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, TextInput as RNTextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import Button from '../../../components/buttons/Button';
import { adminApi, AdminCategoryData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'Categories'>;

const ItemSpacer = () => <View style={itemSpacerStyles.spacer} />;

const itemSpacerStyles = StyleSheet.create({
  spacer: { height: SPACING.sm },
});

const CategoriesScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [categories, setCategories] = useState<AdminCategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', slug: '', description: '' });
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', slug: '', description: '' });

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getCategories({ search: search || undefined });
      setCategories(res.data.categories);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleAdd = async () => {
    if (!addForm.name.trim() || !addForm.slug.trim()) return;
    try {
      await adminApi.createCategory({ name: addForm.name, slug: addForm.slug, description: addForm.description });
      showToast.success('Category added');
      setAddForm({ name: '', slug: '', description: '' });
      setShowAdd(false);
      fetchCategories();
    } catch { showToast.error('Failed to add category'); }
  };

  const handleSaveEdit = async () => {
    if (!editForm.name.trim() || !editForm.slug.trim() || !editingId) return;
    try {
      await adminApi.updateCategory(editingId, editForm);
      showToast.success('Category updated');
      setEditingId(null);
      fetchCategories();
    } catch { showToast.error('Failed to update category'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deleteCategory(id);
      showToast.success('Category deleted');
      fetchCategories();
    } catch { showToast.error('Failed to delete category'); }
  };

  const filtered = categories.filter(
    c => c.name.toLowerCase().includes(search.toLowerCase()) || c.slug.toLowerCase().includes(search.toLowerCase()),
  );

  const renderItem = ({ item }: { item: AdminCategoryData }) => {
    const isEditing = editingId === item._id;
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {isEditing ? (
          <View>
            <RNTextInput value={editForm.name} onChangeText={t => setEditForm(prev => ({ ...prev, name: t }))} placeholder="Category name" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <RNTextInput value={editForm.slug} onChangeText={t => setEditForm(prev => ({ ...prev, slug: t }))} placeholder="Slug" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <RNTextInput value={editForm.description} onChangeText={t => setEditForm(prev => ({ ...prev, description: t }))} placeholder="Description" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <View style={styles.editActions}>
              <Button title="Save" onPress={handleSaveEdit} variant="primary" />
              <Button title="Cancel" onPress={() => setEditingId(null)} variant="secondary" />
            </View>
          </View>
        ) : (
          <View>
            <View style={styles.row}>
              <View style={styles.rowFlex}>
                <Text style={[styles.catName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.catSlug, { color: colors.textSecondary }]}>{item.slug}</Text>
              </View>
              <View style={styles.rowActions}>
                <Text style={styles.catProducts}>{item.productCount || 0}</Text>
                <View style={item.isActive ? styles.activeDot : styles.inactiveDot} />
              </View>
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity onPress={() => { setEditingId(item._id); setEditForm({ name: item.name, slug: item.slug, description: item.description }); }} activeOpacity={0.5}>
                <Text style={[styles.actionBtn, { color: colors.primary }]}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item._id)} activeOpacity={0.5}>
                <Text style={[styles.actionBtn, { color: SEMANTIC.danger }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Categories" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={[styles.topBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput placeholder="Search categories..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          <Button title="+ Add" onPress={() => setShowAdd(!showAdd)} variant="primary" />
        </View>

        {showAdd && (
          <View style={[styles.addForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <RNTextInput value={addForm.name} onChangeText={t => setAddForm(prev => ({ ...prev, name: t }))} placeholder="Category name" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <RNTextInput value={addForm.slug} onChangeText={t => setAddForm(prev => ({ ...prev, slug: t }))} placeholder="Slug (e.g. electronics)" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <RNTextInput value={addForm.description} onChangeText={t => setAddForm(prev => ({ ...prev, description: t }))} placeholder="Description" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <View style={styles.addActions}>
              <Button title="Add Category" onPress={handleAdd} variant="primary" />
              <Button title="Cancel" onPress={() => setShowAdd(false)} variant="secondary" />
            </View>
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={filtered} keyExtractor={item => item._id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={ItemSpacer} />
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    topBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.sm, ...shadow(1) },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
    rowFlex: { flex: 1 },
    catName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    catSlug: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    rowActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    catProducts: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, marginRight: SPACING.sm },
    activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: SEMANTIC.success },
    inactiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: SEMANTIC.muted },
    cardActions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.xs },
    actionBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    input: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.sm, fontSize: FONT_SIZE.md },
    addForm: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    addActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
    editActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  });

export default CategoriesScreen;
