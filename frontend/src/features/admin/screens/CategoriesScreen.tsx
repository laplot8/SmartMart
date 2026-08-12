import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, Image, FlatList, TouchableOpacity, TextInput as RNTextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import Divider from '../../../components/common/Divider';
import EmptyState from '../../../components/common/EmptyState';
import { useRefresh } from '../../../hooks/useRefresh';
import Button from '../../../components/buttons/Button';
import { adminApi, AdminCategoryData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { pickAndCropImage, SelectedImage } from '../../../utils/imageCropPicker';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type PickedImage = SelectedImage;

// Category images render as a 60x60 square (see components/cards/CategoryCard.tsx)
const CATEGORY_IMAGE_SIZE = 800;

const pickImage = async (accentColor: string): Promise<PickedImage | null> =>
  pickAndCropImage({
    width: CATEGORY_IMAGE_SIZE,
    height: CATEGORY_IMAGE_SIZE,
    toolbarTitle: 'Adjust Category Image',
    accentColor,
  });

type Props = NativeStackScreenProps<AdminStackParamList, 'Categories'>;

const CategoriesScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [categories, setCategories] = useState<AdminCategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', slug: '', description: '' });
  const [editImage, setEditImage] = useState<PickedImage | null>(null);
  const [editExistingImage, setEditExistingImage] = useState<string | undefined>(undefined);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', slug: '', description: '' });
  const [addImage, setAddImage] = useState<PickedImage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const addSlugRef = useRef<RNTextInput>(null);
  const addDescriptionRef = useRef<RNTextInput>(null);
  const editSlugRef = useRef<RNTextInput>(null);
  const editDescriptionRef = useRef<RNTextInput>(null);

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

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchCategories();
    }, [fetchCategories]),
  );

  const handleAdd = async () => {
    if (!addForm.name.trim() || !addForm.slug.trim() || submitting) return;
    if (!addImage) {
      showToast.error('Please add a category photo');
      return;
    }
    setSubmitting(true);
    try {
      await adminApi.createCategory(
        { name: addForm.name, slug: addForm.slug, description: addForm.description },
        addImage,
      );
      showToast.success('Category added');
      setAddForm({ name: '', slug: '', description: '' });
      setAddImage(null);
      setShowAdd(false);
      fetchCategories();
    } catch (e: any) {
      logger.error('CategoriesScreen: createCategory error', e);
      const message = e?.response?.data?.error?.message || 'Failed to add category';
      showToast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editForm.name.trim() || !editForm.slug.trim() || !editingId || submitting) return;
    setSubmitting(true);
    try {
      await adminApi.updateCategory(editingId, editForm, editImage ?? undefined);
      showToast.success('Category updated');
      setEditingId(null);
      setEditImage(null);
      fetchCategories();
    } catch (e: any) {
      logger.error('CategoriesScreen: updateCategory error', e);
      const message = e?.response?.data?.error?.message || 'Failed to update category';
      showToast.error(message);
    } finally {
      setSubmitting(false);
    }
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
            <TouchableOpacity
              onPress={async () => {
                const img = await pickImage(colors.primary);
                if (img) setEditImage(img);
              }}
              activeOpacity={0.7}
            >
              {editImage ? (
                <Image source={{ uri: editImage.uri }} style={styles.imagePreview} />
              ) : editExistingImage ? (
                <Image source={{ uri: editExistingImage }} style={styles.imagePreview} />
              ) : (
                <View style={[styles.imagePlaceholder, { borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary }}>+ Add Photo</Text>
                </View>
              )}
              <Text style={[styles.changePhotoText, { color: colors.primary }]}>Change Photo</Text>
            </TouchableOpacity>
            <RNTextInput value={editForm.name} onChangeText={t => setEditForm(prev => ({ ...prev, name: t }))} placeholder="Category name" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => editSlugRef.current?.focus()} />
            <RNTextInput ref={editSlugRef} value={editForm.slug} onChangeText={t => setEditForm(prev => ({ ...prev, slug: t }))} placeholder="Slug" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => editDescriptionRef.current?.focus()} />
            <RNTextInput ref={editDescriptionRef} value={editForm.description} onChangeText={t => setEditForm(prev => ({ ...prev, description: t }))} placeholder="Description" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="done" onSubmitEditing={handleSaveEdit} />
            <View style={styles.editActions}>
              <View style={styles.flexBtn}>
                <Button title="Save" onPress={handleSaveEdit} variant="primary" loading={submitting} disabled={submitting} fullWidth={false} />
              </View>
              <View style={styles.flexBtn}>
                <Button title="Cancel" onPress={() => { setEditingId(null); setEditImage(null); }} variant="secondary" disabled={submitting} fullWidth={false} />
              </View>
            </View>
          </View>
        ) : (
          <View>
            <View style={styles.row}>
              {item.image ? (
                <Image source={{ uri: item.image }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder, { backgroundColor: colors.surface }]} />
              )}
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
              <TouchableOpacity onPress={() => { setEditingId(item._id); setEditForm({ name: item.name, slug: item.slug, description: item.description }); setEditExistingImage(item.image); setEditImage(null); }} activeOpacity={0.5}>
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
      <KeyboardScreen
        contentContainerStyle={styles.content}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={[styles.topBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput placeholder="Search categories..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          <Button title="+ Add" onPress={() => setShowAdd(!showAdd)} variant="primary" size="sm" fullWidth={false} />
        </View>

        {showAdd && (
          <View style={[styles.addForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TouchableOpacity
              onPress={async () => {
                const img = await pickImage(colors.primary);
                if (img) setAddImage(img);
              }}
              activeOpacity={0.7}
            >
              {addImage ? (
                <Image source={{ uri: addImage.uri }} style={styles.imagePreview} />
              ) : (
                <View style={[styles.imagePlaceholder, { borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary }}>+ Add Photo (required)</Text>
                </View>
              )}
            </TouchableOpacity>
            <RNTextInput value={addForm.name} onChangeText={t => setAddForm(prev => ({ ...prev, name: t }))} placeholder="Category name" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => addSlugRef.current?.focus()} />
            <RNTextInput ref={addSlugRef} value={addForm.slug} onChangeText={t => setAddForm(prev => ({ ...prev, slug: t }))} placeholder="Slug (e.g. electronics)" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => addDescriptionRef.current?.focus()} />
            <RNTextInput ref={addDescriptionRef} value={addForm.description} onChangeText={t => setAddForm(prev => ({ ...prev, description: t }))} placeholder="Description" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} returnKeyType="done" onSubmitEditing={handleAdd} />
            <View style={styles.addActions}>
              <View style={styles.flexBtn}>
                <Button title="Add Category" onPress={handleAdd} variant="primary" loading={submitting} disabled={submitting} fullWidth={false} />
              </View>
              <View style={styles.flexBtn}>
                <Button title="Cancel" onPress={() => { setShowAdd(false); setAddImage(null); }} variant="secondary" disabled={submitting} fullWidth={false} />
              </View>
            </View>
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="pricetags-outline" title="No categories found" />
        ) : (
          <FlatList data={filtered} keyExtractor={item => item._id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={Divider} />
        )}
      </KeyboardScreen>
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
    flexBtn: { flex: 1 },
    imagePreview: { width: '100%', height: 120, borderRadius: RADIUS.md, marginBottom: SPACING.sm },
    imagePlaceholder: {
      width: '100%',
      height: 120,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.sm,
    },
    changePhotoText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, textAlign: 'center', marginBottom: SPACING.sm },
    thumb: { width: 44, height: 44, borderRadius: RADIUS.sm, marginRight: SPACING.sm },
    thumbPlaceholder: {},
  });

export default CategoriesScreen;
