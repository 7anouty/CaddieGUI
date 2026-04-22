import PreferencesPopup from "@/src/components/PreferencesPopup";
import { CartProvider } from "@/src/context/CartContext";
import * as NavigationBar from "expo-navigation-bar";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";

export default function CartLayout() {
  useEffect(() => {
    if (Platform.OS === "android") {
      NavigationBar.setPositionAsync("absolute");
      NavigationBar.setBackgroundColorAsync("#00000000");
      NavigationBar.setBehaviorAsync("overlay-swipe");
      //setVisibilityAsync('hidden')
    }
  }, []);
  return (
    <CartProvider>
      <View style={{ flex: 1 }}>
        <PreferencesPopup />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="profile" options={{ presentation: "modal" }} />
          <Stack.Screen
            name="edit-profile"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen name="coupons" options={{ presentation: "modal" }} />
          <Stack.Screen
            name="product/[id]"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen
            name="scanner"
            options={{ presentation: "fullScreenModal" }}
          />
          <Stack.Screen
            name="allergen-settings"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen name="checkout" options={{ presentation: "modal" }} />
          <Stack.Screen
            name="checkout-success"
            options={{ presentation: "fullScreenModal", gestureEnabled: false }}
          />
          <Stack.Screen
            name="receipt/[id]"
            options={{ presentation: "modal" }}
          />
        </Stack>
      </View>
    </CartProvider>
  );
}
