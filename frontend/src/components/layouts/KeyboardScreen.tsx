import React, { useRef, useEffect } from 'react';
import {
  ScrollView,
  View,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  UIManager,
  TextInput,
  Dimensions,
  StyleSheet,
  findNodeHandle,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useScrollMetrics } from './ModalScrollViews';
import ScrollIndicator from '../common/ScrollIndicator';
import { logger } from '../../utils/logger';

interface KeyboardScreenProps {
  children: React.ReactNode;
  style?: any;
  contentContainerStyle?: any;
  keyboardVerticalOffset?: number;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onContentSizeChange?: (w: number, h: number) => void;
  refreshControl?: React.ReactElement<any>;
}


const KeyboardScreen: React.FC<KeyboardScreenProps> = ({
  children,
  style,
  contentContainerStyle,
  keyboardVerticalOffset = 0,
  onScroll,
  onContentSizeChange,
  refreshControl,
}) => {
  const { colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const { metrics, onScroll: trackScroll, onContentSizeChange: trackContentSize, onLayout } =
    useScrollMetrics();

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    trackScroll(event);
    onScroll?.(event);
  };

  const handleContentSizeChange = (w: number, h: number) => {
    trackContentSize(w, h);
    onContentSizeChange?.(w, h);
  };

  useEffect(() => {
    const handleKeyboardShow = (e: any) => {
      const focused = TextInput.State.currentlyFocusedInput?.();
      if (focused == null) return;



      const maybeTag =
        typeof focused === 'number'
          ? focused
          : (findNodeHandle(focused as unknown as any) as number | null);
      if (maybeTag == null) return;
      const tag = maybeTag as number;

      const keyboardHeight = e.endCoordinates?.height ?? 0;
      const screenHeight = Dimensions.get('window').height;

      try {
        UIManager.measure(
          tag,
          (_x: number, _y: number, _w: number, h: number, _px: number, py: number) => {
            const scrollNode = scrollRef.current && findNodeHandle(scrollRef.current);
            if (scrollNode == null) return;

            UIManager.measure(
              scrollNode,
              (
                _sx: number,
                _sy: number,
                _sw: number,
                _sh: number,
                _spx: number,
                spy: number,
              ) => {
                const available = screenHeight - keyboardHeight;


                let target =
                  py + h - (spy + available) + 24 + keyboardVerticalOffset;
                if (target < 0) target = 0;
                scrollRef.current?.scrollTo({ y: target, animated: true });
              },
            );
          },
        );
      } catch (err) {
        logger.error('KeyboardScreen: handleKeyboardShow error', err);
      }
    };

    const subscription = Keyboard.addListener(
      'keyboardDidShow',
      handleKeyboardShow,
    );
    return () => subscription.remove();
  }, [keyboardVerticalOffset]);

  return (
    <View style={styles.wrapper} onLayout={onLayout}>
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }, style]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[styles.content, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          onContentSizeChange={handleContentSizeChange}
          scrollEventThrottle={16}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      <ScrollIndicator
        scrollY={metrics.scrollY}
        contentHeight={metrics.contentHeight}
        viewportHeight={metrics.viewportHeight}
        color={colors.text}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});

export default KeyboardScreen;
