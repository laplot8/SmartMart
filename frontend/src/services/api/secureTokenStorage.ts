import * as Keychain from 'react-native-keychain';

// Access/refresh tokens grant full account access and are worth protecting
// beyond plain AsyncStorage, which is unencrypted on-disk (SharedPreferences
// XML on Android, a plist on iOS — readable by anything with filesystem
// access to the app's sandbox, e.g. a rooted/jailbroken device or a backup
// extraction tool). react-native-keychain backs this with the OS-level
// secure store (Android Keystore / iOS Keychain) instead. Two separate
// service names so the access and refresh token are independent entries
// (clearing/rotating one never touches the other).
const ACCESS_TOKEN_SERVICE = 'smartmart.accessToken';
const REFRESH_TOKEN_SERVICE = 'smartmart.refreshToken';

export const setAuthTokensSecure = async (
  accessToken: string,
  refreshToken: string,
): Promise<void> => {
  await Promise.all([
    Keychain.setGenericPassword('accessToken', accessToken, { service: ACCESS_TOKEN_SERVICE }),
    Keychain.setGenericPassword('refreshToken', refreshToken, { service: REFRESH_TOKEN_SERVICE }),
  ]);
};

export const setAccessTokenSecure = async (accessToken: string): Promise<void> => {
  await Keychain.setGenericPassword('accessToken', accessToken, { service: ACCESS_TOKEN_SERVICE });
};

export const getAccessTokenSecure = async (): Promise<string | null> => {
  const result = await Keychain.getGenericPassword({ service: ACCESS_TOKEN_SERVICE });
  return result ? result.password : null;
};

export const getRefreshTokenSecure = async (): Promise<string | null> => {
  const result = await Keychain.getGenericPassword({ service: REFRESH_TOKEN_SERVICE });
  return result ? result.password : null;
};

export const clearAuthTokensSecure = async (): Promise<void> => {
  await Promise.all([
    Keychain.resetGenericPassword({ service: ACCESS_TOKEN_SERVICE }),
    Keychain.resetGenericPassword({ service: REFRESH_TOKEN_SERVICE }),
  ]);
};
