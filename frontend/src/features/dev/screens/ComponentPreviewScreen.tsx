import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Dropdown from '../../../components/forms/Dropdown';
import Badge from '../../../components/common/Badge';
import ErrorState from '../../../components/common/ErrorState';
import ConfirmationDialog from '../../../components/dialogs/ConfirmationDialog';
import BottomSheetModal from '../../../components/bottomSheets/BottomSheetModal';
import DatePicker from '../../../components/forms/DatePicker';
import Timeline from '../../../components/common/Timeline';
import Rating from '../../../components/forms/Rating';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'ComponentPreview'>;

const ComponentPreviewScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [dropdownValue, setDropdownValue] = useState<string>('');
  const [dateValue, setDateValue] = useState('');
  const [ratingValue, setRatingValue] = useState(3);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [bottomSheetVisible, setBottomSheetVisible] = useState(false);

  const dropdownOptions = [
    { label: 'Option A', value: 'a' },
    { label: 'Option B', value: 'b' },
    { label: 'Option C', value: 'c' },
    { label: 'Disabled Option', value: 'd', disabled: true },
  ];

  const timelineItems = [
    { id: '1', title: 'Order Placed', description: 'Your order has been received', date: 'Today, 10:30 AM', status: 'completed' as const },
    { id: '2', title: 'Processing', description: 'Item is being prepared', date: 'Today, 11:00 AM', status: 'active' as const },
    { id: '3', title: 'Shipped', description: 'Package is on the way', date: 'Tomorrow', status: 'upcoming' as const },
    { id: '4', title: 'Delivered', description: 'Package has arrived', date: 'Pending', status: 'upcoming' as const },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Component Preview" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Buttons</Text>
        <View style={styles.row}>
          <Button title="Primary" onPress={() => {}} variant="primary" />
          <Button title="Secondary" onPress={() => {}} variant="secondary" />
          <Button title="Outline" onPress={() => {}} variant="outline" />
          <Button title="Ghost" onPress={() => {}} variant="ghost" />
        </View>
        <View style={styles.row}>
          <Button title="Danger" onPress={() => {}} variant="danger" />
          <Button title="Danger Outline" onPress={() => {}} variant="danger-outline" />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Badge</Text>
        <View style={styles.row}>
          <Badge label="Default" />
          <Badge label="Success" variant="success" />
          <Badge label="Danger" variant="danger" />
          <Badge label="Warning" variant="warning" />
          <Badge label="Info" variant="info" />
          <Badge label="Outline" variant="outline" />
        </View>
        <View style={styles.row}>
          <Badge label="Sm" size="sm" />
          <Badge label="Md" size="md" />
          <Badge label="Lg" size="lg" />
        </View>
        <View style={styles.row}>
          <Badge label="With Dot" dot />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Dropdown</Text>
        <Dropdown
          label="Select an option"
          value={dropdownValue}
          options={dropdownOptions}
          onChange={setDropdownValue}
          placeholder="Choose..."
        />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Date Picker</Text>
        <DatePicker value={dateValue} onChange={setDateValue} label="Select date" />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Rating</Text>
        <Rating value={ratingValue} onChange={setRatingValue} showValue />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Timeline</Text>
        <Timeline items={timelineItems} currentIndex={1} />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Error State</Text>
        <ErrorState title="No Data" message="There are no items to display." onRetry={() => {}} />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Confirmation Dialog</Text>
        <Button title="Show Confirmation" onPress={() => setConfirmVisible(true)} variant="primary" />
        <ConfirmationDialog
          visible={confirmVisible}
          title="Delete Item"
          message="Are you sure you want to delete this item? This action cannot be undone."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          variant="danger"
          onConfirm={() => setConfirmVisible(false)}
          onCancel={() => setConfirmVisible(false)}
        />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Bottom Sheet Modal</Text>
        <Button title="Open Bottom Sheet" onPress={() => setBottomSheetVisible(true)} variant="primary" />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Input Field</Text>
        <InputField label="Email" value="" onChangeText={() => {}} placeholder="Enter email" type="email" />

        <View style={styles.bottomSpacing} />
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, gap: SPACING.lg },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.sm },
    bottomSpacing: { height: SPACING.xl },
  });

export default ComponentPreviewScreen;