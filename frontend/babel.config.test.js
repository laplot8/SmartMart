module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
    'module:@react-native/babel-preset',
  ],
  plugins: ['react-native-worklets/plugin'],
};