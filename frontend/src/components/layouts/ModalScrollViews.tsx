import React, { useState } from 'react';
import {
  View,
  ScrollView,
  FlatList,
  ScrollViewProps,
  FlatListProps,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  StyleSheet,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import ScrollIndicator from '../common/ScrollIndicator';

interface ScrollMetrics {
  scrollY: number;
  contentHeight: number;
  viewportHeight: number;
}

export const useScrollMetrics = () => {
  const [metrics, setMetrics] = useState<ScrollMetrics>({
    scrollY: 0,
    contentHeight: 0,
    viewportHeight: 0,
  });

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    setMetrics((prev) => {
      if (
        Math.abs(prev.scrollY - contentOffset.y) < 1 &&
        prev.contentHeight === contentSize.height &&
        prev.viewportHeight === layoutMeasurement.height
      ) {
        return prev;
      }
      return {
        scrollY: contentOffset.y,
        contentHeight: contentSize.height,
        viewportHeight: layoutMeasurement.height,
      };
    });
  };

  const onContentSizeChange = (_w: number, h: number) => {
    setMetrics((prev) =>
      prev.contentHeight === h ? prev : { ...prev, contentHeight: h },
    );
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const viewportHeight = event.nativeEvent.layout.height;
    setMetrics((prev) =>
      prev.viewportHeight === viewportHeight
        ? prev
        : { ...prev, viewportHeight, scrollY: 0 },
    );
  };

  return { metrics, onScroll, onContentSizeChange, onLayout };
};

const wrapperStyle: ScrollViewProps['style'] = { position: 'relative', flex: 1 };

export const ModalScrollView = React.forwardRef<
  ScrollView,
  ScrollViewProps & { scrollIndicatorRight?: number }
>((props, ref) => {
    const { colors } = useTheme();
    const { metrics, onScroll, onContentSizeChange, onLayout } = useScrollMetrics();
    const { style, contentContainerStyle, scrollIndicatorRight, ...rest } = props;

    return (
      <View style={styles.wrapper} onLayout={onLayout}>
        <ScrollView
          {...rest}
          ref={ref}
          style={[styles.fill, style]}
          contentContainerStyle={contentContainerStyle}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          onContentSizeChange={onContentSizeChange}
          scrollEventThrottle={rest.scrollEventThrottle ?? 16}
        />
        <ScrollIndicator
          scrollY={metrics.scrollY}
          contentHeight={metrics.contentHeight}
          viewportHeight={metrics.viewportHeight}
          color={colors.text}
          right={scrollIndicatorRight}
        />
      </View>
    );
  },
);

ModalScrollView.displayName = 'ModalScrollView';

export const ModalFlatList = React.forwardRef<
  FlatList,
  FlatListProps<any> & { scrollIndicatorRight?: number }
>((props, ref) => {
  const { colors } = useTheme();
  const { metrics, onScroll, onContentSizeChange, onLayout } = useScrollMetrics();
  const { style, contentContainerStyle, scrollIndicatorRight, ...rest } = props;

  return (
    <View style={styles.wrapper} onLayout={onLayout}>
      <FlatList
        {...rest}
        ref={ref}
        style={[styles.fill, style]}
        contentContainerStyle={contentContainerStyle}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
        scrollEventThrottle={rest.scrollEventThrottle ?? 16}
      />
      <ScrollIndicator
        scrollY={metrics.scrollY}
        contentHeight={metrics.contentHeight}
        viewportHeight={metrics.viewportHeight}
        color={colors.text}
        right={scrollIndicatorRight}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: wrapperStyle,
  fill: {
    flex: 1,
  },
});
