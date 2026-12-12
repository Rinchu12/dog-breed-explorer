/**
 * The app's TanStack Query client and its React Native integration:
 * - `onlineManager` follows `expo-network`, so queries pause offline and refetch
 *   when connectivity returns;
 * - `focusManager` follows `AppState`, so stale queries refetch when the app
 *   returns to the foreground.
 */
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { AppState } from 'react-native';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Retries with exponential backoff happen per HTTP request in
        // `http-client.ts`, so one failing page is retried on its own instead of
        // re-running a whole six-page sync. Query-level retry would multiply them.
        retry: false,
        refetchOnReconnect: true,
        refetchOnWindowFocus: true,
        gcTime: 5 * 60 * 1000,
      },
    },
  });
}

export const queryClient = createAppQueryClient();

/** `isInternetReachable` can be undefined while probing; trust `isConnected` then. */
export function isOnlineState(state: NetworkState): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

let managersConfigured = false;

/** Connects TanStack Query's online/focus managers to Expo and React Native. Idempotent. */
export function setupReactNativeQueryManagers(): void {
  if (managersConfigured) return;
  managersConfigured = true;

  onlineManager.setEventListener((setOnline) => {
    getNetworkStateAsync()
      .then((state) => setOnline(isOnlineState(state)))
      .catch(() => undefined);
    const subscription = addNetworkStateListener((state) => setOnline(isOnlineState(state)));
    return () => subscription.remove();
  });

  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (status) => {
      setFocused(status === 'active');
    });
    return () => subscription.remove();
  });
}
