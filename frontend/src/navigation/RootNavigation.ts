import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './AppNavigator';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type PendingNavigation = {
  name: keyof RootStackParamList;
  params: RootStackParamList[keyof RootStackParamList];
};

let pending: PendingNavigation | null = null;

export function navigate<RouteName extends keyof RootStackParamList>(
  name: RouteName,
  params: RootStackParamList[RouteName],
): void {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name as any, params as any);
  } else {
    pending = { name, params };
  }
}

export function flushPendingNavigation(): void {
  if (pending && navigationRef.isReady()) {
    const { name, params } = pending;
    pending = null;
    navigationRef.navigate(name as any, params as any);
  }
}

export function resetToLogin(): void {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name: 'Login', params: {} }] });
  }
}

// Used when a role change is detected mid-session (e.g. an admin demotes
// this user to seller/customer while they're already inside the Admin or
// Seller stack) — always a safe, valid destination regardless of the new
// role, since 'Main' is the customer tab bar every account can reach.
export function resetToMain(): void {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name: 'Main', params: undefined }] });
  }
}
