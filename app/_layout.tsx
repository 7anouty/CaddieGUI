import "@/globals.css";
import "@/src/i18n";
import { AuthProvider, useAuthContext } from "@/src/context/AuthContext";
import { UserProvider } from "@/src/context/UserContext";
import { LoyaltyProvider } from "@/src/context/LoyaltyContext";
import { CartProvider } from "@/src/context/CartContext";
import { ThemeProvider } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { useOrientationLock } from "@/src/hooks/useOrientationLock";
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
  const { isAuthenticated, isOfflineDemo, userId, role } = useAuthContext();
  const { isTablet } = useDeviceType();



  return (
    <ThemeProvider>
      <UserProvider
        isAuthenticated={isAuthenticated}
        isOfflineDemo={isOfflineDemo}
        userId={userId}
        role={role}
        isTablet={isTablet}
      >
        <LoyaltyProvider
          isAuthenticated={isAuthenticated}
          isOfflineDemo={isOfflineDemo}
          clientPoints={0}
        >
          <CartProvider>{children}</CartProvider>
        </LoyaltyProvider>
      </UserProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  useOrientationLock();
  const { isTablet } = useDeviceType();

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
          <Stack.Screen
            name="coupons"
            options={{ headerShown: false, presentation: "modal" }}
          />
        </Stack>
      </AppProviders>
    </AuthProvider>
  );
}
