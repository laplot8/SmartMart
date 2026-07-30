# SmartMart React Native App

## Project Overview
E-commerce React Native app using Expo SDK 53+, React Navigation v7, TypeScript, Context API for state management. Theme tokens in `theme/design.ts`, i18n via `useLanguage()` context hook, async storage for preferences.

## Key Patterns
- Navigation: `AppNavigator` (root stack) → `BottomTabNavigator` → sub-stack navigators (`WishlistNavigator`, `OrderTrackingNavigator`, `SellerNavigator`). Each sub-navigator defines its own `XxxStackParamList` type.
- New screens registered in both the param list type AND the `<Stack.Screen>` JSX.
- Theme: `useTheme()` → `ThemeColors`, design tokens from `theme/design.ts` (SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow).
- AsyncStorage keys: `@smartmart:theme`, `@smartmart:language`.
- Components: reusable components in `components/` (Button, InputField, ScreenHeader, EmptyState, ModalScrollView, SkeletonLoader, StatCard, StatusBadge, Dropdown, DatePicker, BottomSheetModal, ErrorState, ConfirmationDialog, Badge, Timeline, Rating, etc.).
- Data: dummy data services in `utils/` (e.g., `sellerData.ts`).

## Seller Flow (SellerNavigator)
12 screens in `navigation/SellerNavigator.tsx`: SellerDashboard, SellerAnalytics, SellerProductList, AddProduct, EditProduct, SellerOrderList, SellerOrderDetails, SellerCustomers, SellerEarnings, Withdraw, ShopProfile, SellerSettings.

## TypeScript Compiler
Run `npx tsc --noEmit` to check for errors. NativeStack screen options only support `headerStyle`, `headerTintColor`, `headerTitleStyle` — do NOT use `headerBackImage` or `headerBackTitleVisible` (not in this native-stack version).

## Dev-Only Preview
`ComponentPreviewScreen` in `screens/ComponentPreviewScreen.tsx` is available in dev mode by navigating to the `ComponentPreview` screen in `AppNavigator.tsx`. It shows all reusable components in one place.

## Testing
`npm test` runs jest. Tests in `__tests__/`.

## Build
`npx expo start --dev-client` for development builds.