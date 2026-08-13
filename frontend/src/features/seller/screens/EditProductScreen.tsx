import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Image, TextInput, ActivityIndicator } from 'react-native';
import { pickAndCropImages } from '../../../utils/imageCropPicker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import FormSectionCard from '../components/FormSectionCard';
import { showToast } from '../../../utils/toast';
import { formatPrice } from '../../../utils/format';
import { sellerApi, SellerProductData } from '../../../features/seller/api/sellerApi';
import { categoryApi } from '../../../features/categories/api/categoryApi';
import { logger } from '../../../utils/logger';
import { UNIT_OPTIONS, productFormSchema, computeFinalPrice } from '../constants/productForm';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'EditProduct'>;

interface SelectedImage {
  uri: string;
  name: string;
  type: string;
}

const EditProductScreen = ({ navigation }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);
  const route = useRoute<RouteProp<{ params: { productId: string } }, 'params'>>();
  const { productId } = route.params;
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [removingImage, setRemovingImage] = useState<string | null>(null);
  const [newImages, setNewImages] = useState<SelectedImage[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [refundPeriodDays, setRefundPeriodDays] = useState('7');
  const [hasVariantPricing, setHasVariantPricing] = useState(false);
  const [variantColors, setVariantColors] = useState<
    Array<{ color: string; price: string; imageCount: number }>
  >([]);
  const [newColor, setNewColor] = useState('');
  const [uploadingColorImages, setUploadingColorImages] = useState<string | null>(null);
  const brandRef = useRef<TextInput>(null);
  const costPriceRef = useRef<TextInput>(null);
  const retailPriceRef = useRef<TextInput>(null);
  const discountRef = useRef<TextInput>(null);
  const stockRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);

  const finalPrice = useMemo(
    () => computeFinalPrice(retailPrice, discountPercent),
    [retailPrice, discountPercent],
  );
  const hasDiscount = finalPrice !== null && parseFloat(discountPercent) > 0;

  useEffect(() => {
    categoryApi
      .list()
      .then(res => setCategoryOptions(res.data.categories.map(c => c.name)))
      .catch(e => logger.error('EditProductScreen: fetch categories error', e));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await sellerApi.getMyProducts({ limit: 100 });
        const product = res.data.products.find((p: SellerProductData) => p._id === productId);
        if (product) {
          setName(product.name);
          setBrand(product.brand || '');
          setCostPrice(product.costPrice !== undefined ? String(product.costPrice) : '');
          setRetailPrice(product.retailPrice !== undefined ? String(product.retailPrice) : '');
          setDiscountPercent(product.discountPercent ? String(product.discountPercent) : '');
          setUnit(product.unit || 'pcs');
          setStock(product.stock !== undefined ? String(product.stock) : '');
          setCategory(product.category);
          setDescription(product.description || '');
          setExistingImages((product.images || []).map((img) => img.url));
          setRefundPeriodDays(product.refundPeriodDays ? String(product.refundPeriodDays) : '7');
          setHasVariantPricing(!!product.hasVariantPricing);
          setVariantColors(
            (product.variants || []).map((v) => ({
              color: v.color,
              price: v.priceOverride != null ? String(v.priceOverride) : '',
              imageCount: v.images?.length ?? 0,
            })),
          );
        }
      } catch {
        showToast.error('Failed to load product');
      } finally {
        setLoading(false);
      }
    })();
  }, [productId]);

  const handleSubmit = async () => {
    try {
      await productFormSchema.validate(
        { name, brand, costPrice, retailPrice, discountPercent, unit, stock, category, description },
        { abortEarly: false },
      );
      setErrors({});
    } catch (error: any) {
      const fieldErrors: Record<string, string> = {};
      if (error?.inner) {
        error.inner.forEach((e: any) => {
          if (e.path && !fieldErrors[e.path]) {
            fieldErrors[e.path] = e.message;
          }
        });
      }
      if (existingImages.length === 0 && newImages.length === 0) {
        fieldErrors.images = 'At least one product photo is required';
      }
      setErrors(fieldErrors);
      return;
    }

    if (existingImages.length === 0 && newImages.length === 0) {
      setErrors(e => ({ ...e, images: 'At least one product photo is required' }));
      return;
    }

    setSubmitting(true);
    try {
      await sellerApi.updateProduct(productId, {
        name,
        brand,
        costPrice: parseFloat(costPrice),
        retailPrice: parseFloat(retailPrice),
        discountPercent: discountPercent ? parseFloat(discountPercent) : 0,
        unit,
        stock: parseInt(stock, 10),
        category,
        description,
        refundPeriodDays: refundPeriodDays ? parseInt(refundPeriodDays, 10) : 7,
        hasVariantPricing,
        variants: variantColors.map((c) => ({
          color: c.color,
          ...(hasVariantPricing && c.price ? { priceOverride: Number(c.price) } : {}),
        })),
      });

      if (newImages.length > 0) {
        const formData = new FormData();
        newImages.forEach((img) => {
          formData.append('images', {
            uri: img.uri,
            type: img.type,
            name: img.name,
          } as any);
        });
        await sellerApi.uploadProductImages(productId, formData);
      }

      showToast.success('Product updated successfully');
      navigation.goBack();
    } catch (e) {
      showToast.error('Failed to update product');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Product', 'Are you sure you want to delete this product?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await sellerApi.deleteProduct(productId);
            showToast.success('Product deleted');
            navigation.goBack();
          } catch {
            showToast.error('Failed to delete product');
          }
        },
      },
    ]);
  };

  const pickImages = async () => {
    const remaining = 5 - (existingImages.length + newImages.length);
    if (remaining <= 0) return;
    const picked = await pickAndCropImages({
      width: 1080,
      height: 1080,
      maxImages: remaining,
      toolbarTitle: 'Adjust Product Photo',
      accentColor: colors.primary,
    });
    if (picked.length > 0) {
      setNewImages((prev) => [...prev, ...picked].slice(0, 5));
      setErrors(e => ({ ...e, images: '' }));
    }
  };

  const removeNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (imageUrl: string) => {
    Alert.alert('Remove Photo', 'Remove this photo from the product?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setRemovingImage(imageUrl);
          try {
            await sellerApi.removeProductImage(productId, imageUrl);
            setExistingImages((prev) => prev.filter((img) => img !== imageUrl));
          } catch {
            showToast.error('Failed to remove photo');
          } finally {
            setRemovingImage(null);
          }
        },
      },
    ]);
  };

  const addColor = () => {
    const trimmed = newColor.trim();
    if (!trimmed) return;
    if (variantColors.some((c) => c.color.toLowerCase() === trimmed.toLowerCase())) {
      showToast.error('That color is already added');
      return;
    }
    setVariantColors((prev) => [...prev, { color: trimmed, price: '', imageCount: 0 }]);
    setNewColor('');
  };

  const removeColor = (color: string) => {
    setVariantColors((prev) => prev.filter((c) => c.color !== color));
  };

  const updateColorPrice = (color: string, price: string) => {
    setVariantColors((prev) => prev.map((c) => (c.color === color ? { ...c, price } : c)));
  };

  // Uploaded immediately (not on Save) since it's its own sub-resource —
  // matches how the main gallery's existing photos are removed immediately
  // rather than staged until Save. Only works for a color already saved to
  // the product (a brand-new, unsaved color has no variant to attach to
  // yet — Save the color first, then add its photos).
  const addColorImages = async (color: string) => {
    const picked = await pickAndCropImages({
      width: 1080,
      height: 1080,
      maxImages: 5,
      toolbarTitle: `Adjust ${color} Photo`,
      accentColor: colors.primary,
    });
    if (picked.length === 0) return;

    setUploadingColorImages(color);
    try {
      const formData = new FormData();
      picked.forEach((image) => {
        formData.append('images', {
          uri: image.uri,
          type: image.type,
          name: image.name,
        } as any);
      });
      const res = await sellerApi.addVariantImages(productId, color, formData);
      const updatedVariant = res.data.product.variants?.find((v) => v.color === color);
      setVariantColors((prev) =>
        prev.map((c) => (c.color === color ? { ...c, imageCount: updatedVariant?.images.length ?? c.imageCount } : c)),
      );
      showToast.success(`Photos added to ${color}`);
    } catch {
      showToast.error('Failed to upload photos');
    } finally {
      setUploadingColorImages(null);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Edit Product" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading product...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Edit Product" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <FormSectionCard icon="information-circle-outline" title="Basic Information">
          <InputField
            label="Product Name"
            placeholder="Enter product name"
            value={name}
            onChangeText={text => {
              setName(text);
              if (errors.name) setErrors(e => ({ ...e, name: '' }));
            }}
            error={errors.name}
            type="text"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => brandRef.current?.focus()}
            compact
            required
          />

          <InputField
            ref={brandRef}
            label="Brand / Company Name"
            placeholder="e.g. Apple, H&M, Tech-Bites"
            value={brand}
            onChangeText={text => {
              setBrand(text);
              if (errors.brand) setErrors(e => ({ ...e, brand: '' }));
            }}
            error={errors.brand}
            type="text"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => costPriceRef.current?.focus()}
            compact
            required
          />

          <Dropdown
            label="Category"
            value={category}
            options={categoryOptions.map(cat => ({ label: cat, value: cat }))}
            onChange={value => {
              setCategory(value);
              if (errors.category) setErrors(e => ({ ...e, category: '' }));
            }}
            placeholder="Select a category"
            error={errors.category}
            searchable
            compact
            required
          />

          <InputField
            ref={descriptionRef}
            label="Description"
            placeholder="Describe the product..."
            value={description}
            onChangeText={text => {
              setDescription(text);
              if (errors.description) setErrors(e => ({ ...e, description: '' }));
            }}
            error={errors.description}
            type="text"
            multiline
            numberOfLines={3}
            returnKeyType="default"
            compact
            required
          />
        </FormSectionCard>

        <FormSectionCard icon="pricetags-outline" title="Pricing">
          <View style={styles.row}>
            <View style={styles.halfField}>
              <InputField
                ref={costPriceRef}
                label="Cost Price ($)"
                placeholder="0.00"
                value={costPrice}
                onChangeText={text => {
                  setCostPrice(text);
                  if (errors.costPrice) setErrors(e => ({ ...e, costPrice: '' }));
                }}
                error={errors.costPrice}
                type="decimal"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => retailPriceRef.current?.focus()}
                compact
                required
              />
            </View>
            <View style={styles.halfField}>
              <InputField
                ref={retailPriceRef}
                label="Retail Price ($)"
                placeholder="0.00"
                value={retailPrice}
                onChangeText={text => {
                  setRetailPrice(text);
                  if (errors.retailPrice) setErrors(e => ({ ...e, retailPrice: '' }));
                }}
                error={errors.retailPrice}
                type="decimal"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => discountRef.current?.focus()}
                compact
                required
              />
            </View>
          </View>

          <InputField
            ref={discountRef}
            label="Discount (%)"
            placeholder="0 (optional)"
            value={discountPercent}
            onChangeText={text => {
              setDiscountPercent(text);
              if (errors.discountPercent) setErrors(e => ({ ...e, discountPercent: '' }));
            }}
            error={errors.discountPercent}
            type="decimal"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => stockRef.current?.focus()}
            compact
          />

          <View
            style={[
              styles.finalPriceRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View>
              <Text style={[styles.finalPriceLabel, { color: colors.textSecondary }]}>
                Customers Pay
              </Text>
              <Text style={[styles.finalPriceValue, { color: colors.primary }]}>
                {finalPrice !== null ? formatPrice(finalPrice) : '—'}
              </Text>
            </View>
            {hasDiscount && (
              <View
                style={[
                  styles.savingsBadge,
                  { backgroundColor: isDark ? SEMANTIC.success + '1A' : SEMANTIC.successBg },
                ]}
              >
                <Text
                  style={[
                    styles.savingsText,
                    { color: isDark ? SEMANTIC.success : SEMANTIC.successText },
                  ]}
                >
                  {discountPercent}% OFF
                </Text>
              </View>
            )}
          </View>
        </FormSectionCard>

        <FormSectionCard icon="cube-outline" title="Inventory">
          <View style={styles.row}>
            <View style={styles.halfField}>
              <InputField
                ref={stockRef}
                label="Stock"
                placeholder="0"
                value={stock}
                onChangeText={text => {
                  setStock(text);
                  if (errors.stock) setErrors(e => ({ ...e, stock: '' }));
                }}
                error={errors.stock}
                type="number"
                returnKeyType="done"
                compact
                required
              />
            </View>
            <View style={styles.halfField}>
              <Dropdown
                label="Unit (UOM)"
                value={unit}
                options={UNIT_OPTIONS}
                onChange={setUnit}
                placeholder="Select unit"
                compact
                required
              />
            </View>
          </View>

          <InputField
            label="Refund Window (days)"
            placeholder="7"
            value={refundPeriodDays}
            onChangeText={setRefundPeriodDays}
            type="number"
            returnKeyType="done"
            compact
          />
        </FormSectionCard>

        <FormSectionCard
          icon="images-outline"
          title="Product Photos"
          subtitle="At least one photo is required"
        >
          {(existingImages.length > 0 || newImages.length > 0) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScroll}>
              {existingImages.map((uri) => (
                <View key={uri} style={styles.imagePreviewContainer}>
                  <Image source={{ uri }} style={styles.imagePreview} />
                  <TouchableOpacity
                    style={styles.imageRemoveBtn}
                    onPress={() => removeExistingImage(uri)}
                    disabled={removingImage === uri}
                  >
                    {removingImage === uri ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="close" size={13} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
              ))}
              {newImages.map((img, index) => (
                <View key={`new-${index}`} style={styles.imagePreviewContainer}>
                  <Image source={{ uri: img.uri }} style={styles.imagePreview} />
                  <TouchableOpacity style={styles.imageRemoveBtn} onPress={() => removeNewImage(index)}>
                    <Ionicons name="close" size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                  <View style={[styles.newBadge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.newBadgeText, { color: colors.primaryText }]}>NEW</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
          <TouchableOpacity
            style={[
              styles.addImageBtn,
              { borderColor: errors.images ? SEMANTIC.danger : colors.primary },
            ]}
            onPress={pickImages}
            activeOpacity={0.7}
          >
            <Ionicons name="camera-outline" size={18} color={colors.primary} />
            <Text style={[styles.addImageBtnText, { color: colors.primary }]}>
              {existingImages.length === 0 && newImages.length === 0 ? 'Add Photos' : 'Add More'}
            </Text>
          </TouchableOpacity>
          {errors.images ? (
            <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.images}</Text>
          ) : null}
        </FormSectionCard>

        <FormSectionCard
          icon="color-palette-outline"
          title="Colors (Optional)"
          subtitle="Save the color first, then tap it to add photos"
        >
          <View style={styles.row}>
            <View style={styles.flexOne}>
              <InputField
                label="Color name"
                placeholder="e.g. Blue"
                value={newColor}
                onChangeText={setNewColor}
                type="text"
                returnKeyType="done"
                onSubmitEditing={addColor}
                compact
              />
            </View>
            <TouchableOpacity style={[styles.addColorBtn, { borderColor: colors.primary }]} onPress={addColor} activeOpacity={0.7}>
              <Ionicons name="add" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {variantColors.length > 0 && (
            <>
              <TouchableOpacity
                style={styles.variantPricingRow}
                onPress={() => setHasVariantPricing((v) => !v)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={hasVariantPricing ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={hasVariantPricing ? colors.primary : colors.textSecondary}
                />
                <Text style={[styles.variantPricingText, { color: colors.text }]}>
                  Different prices for different colors
                </Text>
              </TouchableOpacity>

              {variantColors.map((c) => (
                <View key={c.color} style={[styles.colorRow, { borderColor: colors.border }]}>
                  <View style={styles.flexOne}>
                    <Text style={[styles.colorName, { color: colors.text }]}>{c.color}</Text>
                    <Text style={[styles.colorImageCount, { color: colors.textSecondary }]}>
                      {c.imageCount} photo{c.imageCount === 1 ? '' : 's'}
                    </Text>
                  </View>
                  {hasVariantPricing && (
                    <TextInput
                      style={[styles.colorPriceInput, { color: colors.text, borderColor: colors.border }]}
                      placeholder={retailPrice || '0.00'}
                      placeholderTextColor={colors.textSecondary}
                      value={c.price}
                      onChangeText={(text) => updateColorPrice(c.color, text)}
                      keyboardType="decimal-pad"
                    />
                  )}
                  <TouchableOpacity
                    onPress={() => addColorImages(c.color)}
                    disabled={uploadingColorImages === c.color}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {uploadingColorImages === c.color ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons name="camera-outline" size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removeColor(c.color)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle" size={20} color={SEMANTIC.danger} />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}
        </FormSectionCard>

        <Button title="Save Changes" onPress={handleSubmit} loading={submitting} disabled={submitting} />

        <Button
          title="Delete Product"
          variant="danger-outline"
          onPress={handleDelete}
          leftIcon={<Ionicons name="trash-outline" size={18} color={SEMANTIC.danger} />}
          style={styles.deleteBtn}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.lg },
    row: { flexDirection: 'row', gap: SPACING.sm },
    flexOne: { flex: 1 },
    halfField: { flex: 1 },
    finalPriceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      marginTop: SPACING.xxs,
    },
    finalPriceLabel: { fontSize: FONT_SIZE.sm, marginBottom: SPACING.xxs },
    finalPriceValue: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    savingsBadge: {
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.pill,
    },
    savingsText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
    },
    imageScroll: { flexDirection: 'row', marginBottom: SPACING.xs },
    imagePreviewContainer: { position: 'relative', marginRight: SPACING.sm },
    imagePreview: { width: 64, height: 64, borderRadius: RADIUS.md },
    imageRemoveBtn: {
      position: 'absolute',
      top: -6,
      right: -6,
      backgroundColor: SEMANTIC.danger,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    newBadge: {
      position: 'absolute',
      bottom: 4,
      left: 4,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: RADIUS.xs,
    },
    newBadgeText: { fontSize: 9, fontWeight: FONT_WEIGHT.bold },
    addImageBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.xs,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderStyle: 'dashed',
    },
    addImageBtnText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    errorText: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xs },
    deleteBtn: { marginTop: SPACING.md },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
    loadingText: { fontSize: FONT_SIZE.md },
    addColorBtn: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-end',
      marginBottom: SPACING.xs,
    },
    variantPricingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      marginTop: SPACING.sm,
      marginBottom: SPACING.xs,
    },
    variantPricingText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
    colorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
    },
    colorName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colorImageCount: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    colorPriceInput: {
      width: 80,
      borderWidth: 1,
      borderRadius: RADIUS.sm,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
      fontSize: FONT_SIZE.sm,
    },
  });

export default EditProductScreen;
