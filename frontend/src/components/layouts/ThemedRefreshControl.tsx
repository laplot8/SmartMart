import React from 'react';
import { RefreshControl, RefreshControlProps } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';

const ORANGE = '#FF7A00';
const BLUE = '#007AFF';

const ThemedRefreshControl = (props: RefreshControlProps) => {
  const { colors } = useTheme();
  return (
    <RefreshControl
      {...props}
      tintColor={props.tintColor ?? ORANGE}
      colors={props.colors ?? [ORANGE, BLUE]}
      progressBackgroundColor={props.progressBackgroundColor ?? colors.card}
      titleColor={props.titleColor ?? colors.textSecondary}
    />
  );
};

export default ThemedRefreshControl;