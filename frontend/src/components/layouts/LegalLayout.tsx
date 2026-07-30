import React, { useCallback, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../app/theme/ThemeContext';
import ScreenHeader from '../common/ScreenHeader';
import { ModalFlatList } from './ModalScrollViews';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  shadow,
} from '../../app/theme/design';

export interface LegalSection {
  title?: string;
  body: string;
}

interface LegalLayoutProps {
  title: string;
  sections: LegalSection[];
  footer?: string;
}

const LegalLayout = ({ title, sections, footer }: LegalLayoutProps) => {
  const { colors } = useTheme();
  const styles = createStyles();

  const renderSection = useCallback(
    ({ item, index }: { item: LegalSection; index: number }) => (
      <View
        key={index}
        style={[
          styles.block,
          { backgroundColor: colors.card, borderColor: colors.border },
          shadow(1),
        ]}
      >
        {item.title && (
          <Text style={[styles.blockTitle, { color: colors.text }]}>
            {item.title}
          </Text>
        )}
        <Text style={[styles.blockBody, { color: colors.textSecondary }]}>
          {item.body}
        </Text>
      </View>
    ),
    [colors, styles],
  );

  const dataWithFooter = useMemo(() => {
    const data = [...sections];
    if (footer) {
      data.push({
        body: footer,
        isFooter: true,
      } as LegalSection & { isFooter: boolean });
    }
    return data;
  }, [sections, footer]);

  const renderItem = useCallback(
    ({ item, index }: { item: LegalSection & { isFooter?: boolean }; index: number }) => {
      if (item.isFooter) {
        return (
          <View style={[styles.block, styles.footerBlock]}>
            <Text style={[styles.blockBody, styles.footerText, { color: colors.textSecondary }]}>
              {item.body}
            </Text>
          </View>
        );
      }
      return renderSection({ item, index });
    },
    [colors, styles, renderSection],
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <ScreenHeader title={title} />

      <ModalFlatList
        data={dataWithFooter}
        keyExtractor={(item, index) => (item as LegalSection & { isFooter?: boolean }).isFooter ? 'footer' : (item.title ?? `section-${index}`)}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        initialNumToRender={dataWithFooter.length}
        maxToRenderPerBatch={dataWithFooter.length}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      padding: SPACING.screen,
    },
    block: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
    },
    blockTitle: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.sm,
    },
    blockBody: {
      fontSize: FONT_SIZE.lg,
      lineHeight: FONT_LINE_HEIGHT.relaxed,
    },
    footerBlock: {
      padding: SPACING.lg,
      marginBottom: 0,
      backgroundColor: 'transparent',
      borderWidth: 0,
      shadowOpacity: 0,
    },
    footerText: {
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
    },
  });

export default LegalLayout;
