import "@/globals.css";
import { loadAuthToken, setAuthToken } from "@/src/api/client";
import { Skeleton } from "@/src/components/SkeletonLoader";
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { CartProvider } from "@/src/context/CartContext";
import { LoyaltyProvider } from "@/src/context/LoyaltyContext";
import { ThemeProvider, useTheme } from "@/src/context/ThemeContext";
import { UserProvider } from "@/src/context/UserContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { useOrientationLock } from "@/src/hooks/useOrientationLock";
import "@/src/i18n";
import * as NavigationBar from "expo-navigation-bar";
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Platform, View } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

if (Platform.OS === "android") {
  NavigationBar.setPositionAsync("absolute").then(() => {
    NavigationBar.setBackgroundColorAsync("#00000000");
    NavigationBar.setBehaviorAsync("overlay-swipe");
  });
}

// ── Full-screen skeleton shown while auth token is being restored ─────────────
function AuthLoadingSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.screen, paddingTop: 60, paddingHorizontal: 20, gap: 20 }}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <Skeleton width={120} height={28} borderRadius={10} />
        <Skeleton width={44} height={44} borderRadius={22} />
      </View>

      {/* Hero card */}
      <Skeleton width="100%" height={140} borderRadius={24} />

      {/* Section label */}
      <Skeleton width={160} height={18} borderRadius={8} />

      {/* Carousel row */}
      <View style={{ flexDirection: "row", gap: 14 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ gap: 8 }}>
            <Skeleton width={140} height={110} borderRadius={20} />
            <Skeleton width={100} height={12} borderRadius={6} />
            <Skeleton width={60} height={12} borderRadius={6} />
          </View>
        ))}
      </View>

      {/* Section label */}
      <Skeleton width={140} height={18} borderRadius={8} />

      {/* List rows */}
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 16, backgroundColor: theme.card }}>
          <Skeleton width={52} height={52} borderRadius={14} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="70%" height={13} borderRadius={6} />
            <Skeleton width="45%" height={11} borderRadius={5} />
          </View>
          <Skeleton width={64} height={18} borderRadius={8} />
        </View>
      ))}
    </View>
  );
}

// ── Auth gate: decides what to render based on auth state ────────────────────
function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingSkeleton />;
  }

  return <>{children}</>;
}

// ── Inner providers (need AuthContext already mounted above) ──────────────────
function AppProviders({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, userId, role } = useAuth();
  const { isTablet } = useDeviceType();
  const router = useRouter();

  useEffect(() => {
    const initAuth = async () => {
      const token = await loadAuthToken();
      if (token) setAuthToken(token);
    };
    initAuth();
  }, []);

  // Handle notification taps — navigate to the offre
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const offreId = response.notification.request.content.data?.offreId;
        if (offreId) {
          router.push('/(tabs)/offre' as any);
        } else {
          router.push('/(tabs)/offre' as any);
        }
      }
    );
    return () => subscription.remove();
  }, []);

  return (
    <ThemeProvider>
      <UserProvider isAuthenticated={isAuthenticated} userId={userId} role={role} isTablet={isTablet}>
        <LoyaltyProvider isAuthenticated={isAuthenticated} clientPoints={0}>
          <CartProvider>
            <AuthGate>{children}</AuthGate>
          </CartProvider>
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
          <Stack.Screen name="edit-profile" options={{ headerShown: false, presentation: "modal" }} />
        </Stack>
      </AppProviders>
    </AuthProvider>
  );
}