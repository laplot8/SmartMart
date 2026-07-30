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
    StatusBar.setBarStyle(colors.statusBar, true);
    StatusBar.setBackgroundColor(colors.background, true);
  }, [colors.statusBar, colors.background]);

  return null;
};
