import PreferencesPopup from "@/src/components/PreferencesPopup";
import WeightScaleModal from "@/src/components/cart/WeightScaleModal";
import { CartProvider, useCart } from "@/src/context/CartContext";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { io } from "socket.io-client";

const WS_URL = "https://hanouty-api-docs-ahsv.onrender.com/walkout";

function CartWeightModalRenderer() {
  const { pendingWeightedProduct, setPendingWeightedProduct, confirmWeight, caddieSession } = useCart();
  return (
    <WeightScaleModal
      product={pendingWeightedProduct}
      idCaddie={caddieSession?.idCaddie ?? ""}
      onConfirm={confirmWeight}
      onClose={() => setPendingWeightedProduct(null)}
    />
  );
}

// Handles walkout.result navigation only — CV socket lives in CartContext
function WalkoutNavigator() {
  const router = useRouter();
  const { panierId, caddieSession } = useCart();

  useEffect(() => {
    if (!panierId && !caddieSession?.idCaddie) return;

    const socket = io(WS_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      console.log("[WS LAYOUT] Connected:", socket.id);
      if (caddieSession?.idCaddie) {
        socket.emit("walkout.subscribe", { idCaddie: caddieSession.idCaddie });
      }
    });

    socket.on("walkout.result", (data) => {
      console.log("[WS] walkout.result:", data);
      if (data.status !== "success") {
        console.warn("[WS] Walkout failed:", data.message);
        return;
      }
      router.replace({
        pathname: "/(cart)/checkout-success" as any,
        params: {
          idRecu: data.data?.idRecu,
          numRecu: data.data?.numRecu ?? "REC-" + Date.now(),
          total: String(data.data?.total ?? 0),
          savings: "0",
          date: data.emittedAt,
        },
      });
    });

    socket.on("connect_error", (err) => {
      console.warn("[WS LAYOUT] Connection error:", err.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [panierId, caddieSession?.idCaddie]);

  return null;
}

export default function CartLayout() {
  return (
    <CartProvider>
      <View style={{ flex: 1 }}>
        <PreferencesPopup />
        <WalkoutNavigator />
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
            options={{ presentation: "transparentModal" }}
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