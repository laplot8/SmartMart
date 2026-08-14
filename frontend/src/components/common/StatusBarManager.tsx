import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useStatusBarPref } from '../../context/StatusBarContext';

export const StatusBarManager = () => {
  const { colors } = useTheme();
  const { showStatusBar } = useStatusBarPref();

  useEffect(() => {
    StatusBar.setHidden(!showStatusBar, 'fade');
  }, [showStatusBar]);

  useEffect(() => {
    // No StatusBar.setBackgroundColor() call here: this app's targetSdk
    // (36) makes React Native force edge-to-edge on unconditionally (see
    // WindowUtil.kt's updateEdgeToEdgeFeatureFlag — there's no theme-level
    // opt-out on Android 16+), and RN's own StatusBarModule silently no-ops
    // setColor() whenever that's on. The status bar background is always
    // transparent under edge-to-edge; only its icon color is ours to set.
    StatusBar.setBarStyle(colors.statusBar, true);
  }, [colors.statusBar]);

  return null;
};
