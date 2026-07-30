import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { showToast } from '../../../utils/toast';
import { sellerApi } from '../../../features/seller/api/sellerApi';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
} from '../../../app/theme/design';
import * as YUP from 'yup';

type Props = NativeStackScreenProps<SellerStackParamList, 'AddProduct'>;

const categoryOptions = ['Electronics', 'Clothing', 'Accessories', 'Home', 'Sports'];

const productSchema = YUP.object().shape({
  name: YUP.string().required('Product name is required'),
  price: YUP.number().positive('Price must be positive').required('Price is required'),
  stock: YUP.number().integer('Must be a whole number').min(0, 'Must be 0 or more').required('Stock is required'),
  category: YUP.string().required('Category is required'),
  description: YUP.string().max(500, 'Description must be under 500 characters'),
});

const AddProductScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    try {
      await productSchema.validate({ name, price, stock, category, description }, { abortEarly: false });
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
      await sellerApi.createProduct({
        name,
        price: parseFloat(price),
        stock: parseInt(stock, 10),
        category,
        description,
      });

      showToast.success('Product added successfully');
      navigation.goBack();
    } catch (e) {
      showToast.error('Failed to add product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Add Product" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
        />

        <View style={styles.row}>
          <View style={styles.halfField}>
            <InputField
              label="Price ($)"
              placeholder="0.00"
              value={price}
              onChangeText={text => {
                setPrice(text);
                if (errors.price) setErrors(e => ({ ...e, price: '' }));
              }}
              error={errors.price}
              type="decimal"
            />
          </View>
          <View style={styles.halfField}>
            <InputField
              label="Stock"
              placeholder="0"
              value={stock}
              onChangeText={text => {
                setStock(text);
                if (errors.stock) setErrors(e => ({ ...e, stock: '' }));
              }}
              error={errors.stock}
              type="number"
            />
          </View>
        </View>

        <Text style={[styles.label, { color: colors.text }]}>Category</Text>
        <View style={styles.categoryGrid}>
          {categoryOptions.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.categoryOption,
                { backgroundColor: colors.surface, borderColor: colors.border },
                category === cat && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => {
                setCategory(cat);
                setErrors(e => ({ ...e, category: '' }));
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.categoryOptionText,
                  { color: category === cat ? colors.primaryText : colors.text },
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {errors.category ? (
          <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.category}</Text>
        ) : null}

            <InputField
              label="Description"
              placeholder="Product description (optional)"
              value={description}
              onChangeText={setDescription}
              error={errors.description}
              type="text"
            />

        <Button
          title="Add Product"
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
          style={{ marginTop: SPACING.lg }}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    scroll: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xl },
    row: { flexDirection: 'row', gap: SPACING.md },
    halfField: { flex: 1 },
    label: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xs,
      marginTop: SPACING.md,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    categoryOption: {
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
    },
    categoryOptionText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    errorText: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xs,
    },
  });

export default AddProductScreen;
