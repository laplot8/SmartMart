import React from 'react';
import { View, StyleSheet } from 'react-native';

interface ScrollIndicatorProps {
  scrollY: number;
  contentHeight: number;
  viewportHeight: number;
  color: string;
  right?: number;
}

const MIN_THUMB_SIZE = 36;
const THRESHOLD = 8;
const DEFAULT_RIGHT = 2;

const ScrollIndicator: React.FC<ScrollIndicatorProps> = ({
  scrollY,
  contentHeight,
  viewportHeight,
  color,
  right = DEFAULT_RIGHT,
}) => {
  if (
    viewportHeight <= 0 ||
    contentHeight <= viewportHeight + THRESHOLD
  ) {
    return null;
  }

  const thumbHeight = Math.max(
    MIN_THUMB_SIZE,
    (viewportHeight * viewportHeight) / contentHeight,
  );
  const maxScroll = contentHeight - viewportHeight;
  const progress = maxScroll > 0 ? scrollY / maxScroll : 0;
  const clamped = Math.min(Math.max(progress, 0), 1);
  const thumbOffset = clamped * (viewportHeight - thumbHeight);

  return (
    <View style={[styles.container, { right }]} pointerEvents="none">
      <View style={[styles.track, { backgroundColor: color }]} />
      <View
        style={[
          styles.thumb,
          { height: thumbHeight, transform: [{ translateY: thumbOffset }], backgroundColor: color },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 2,
    top: 0,
    bottom: 0,
    width: 4,
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderRadius: 2,
    opacity: 0.12,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    width: 4,
    borderRadius: 2,
  },
});

export default ScrollIndicator;
