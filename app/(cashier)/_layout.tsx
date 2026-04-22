import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import React, { useEffect } from 'react';
import { LogBox } from 'react-native';

LogBox.ignoreLogs(['Unable to activate keep awake']);

const originalConsoleWarn = console.warn;
console.warn = (...args: any[]) => {
  if (args[0] && typeof args[0] === 'string' && args[0].includes('Unable to activate keep awake')) return;
  originalConsoleWarn(...args);
};

const originalConsoleError = console.error;
console.error = (...args: any[]) => {
  if (args[0] && typeof args[0] === 'string' && args[0].includes('Unable to activate keep awake')) return;
  originalConsoleError(...args);
};

export default function CashierLayout() {
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.DEFAULT);
    };
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan-client" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="scan-coupon" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="receipt" options={{ animation: 'fade' }} />
    </Stack>
  );
}
