import PreferencesPopup from "@/src/components/PreferencesPopup";
import WeightScaleModal from "@/src/components/cart/WeightScaleModal";
import { CartProvider, useCart } from "@/src/context/CartContext";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";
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

function WalkoutNavigator() {
  const router = useRouter();
  const { panierId, caddieSession, manualMode } = useCart();
  const [walkoutAlert, setWalkoutAlert] = useState(false);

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

      // Manual mode: client added items manually → block auto-checkout, show alert
      if (manualMode) {
        setWalkoutAlert(true);
        return;
      }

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
  }, [panierId, caddieSession?.idCaddie, manualMode]);

  if (!walkoutAlert) return null;

  return (
    <Modal transparent visible animationType="fade">
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.65)",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}
      >
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 28,
            overflow: "hidden",
            width: "100%",
            maxWidth: 420,
            shadowColor: "#000",
            shadowOpacity: 0.3,
            shadowRadius: 24,
            elevation: 20,
          }}
        >
          {/* Red banner */}
          <View
            style={{
              backgroundColor: "#DC2626",
              paddingVertical: 28,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 44 }}>🛒</Text>
            <Text
              style={{
                color: "#fff",
                fontSize: 20,
                fontWeight: "900",
                letterSpacing: 0.3,
                textAlign: "center",
                paddingHorizontal: 16,
              }}
            >
              Veuillez passer à la caisse
            </Text>
          </View>

          {/* Body */}
          <View style={{ padding: 28, gap: 16 }}>
            <Text
              style={{
                color: "#374151",
                fontSize: 15,
                fontWeight: "600",
                textAlign: "center",
                lineHeight: 22,
              }}
            >
              Des articles ont été ajoutés manuellement à votre panier. Merci de vous rendre à la caisse pour finaliser votre achat.
            </Text>

            <TouchableOpacity
              onPress={() => setWalkoutAlert(false)}
              style={{
                backgroundColor: "#DC2626",
                borderRadius: 16,
                paddingVertical: 16,
                alignItems: "center",
                marginTop: 4,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>
                Compris
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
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
          <Stack.Screen name="edit-profile" options={{ presentation: "transparentModal" }} />
          <Stack.Screen name="coupons" options={{ presentation: "transparentModal" }} />
          <Stack.Screen name="product/[id]" options={{ presentation: "transparentModal" }} />
          <Stack.Screen name="scanner" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="allergen-settings" options={{ presentation: "modal" }} />
          <Stack.Screen name="checkout" options={{ presentation: "modal" }} />
          <Stack.Screen name="checkout-success" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
          <Stack.Screen name="receipt/[id]" options={{ presentation: "modal" }} />
        </Stack>
        <CartWeightModalRenderer />
      </View>
    </CartProvider>
  );
}