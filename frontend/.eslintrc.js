module.exports = {
  root: true,
  extends: '@react-native',
  plugins: ['unused-imports'],
  env: {
    jest: true,
  },
  rules: {
    'unused-imports/no-unused-imports': 'error',
    '@typescript-eslint/no-unused-vars': [
      'warn',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
  },
};