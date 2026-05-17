import "@/globals.css";
import { loadAuthToken, setAuthToken } from "@/src/api/client";
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { CartProvider } from "@/src/context/CartContext";
import { LoyaltyProvider } from "@/src/context/LoyaltyContext";
import { ThemeProvider } from "@/src/context/ThemeContext";
import { UserProvider } from "@/src/context/UserContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { useOrientationLock } from "@/src/hooks/useOrientationLock";
import "@/src/i18n";
import * as NavigationBar from "expo-navigation-bar";
import { Stack } from "expo-router";
import React, { useEffect } from "react";
import { Platform } from "react-native";
if (Platform.OS === "android") {
  NavigationBar.setPositionAsync("absolute").then(() => {
    NavigationBar.setBackgroundColorAsync("#00000000");
    NavigationBar.setBehaviorAsync("overlay-swipe");
  });
}

// Inner component that can access AuthContext
function AppProviders({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, userId, role } = useAuth();
  const { isTablet } = useDeviceType();

  useEffect(() => {
    const initAuth = async () => {
      const token = await loadAuthToken();

      if (token) {
        setAuthToken(token);
      }
    };

    initAuth();
  }, []);

  return (
    <ThemeProvider>
      <UserProvider
        isAuthenticated={isAuthenticated}
        userId={userId}
        role={role}
        isTablet={isTablet}
      >
        <LoyaltyProvider isAuthenticated={isAuthenticated} clientPoints={0}>
          <CartProvider>{children}</CartProvider>
        </LoyaltyProvider>
      </UserProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const { isTablet } = useDeviceType();
  useOrientationLock(isTablet);

  useEffect(() => {
    if (Platform.OS === "android") {
      const apply = async () => {
        await NavigationBar.setPositionAsync("absolute");
        await NavigationBar.setBackgroundColorAsync("#00000000");
        await NavigationBar.setBehaviorAsync("overlay-swipe");
        await NavigationBar.setVisibilityAsync("hidden");
      };
      apply();
    }
  }, []);
  return (
    <AuthProvider isTablet={isTablet}>
      <AppProviders>
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(cart)" options={{ headerShown: false }} />
          <Stack.Screen name="(cashier)" options={{ headerShown: false }} />
          <Stack.Screen
            name="edit-profile"
            options={{ headerShown: false, presentation: "modal" }}
          />
        </Stack>
      </AppProviders>
    </AuthProvider>
  );
}