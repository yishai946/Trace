import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';

interface ConnectivityState {
  /** Whether the phone can reach the internet; null before it was read, and always null on the web. */
  online: boolean | null;
}

/** The phone's connection, for the screens that tell the searcher what waits on the phone (UC-F04, UC-F09). */
export const useConnectivity = create<ConnectivityState>()(() => ({ online: null }));

const isOnline = (state: NetworkState) => !!state.isConnected && state.isInternetReachable !== false;

/** Keeps `useConnectivity` current while mounted. Mount it once, in the mission screens. */
export function useConnectivityWatch(): void {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    let heard = false;
    const note = (state: NetworkState) => active && useConnectivity.setState({ online: isOnline(state) });
    // A reading that fails leaves the state unknown, which shows no offline notice. A change heard meanwhile is newer.
    getNetworkStateAsync().then(
      (state) => heard || note(state),
      () => undefined,
    );
    const subscription = addNetworkStateListener((state) => {
      heard = true;
      note(state);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
}
