import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';

interface Props {
  quantity: number;
  min?: number;
  max: number;
  onChange: (quantity: number) => void;
}

const QuantitySelector: React.FC<Props> = ({
  quantity,
  min = 1,
  max,
  onChange,
}) => {
  const { colors } = useTheme();
  const styles = createStyles();
  const [modalVisible, setModalVisible] = useState(false);
  const [inputValue, setInputValue] = useState(quantity.toString());

  const handleDecrease = () => {
    if (quantity > min) {
      onChange(quantity - 1);
    }
  };

  const handleIncrease = () => {
    if (quantity < max) {
      onChange(quantity + 1);
    }
  };

  const openModal = () => {
    setInputValue(quantity.toString());
    setModalVisible(true);
  };

  const handleChangeText = (text: string) => {
    const numericValue = text.replace(/[^0-9]/g, '');
    setInputValue(numericValue);
  };

  const confirmValue = () => {
    const parsedValue = parseInt(inputValue, 10);

    if (isNaN(parsedValue) || parsedValue < min) {
      onChange(min);
    } else if (parsedValue > max) {
      onChange(max);
    } else if (parsedValue !== quantity) {
      onChange(parsedValue);
    }
    setModalVisible(false);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: colors.surface, borderColor: colors.border },
          quantity <= min ? styles.buttonDisabled : styles.buttonEnabled,
        ]}
        onPress={handleDecrease}
        disabled={quantity <= min}
        activeOpacity={0.7}
      >
        <Text style={[styles.buttonText, { color: colors.text }]}>−</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.valueBox,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        onPress={openModal}
        activeOpacity={0.7}
      >
        <Text style={[styles.valueText, { color: colors.text }]}>
          {quantity}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: colors.surface, borderColor: colors.border },
          quantity >= max ? styles.buttonDisabled : styles.buttonEnabled,
        ]}
        onPress={handleIncrease}
        disabled={quantity >= max}
        activeOpacity={0.7}
      >
        <Text style={[styles.buttonText, { color: colors.text }]}>+</Text>
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Set Quantity
            </Text>
            <TextInput
              autoFocus
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                  color: colors.text,
                },
              ]}
              value={inputValue}
              onChangeText={handleChangeText}
              onSubmitEditing={confirmValue}
              keyboardType="number-pad"
              selectTextOnFocus
              maxLength={4}
              textAlign="center"
              returnKeyType="done"
            />
            <Text style={[styles.modalHint, { color: colors.textSecondary }]}>
              Min {min} · Max {max}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalActionBtn,
                  styles.modalActionGhost,
                  { borderColor: colors.border },
                ]}
                onPress={() => setModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalActionText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalActionBtn,
                  styles.modalActionPrimary,
                  { backgroundColor: colors.primary },
                ]}
                onPress={confirmValue}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.modalActionText, { color: colors.primaryText }]}
                >
                  Confirm
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    button: {
      width: 36,
      height: 36,
      borderRadius: 8,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    buttonDisabled: {
      opacity: 0.4,
    },
    buttonEnabled: {
      opacity: 1,
    },
    buttonText: {
      fontSize: 18,
      fontWeight: '700',
      lineHeight: 20,
    },
    valueBox: {
      width: 48,
      height: 36,
      borderRadius: 8,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
      marginHorizontal: 8,
    },
    valueText: {
      fontSize: 15,
      fontWeight: '700',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 18,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      borderRadius: 20,
      padding: 22,
      alignItems: 'center',
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 16,
    },
    modalInput: {
      width: 100,
      height: 44,
      borderRadius: 8,
      borderWidth: 1.5,
      fontSize: 18,
      fontWeight: '700',
    },
    modalHint: {
      fontSize: 12,
      marginTop: 8,
    },
    modalActions: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 20,
      width: '100%',
    },
    modalActionBtn: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalActionGhost: {
      borderWidth: 1.5,
    },
    modalActionPrimary: {},
    modalActionText: {
      fontSize: 16,
      fontWeight: '600',
    },
  });

export default QuantitySelector;
