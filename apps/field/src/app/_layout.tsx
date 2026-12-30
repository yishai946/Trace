import * as Sentry from '@sentry/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { ThemedStack } from '../components/ThemedStack';
// Importing the tracking module defines the background GPS task at load time, before any screen
// (expo-task-manager); `useOutboxSync` is the hook that sends what is queued.
import { useOutboxSync } from '../tracking';
import { useSignOutRetry } from '../auth/pendingSignOut';
import { applyDocumentDirection } from '../i18n/rtl';
import { useLeaveWhenRemoved } from '../navigation/useLeaveWhenRemoved';
import { useNotifications } from '../notifications';
import { usePhonePortrait } from '../orientation/usePhonePortrait';
import { initMonitoring } from '../monitoring';
import { createQueryClient } from '../queryClient';
import { useSession } from '../state/session';
import { ThemeProvider } from '../theme';

// Before anything renders, so errors from the first screen are caught. Does nothing without a Sentry DSN.
initMonitoring();

const queryClient = createQueryClient();

function RootLayout() {
  // Phones stay upright; a tablet turns (#727).
  usePhonePortrait();
  // Sends the track points, sightings and reports kept on the device when the connection or the session allows (UC-S01).
  useOutboxSync();
  // Ends on the server a sign-out made without a connection, so this phone stops getting the searcher's pushes (#1269).
  useSignOutRetry();
  // Registers the push token after sign-in and opens the screen a tapped notification names (UC-C14).
  useNotifications();
  // Removed from the mission while a report or sighting form is open: back to the map, which says so (UC-C18).
  useLeaveWhenRemoved();
  useEffect(() => {
    if (Platform.OS === 'web') applyDocumentDirection(document);
    // Reads the session saved on the device; the start screen waits for it (UC-F01).
    void useSession.getState().restore();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ThemedStack />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

// Sentry.wrap catches render errors and records navigation and touches as breadcrumbs.
export default Sentry.wrap(RootLayout);
