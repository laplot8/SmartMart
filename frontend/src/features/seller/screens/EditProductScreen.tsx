import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { showToast } from '../../../utils/toast';
import { sellerApi, SellerProductData } from '../../../features/seller/api/sellerApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';
import * as YUP from 'yup';

type Props = NativeStackScreenProps<SellerStackParamList, 'EditProduct'>;

const categoryOptions = ['Electronics', 'Clothing', 'Accessories', 'Home', 'Sports'];

const editSchema = YUP.object().shape({
  name: YUP.string().required('Product name is required'),
  price: YUP.number().positive('Price must be positive').required('Price is required'),
  stock: YUP.number().integer('Must be a whole number').min(0, 'Must be 0 or more').required('Stock is required'),
  category: YUP.string().required('Category is required'),
  description: YUP.string().max(500, 'Description must be under 500 characters'),
});

const EditProductScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const route = useRoute<RouteProp<{ params: { productId: string } }, 'params'>>();
  const { productId } = route.params;
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await sellerApi.getMyProducts({ limit: 100 });
        const product = res.data.products.find((p: SellerProductData) => p._id === productId);
        if (product) {
          setName(product.name);
          setPrice(String(product.price));
          setStock(String(product.stock));
          setCategory(product.category);
          setDescription(product.description || '');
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
      await editSchema.validate({ name, price, stock, category, description }, { abortEarly: false });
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
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await sellerApi.updateProduct(productId, {
        name,
        price: parseFloat(price),
        stock: parseInt(stock, 10),
        category,
        description,
      });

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

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Edit Product" />
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading product...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Edit Product" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <InputField label="Product Name" placeholder="Enter product name" value={name} onChangeText={setName} error={errors.name} type="text" />

        <View style={styles.row}>
          <View style={styles.halfField}>
            <InputField label="Price ($)" placeholder="0.00" value={price} onChangeText={setPrice} error={errors.price} type="decimal" />
          </View>
          <View style={styles.halfField}>
            <InputField label="Stock" placeholder="0" value={stock} onChangeText={setStock} error={errors.stock} type="number" />
          </View>
        </View>

        <Text style={[styles.label, { color: colors.text }]}>Category</Text>
        <View style={styles.categoryGrid}>
          {categoryOptions.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[styles.categoryOption, { backgroundColor: colors.surface, borderColor: colors.border }, category === cat && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setCategory(cat)}
              activeOpacity={0.7}
            >
              <Text style={[styles.categoryOptionText, { color: category === cat ? colors.primaryText : colors.text }]}>{cat}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {errors.category ? <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.category}</Text> : null}

        <InputField label="Description" placeholder="Product description (optional)" value={description} onChangeText={setDescription} error={errors.description} type="text" />

        <Button title="Save Changes" onPress={handleSubmit} loading={submitting} disabled={submitting} style={{ marginTop: SPACING.lg }} />

        <TouchableOpacity style={[styles.deleteBtn, { backgroundColor: SEMANTIC.danger + '15' }]} onPress={handleDelete} activeOpacity={0.7}>
          <Text style={[styles.deleteText, { color: SEMANTIC.danger }]}>Delete Product</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    scroll: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xl },
    row: { flexDirection: 'row', gap: SPACING.md },
    halfField: { flex: 1 },
    label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs, marginTop: SPACING.md },
    categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    categoryOption: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1 },
    categoryOptionText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    errorText: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xs },
    deleteBtn: { padding: SPACING.lg, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACING.xl },
    deleteText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    loadingText: { fontSize: FONT_SIZE.md },
  });

export default EditProductScreen;
