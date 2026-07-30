const React = require('react');

const ReactNative = {
  Dimensions: {
    get: jest.fn(() => ({ width: 390, height: 844 })),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  Platform: { OS: 'ios', Version: '1.0', select: jest.fn(obj => obj.ios) },
  StatusBar: { currentHeight: 44, barStyle: 'default' },
  StyleSheet: {
    create: styles => styles,
    flatten: style => style,
  },
  View: 'View',
  Text: 'Text',
  ScrollView: 'ScrollView',
  FlatList: 'FlatList',
  Image: 'Image',
  TouchableOpacity: 'TouchableOpacity',
  TextInput: 'TextInput',
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  Alert: { alert: jest.fn() },
  Animated: {
    View: 'Animated.View',
    Text: 'Animated.Text',
    Image: 'Animated.Image',
    ScrollView: 'Animated.ScrollView',
    Value: class {
      constructor(val) { this._value = val; }
      setValue(v) { this._value = v; }
      interpolate() { return { __getValue: () => 0 }; }
    },
    timing: () => ({ start: cb => cb && cb() }),
    spring: () => ({ start: cb => cb && cb() }),
    parallel: animations => ({ start: cb => cb && cb() }),
    sequence: animations => ({ start: cb => cb && cb() }),
    createAnimatedComponent: comp => comp,
    addListener: jest.fn(),
    removeListener: jest.fn(),
  },
  NativeModules: {
    StatusBarManager: { HEIGHT: 44 },
    UIManager: {},
  },
  PixelRatio: { get: () => 2, getFontScale: () => 1 },
  I18nManager: { isRTL: false, allowRTL: () => {}, forceRTL: () => {} },
  LayoutAnimation: { configureNext: jest.fn(), easeInEaseOut: jest.fn(), Types: {} },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
  Linking: { openURL: jest.fn(), canOpenURL: jest.fn(() => Promise.resolve(true)) },
  findNodeHandle: jest.fn(),
};

module.exports = ReactNative;
