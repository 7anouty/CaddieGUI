import PreferencesPopup from "@/src/components/PreferencesPopup";
import WeightScaleModal from "@/src/components/cart/WeightScaleModal";
import { CartProvider, useCart } from "@/src/context/CartContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { io } from "socket.io-client";

const CART_ID = "cmoa8urxy000434wjtitwr3mj";
const WS_URL = "https://hanouty-api-docs-ahsv.onrender.com/walkout";

function CartWeightModalRenderer() {
  const { pendingWeightedProduct, setPendingWeightedProduct, confirmWeight, caddieSession } = useCart();
  return (
    <WeightScaleModal
      product={pendingWeightedProduct}
      idCaddie={caddieSession?.idCaddie ?? CART_ID}
      onConfirm={confirmWeight}
      onClose={() => setPendingWeightedProduct(null)}
    />
  );
}

export default function CartLayout() {
  const router = useRouter();
  const { isTablet } = useDeviceType();

  useEffect(() => {
    console.log("[WS TEST] starting...");

    const socket = io("https://hanouty-api-docs-ahsv.onrender.com/walkout", {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      console.log("[WS TEST] CONNECTED", socket.id);

      socket.emit("walkout.subscribe", {
        idCaddie: "cmoa8urxy000434wjtitwr3mj",
      });
    });

    socket.onAny((event, ...args) => {
      console.log("[WS TEST] EVENT:", event, args);
    });

    socket.on("connect_error", (err) => {
      console.log("[WS TEST] ERROR:", err.message);
    });

    socket.on("walkout.result", (data) => {
      console.log("[WS] RESULT:", data);

      if (data.status !== "success") {
        console.warn("[WS] Walkout failed:", data.message);
        return;
      }

      const params = {
        idRecu: data.data?.idRecu,
        numRecu: data.data?.numRecu ?? "REC-" + Date.now(),
        total: String(data.data?.total ?? 0),
        savings: "0",
        date: data.emittedAt,
      };

      console.log("[WS] Navigating with:", params);

      router.replace({
        pathname: "/(cart)/checkout-success" as any,
        params,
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
          <Stack.Screen name="profile" options={{ presentation: "transparentModal" }} />
          <Stack.Screen
            name="edit-profile"
            options={{ presentation: "transparentModal" }}
          />
          <Stack.Screen name="coupons" options={{ presentation: "transparentModal" }} />
          <Stack.Screen
            name="product/[id]"
            options={{
              presentation: "transparentModal"
            }}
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
        <CartWeightModalRenderer />
      </View>
    </CartProvider>
  );
}
