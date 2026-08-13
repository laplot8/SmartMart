import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
} from 'react-native';
import { pickAndCropImages } from '../../../utils/imageCropPicker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import Checkbox from '../../../components/forms/Checkbox';
import FormSectionCard from '../components/FormSectionCard';
import { showToast } from '../../../utils/toast';
import { formatPrice } from '../../../utils/format';
import { sellerApi } from '../../../features/seller/api/sellerApi';
import { categoryApi } from '../../../features/categories/api/categoryApi';
import { logger } from '../../../utils/logger';
import { UNIT_OPTIONS, productFormSchema, computeFinalPrice } from '../constants/productForm';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'AddProduct'>;

interface SelectedImage {
  uri: string;
  name: string;
  type: string;
}

const AddProductScreen = ({ navigation }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [refundPeriodDays, setRefundPeriodDays] = useState('7');
  const [hasVariantPricing, setHasVariantPricing] = useState(false);
  const [variantColors, setVariantColors] = useState<Array<{ color: string; price: string }>>([]);
  const [newColor, setNewColor] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [_uploadingImages, setUploadingImages] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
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
      .catch(e => logger.error('AddProductScreen: fetch categories error', e));
  }, []);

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
      if (selectedImages.length === 0) {
        fieldErrors.images = 'At least one product photo is required';
      }
      setErrors(fieldErrors);
      return;
    }

    if (selectedImages.length === 0) {
      setErrors(e => ({ ...e, images: 'At least one product photo is required' }));
      return;
    }

    setSubmitting(true);
    setUploadingImages(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('brand', brand);
      formData.append('costPrice', costPrice);
      formData.append('retailPrice', retailPrice);
      formData.append('discountPercent', discountPercent || '0');
      formData.append('unit', unit);
      formData.append('stock', stock);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('refundPeriodDays', refundPeriodDays || '7');
      if (variantColors.length > 0) {
        formData.append('hasVariantPricing', String(hasVariantPricing));
        formData.append(
          'variants',
          JSON.stringify(
            variantColors.map((c) => ({
              color: c.color,
              ...(hasVariantPricing && c.price ? { priceOverride: Number(c.price) } : {}),
            })),
          ),
        );
      }
      selectedImages.forEach((img) => {
        formData.append('images', {
          uri: img.uri,
          type: img.type,
          name: img.name,
        } as any);
      });

      // One request for both the product data and its photos — the backend
      // uploads images before creating anything, so a failure here (bad
      // network, image host down, etc.) never leaves behind a product with
      // no photos; either the whole thing succeeds or nothing is created.
      await sellerApi.createProduct(formData, (progress) => {
        showToast.info(`Uploading ${progress}%`);
      });

      showToast.success('Product added successfully');
      navigation.goBack();
    } catch (e) {
      showToast.error('Failed to add product');
    } finally {
      setSubmitting(false);
      setUploadingImages(false);
    }
  };

  const pickImages = async () => {
    const remaining = 5 - selectedImages.length;
    if (remaining <= 0) return;
    // Product card image area (see components/cards/ProductCard.tsx) is
    // effectively square across both grid layouts, so cropping to 1:1 here
    // means what the seller frames in the cropper is what shows on the card.
    const newImages = await pickAndCropImages({
      width: 1080,
      height: 1080,
      maxImages: remaining,
      toolbarTitle: 'Adjust Product Photo',
      accentColor: colors.primary,
    });
    if (newImages.length > 0) {
      setSelectedImages((prev) => [...prev, ...newImages].slice(0, 5));
      setErrors(e => ({ ...e, images: '' }));
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addColor = () => {
    const trimmed = newColor.trim();
    if (!trimmed) return;
    if (variantColors.some((c) => c.color.toLowerCase() === trimmed.toLowerCase())) {
      showToast.error('That color is already added');
      return;
    }
    setVariantColors((prev) => [...prev, { color: trimmed, price: '' }]);
    setNewColor('');
  };

  const removeColor = (color: string) => {
    setVariantColors((prev) => prev.filter((c) => c.color !== color));
  };

  const updateColorPrice = (color: string, price: string) => {
    setVariantColors((prev) => prev.map((c) => (c.color === color ? { ...c, price } : c)));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Add Product" />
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
          {selectedImages.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.imageScroll}
            >
              {selectedImages.map((img, index) => (
                <View key={index} style={styles.imagePreviewContainer}>
                  <Image source={{ uri: img.uri }} style={styles.imagePreview} />
                  <TouchableOpacity
                    style={styles.imageRemoveBtn}
                    onPress={() => removeImage(index)}
                  >
                    <Ionicons name="close" size={13} color="#FFFFFF" />
                  </TouchableOpacity>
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
              {selectedImages.length === 0 ? 'Add Photos' : 'Add More'}
            </Text>
          </TouchableOpacity>
          {errors.images ? (
            <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.images}</Text>
          ) : null}
        </FormSectionCard>

        <FormSectionCard
          icon="color-palette-outline"
          title="Colors (Optional)"
          subtitle="Add color options — each color's photos can be uploaded after the product is created, from Edit Product"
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
                <Checkbox checked={hasVariantPricing} onPress={() => setHasVariantPricing((v) => !v)} />
                <Text style={[styles.variantPricingText, { color: colors.text }]}>
                  Different prices for different colors
                </Text>
              </TouchableOpacity>

              {variantColors.map((c) => (
                <View key={c.color} style={[styles.colorRow, { borderColor: colors.border }]}>
                  <Text style={[styles.colorName, { color: colors.text }]}>{c.color}</Text>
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
                  <TouchableOpacity onPress={() => removeColor(c.color)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle" size={20} color={SEMANTIC.danger} />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}
        </FormSectionCard>

        <Button
          title="Add Product"
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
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
    imageScroll: {
      flexDirection: 'row',
      marginBottom: SPACING.xs,
    },
    imagePreviewContainer: {
      position: 'relative',
      marginRight: SPACING.sm,
    },
    imagePreview: {
      width: 64,
      height: 64,
      borderRadius: RADIUS.md,
    },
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
    addImageBtnText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    errorText: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xs,
    },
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
    variantPricingText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.medium,
    },
    colorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
    },
    colorName: {
      flex: 1,
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
    },
    colorPriceInput: {
      width: 80,
      borderWidth: 1,
      borderRadius: RADIUS.sm,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
      fontSize: FONT_SIZE.sm,
    },
  });

export default AddProductScreen;
