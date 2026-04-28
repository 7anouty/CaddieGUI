import PreferencesPopup from "@/src/components/PreferencesPopup";
import { CartProvider } from "@/src/context/CartContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import * as NavigationBar from "expo-navigation-bar";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { io } from "socket.io-client";

const CART_ID = "cmoa8urxy000434wjtitwr3mj";
const WS_URL = "https://hanouty-api-docs-ahsv.onrender.com/walkout";

export default function CartLayout() {
  const router = useRouter();
  const { isTablet } = useDeviceType();

  useEffect(() => {
    // Redirection logic: If not a tablet and not an employee, reroute to mobile tabs
    if (!isTablet) {
      router.replace("/(tabs)" as any);
      return;
    }

    if (Platform.OS === "android") {
      NavigationBar.setPositionAsync("absolute");
      NavigationBar.setBackgroundColorAsync("#00000000");
      NavigationBar.setBehaviorAsync("overlay-swipe");
    }

    console.log("[WS] Initializing socket to:", WS_URL);

    const socket = io(WS_URL, {
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });

    socket.on("connect", () => {
      console.log("[WS] Connected — id:", socket.id);

      // ✅ Emit AFTER connection is established
      console.log("[WS] Subscribing to cart:", CART_ID);
      socket.emit("walkout.subscribe", { idCaddie: CART_ID });
    });

    socket.on("connect_error", (err) => {
      console.log("[WS] Connection error:", err.message);
    });

    socket.on("disconnect", (reason) => {
      console.log("[WS] Disconnected:", reason);
    });

    socket.on("reconnect_attempt", (attempt) => {
      console.log("[WS] Reconnect attempt #", attempt);
    });

    socket.on("reconnect_failed", () => {
      console.log("[WS] All reconnect attempts failed");
    });

    // Debug: log ALL incoming events
    socket.onAny((event, ...args) => {
      console.log("[WS] Event received:", event, JSON.stringify(args, null, 2));
    });

    socket.on("walkout.result", (data) => {
      console.log("[WS] walkout.result received:", JSON.stringify(data, null, 2));

      if (data.status !== "success") {
        console.warn("[WS] Walkout failed:", data.message);
        return;
      }

      // Log what we're extracting so you can spot nesting issues
      const params = {
        idRecu: data.data?.idRecu ?? data.idRecu,
        numRecu: data.data?.numRecu ?? data.numRecu,
        total: String(data.data?.prix_total ?? data.prix_total),
        savings: String(data.data?.savings ?? data.savings),
        method: data.data?.methodeDePaiement ?? data.methodeDePaiement,
        date: data.data?.dateR ?? data.dateR,
      };
      console.log("[WS] Navigating with params:", JSON.stringify(params, null, 2));

      router.replace({
        pathname: "/checkout-success" as any,
        params,
      });
    });

    return () => {
      console.log("[WS] Cleaning up socket");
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
          <Stack.Screen
            name="checkout-success"
            options={{ presentation: "fullScreenModal", gestureEnabled: false }}
          />
          <Stack.Screen name="receipt/[id]" options={{ presentation: "modal" }} />
        </Stack>
      </View>
    </CartProvider>
  );
}