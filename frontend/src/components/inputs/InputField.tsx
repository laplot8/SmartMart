import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
} from '../../app/theme/design';
import {
  filterDigits,
  filterDecimal,
  filterPhone,
  filterName,
  filterNoWhitespace,
} from '../../utils/inputFilters';

type InputType =
  | 'text'
  | 'email'
  | 'phone'
  | 'name'
  | 'password'
  | 'number'
  | 'decimal';

interface InputPreset {
  keyboardType?: any;
  autoCapitalize?: any;
  autoCorrect?: boolean;
  spellCheck?: boolean;
  textContentType?: any;
  maxLength?: number;
  filter?: (text: string) => string;
}

const PRESETS: Record<InputType, InputPreset> = {
  text: {},
  email: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoCorrect: false,
    spellCheck: false,
    textContentType: 'emailAddress',
    maxLength: 120,
    filter: filterNoWhitespace,
  },
  phone: {
    keyboardType: 'phone-pad',
    autoCapitalize: 'none',
    textContentType: 'telephoneNumber',
    maxLength: 20,
    filter: filterPhone,
  },
  name: {
    autoCapitalize: 'words',
    textContentType: 'name',
    maxLength: 60,
    filter: filterName,
  },
  password: {
    autoCapitalize: 'none',
    autoCorrect: false,
    spellCheck: false,
    textContentType: 'password',
    filter: filterNoWhitespace,
  },
  number: {
    keyboardType: 'number-pad',
    textContentType: 'none',
    maxLength: 10,
    filter: filterDigits,
  },
  decimal: {
    keyboardType: 'decimal-pad',
    textContentType: 'none',
    maxLength: 13,
    filter: filterDecimal,
  },
};

interface InputFieldProps {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  autoCorrect?: boolean;
  spellCheck?: boolean;
  textContentType?: any;
  maxLength?: number;
  error?: string;
  type?: InputType;
  filter?: (text: string) => string;
  returnKeyType?: any;
  blurOnSubmit?: boolean;
  editable?: boolean;
}


const InputField = ({
  label,
  value,
  onChangeText,
  placeholder,
  secure = false,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  spellCheck,
  textContentType,
  maxLength,
  error,
  type = 'text',
  filter,
  returnKeyType,
  blurOnSubmit,
  editable = true,
}: InputFieldProps) => {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  const isSecure = secure && !show;
  const hasError = Boolean(error);

  const preset = PRESETS[type];
  const resolvedKeyboard = keyboardType ?? preset.keyboardType;
  const resolvedAutoCap = autoCapitalize ?? preset.autoCapitalize;
  const resolvedAutoCorrect = autoCorrect ?? preset.autoCorrect;
  const resolvedSpellCheck = spellCheck ?? preset.spellCheck;
  const resolvedTextContentType = textContentType ?? preset.textContentType;
  const resolvedMaxLength = maxLength ?? preset.maxLength;
  const resolvedFilter = filter ?? preset.filter;

  const handleChange = (text: string) => {
    onChangeText(resolvedFilter ? resolvedFilter(text) : text);
  };

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor: hasError ? SEMANTIC.danger : colors.border,
          },
          secure && styles.fieldWithIcon,
        ]}
      >
        <TextInput
          style={[styles.input, { color: colors.text }]}
          value={value}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={isSecure}
          keyboardType={resolvedKeyboard}
          autoCapitalize={resolvedAutoCap}
          autoCorrect={resolvedAutoCorrect}
          spellCheck={resolvedSpellCheck}
          textContentType={resolvedTextContentType}
          maxLength={resolvedMaxLength}
          returnKeyType={returnKeyType}
          blurOnSubmit={blurOnSubmit}
          editable={editable}
        />
        {secure ? (
          <TouchableOpacity
            style={styles.toggle}
            onPress={() => setShow(s => !s)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={show ? 'eye-off' : 'eye'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {hasError ? (
        <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  label: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
    fontWeight: FONT_WEIGHT.semibold,
    fontSize: FONT_SIZE.md,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
  },
  fieldWithIcon: {
    paddingRight: SPACING.xs,
  },
  input: {
    flex: 1,
    paddingVertical: SPACING.md,
    fontSize: FONT_SIZE.lg,
  },
  toggle: {
    padding: SPACING.xs,
  },
  errorText: {
    marginTop: SPACING.xs,
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.medium,
  },
});

export default InputField;
