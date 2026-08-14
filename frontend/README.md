# SmartMart (frontend)

React Native 0.86 app — **bare CLI, not Expo**. Customer, seller, and admin experiences in one app, gated by role.

## Setup

```bash
npm install
npm start          # Metro bundler — leave running in its own terminal
npm run android    # in a second terminal
npm run ios        # macOS only — run `bundle exec pod install` in ios/ first if native deps changed
```

The dev API host is auto-discovered (works over USB or LAN Wi-Fi, self-heals if you switch between them) — see `src/services/api/httpClient.ts` for how, no manual IP configuration needed for local development. Release builds point at the deployed backend URL instead (`PROD_API_BASE_URL` in the same file).

## Testing

```bash
npm test
```

Jest + `@testing-library/react-native`. Native modules (Firebase, Keychain, image picker/cropper, etc.) are mocked in `jest.mocks.js`.

## Type checking & linting

```bash
npx tsc --noEmit -p tsconfig.json
npm run lint
```

## Native modules requiring a rebuild

Adding or upgrading any of these needs a fresh native build (`pod install` / Gradle sync), not just a Metro reload: `react-native-svg`, `react-native-keychain`, `react-native-image-crop-picker`, `@react-native-firebase/messaging`, `@notifee/react-native`.

## Android release build

See `RELEASE_CHECKLIST.md`. Release signing reads from `android/keystore.properties` (create it yourself — gitignored, never commit it). A release build now fails loudly if that file is absent instead of silently falling back to the debug keystore — debug builds are unaffected and don't need this file at all.

## Project layout

```
src/
├── app/            App shell, navigation root, theme/design tokens
├── features/       Feature modules — screens + components + api client per domain
├── components/     Shared/reusable UI (buttons, cards, inputs, forms, layouts, dialogs, ...)
├── navigation/      React Navigation v7 (root stack, bottom tabs, role-specific sub-navigators)
├── context/         React contexts (Auth, Cart, Wishlist, Notifications, Language, Connectivity, StatusBar)
├── services/         HTTP client, Firebase messaging, secure token storage
└── utils/            i18n, formatting, image crop/compress, receipt printing
```

See `AGENTS.md` for more detail on conventions (navigation param-list pattern, theming, etc.).
