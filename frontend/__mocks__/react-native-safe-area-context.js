const React = require('react');

const SafeAreaContext = React.createContext({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
});

const SafeAreaFrameContext = React.createContext({
  x: 0,
  y: 0,
  width: 390,
  height: 844,
});

module.exports = {
  SafeAreaProvider: ({ children }) =>
    React.createElement(SafeAreaContext.Provider, { value: { top: 0, bottom: 0, left: 0, right: 0 } }, children),
  SafeAreaView: ({ children }) => children,
  SafeAreaConsumer: SafeAreaContext.Consumer,
  SafeAreaContext,
  SafeAreaInsetsContext: SafeAreaContext,
  SafeAreaFrameContext,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  initialWindowMetrics: {
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    frame: { x: 0, y: 0, width: 390, height: 844 },
  },
};