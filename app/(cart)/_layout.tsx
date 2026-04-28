import PreferencesPopup from "@/src/components/PreferencesPopup";
import { CartProvider } from "@/src/context/CartContext";
import * as NavigationBar from "expo-navigation-bar";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { io } from "socket.io-client";

export default function CartLayout() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === "android") {
      NavigationBar.setPositionAsync("absolute");
      NavigationBar.setBackgroundColorAsync("#00000000");
      NavigationBar.setBehaviorAsync("overlay-swipe");
    }
    const socket = io("http://10.165.143.174:3000", {
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
    });

    socket.on("connect_error", (err) => {
      console.log("Socket error:", err.message);
    });

    socket.on("walkout.result", (data) => {
      console.log("Walkout detected from ESP32 for cart:", data.idCaddie);

      router.replace({
        pathname: "/checkout-success" as any,
        params: {
          idRecu: data.idRecu,
          numRecu: data.numRecu,
          total: String(data.prix_total),
          savings: String(data.savings),
          method: data.methodeDePaiement,
          date: data.dateR,
        },
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <CartProvider>
      <View style={{ flex: 1 }}>
        <PreferencesPopup />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="profile" options={{ presentation: "modal" }} />
          <Stack.Screen name="edit-profile" options={{ presentation: "modal" }} />
          <Stack.Screen name="coupons" options={{ presentation: "modal" }} />
          <Stack.Screen name="product/[id]" options={{ presentation: "modal" }} />
          <Stack.Screen name="scanner" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="allergen-settings" options={{ presentation: "modal" }} />
          <Stack.Screen name="checkout" options={{ presentation: "modal" }} />
          <Stack.Screen name="checkout-success" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
          <Stack.Screen name="receipt/[id]" options={{ presentation: "modal" }} />
        </Stack>
      </View>
    </CartProvider>
  );
}