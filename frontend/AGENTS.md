# SmartMart React Native App

## Project Overview
E-commerce marketplace app (customer / seller / admin roles) built on **bare React Native 0.86 CLI — not Expo**. TypeScript, React Navigation v7, Context API for state management, Axios for the API client. Theme tokens in `src/app/theme/design.ts`, i18n via the `useLanguage()` hook (`src/context/LanguageContext.tsx`), secure token storage via `react-native-keychain` (see `src/services/api/secureTokenStorage.ts`).

## Key Patterns
- **Navigation**: `src/navigation/AppNavigator.tsx` (root stack) → `BottomTabNavigator.tsx` → role-specific sub-stack navigators (`AdminNavigator.tsx`, `SellerNavigator.tsx`, plus feature stacks like Wishlist/OrderTracking registered directly on the root stack). Each navigator defines its own `XxxStackParamList` type — a new screen must be added to both the param list type AND the `<Stack.Screen>` JSX.
- **Theme**: `useTheme()` (`src/app/theme/ThemeContext.tsx`) → `ThemeColors`; design tokens (`SPACING`, `RADIUS`, `FONT_SIZE`, `FONT_WEIGHT`, `SEMANTIC`, `shadow()`) from `src/app/theme/design.ts`.
- **State**: 7 React contexts in `src/context/` — `AuthContext`, `CartContext`, `WishlistContext`, `NotificationContext`, `LanguageContext`, `ConnectivityContext`, `StatusBarContext`. No Redux.
- **Feature-folder layout**: screens/components/API calls for a domain live together under `src/features/<domain>/{screens,components,api}`, not split by type at the top level.
- **Components**: shared/reusable UI lives in `src/components/` (`buttons`, `cards`, `inputs`, `forms`, `layouts`, `dialogs`, `modals`, `bottomSheets`, `skeletons`, `charts`, `notifications`, `animations`, `common`).
- **HTTP client**: `src/services/api/httpClient.ts` — axios instance with request/response interceptors (auth header injection, single-flight token refresh, offline queueing with retry). Access/refresh tokens are stored via `react-native-keychain`, not AsyncStorage.
- **No dummy/mock data services** — every screen hits the real backend API through `src/features/<domain>/api/*.ts`.

## Seller Flow (`SellerNavigator.tsx`)
SellerDashboard, SellerAnalytics, SellerProductList, AddProduct, EditProduct, SellerOrderList, SellerOrderDetails, SellerCustomers, SellerEarnings, SellerNotifications, Withdraw, ShopProfile, SellerReports.

## TypeScript Compiler
Run `npx tsc --noEmit -p tsconfig.json` to check for errors. NativeStack screen options only support `headerStyle`, `headerTintColor`, `headerTitleStyle` on this native-stack version — do NOT use `headerBackImage` or `headerBackTitleVisible`.

## Testing
`npm test` runs Jest (`@testing-library/react-native`). Test files in `__tests__/` at the frontend root. Native modules are mocked in `jest.mocks.js`.

## Build & Run
Bare RN CLI, not Expo — do not suggest `expo start` / `expo run` commands.
- `npm start` — Metro bundler
- `npm run android` — build & run on Android (debug)
- `npm run ios` — build & run on iOS (debug; requires `bundle exec pod install` in `ios/` after native dep changes)
- Release builds: see `RELEASE_CHECKLIST.md` (Android signing via `android/keystore.properties`, version bumps, store submission steps).

## Native Modules Requiring a Rebuild
Adding/upgrading any of these requires a fresh native build (pod install / gradle sync), not just a JS reload: `react-native-svg`, `react-native-keychain`, `react-native-image-crop-picker`, `@react-native-firebase/messaging`, `@notifee/react-native`.
