import { loadAuthToken } from "@/src/api/client";
import WeightScaleModal from "@/src/components/cart/WeightScaleModal";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";
import { io } from "socket.io-client";

const WS_URL = "https://hanouty-api-docs-ahsv.onrender.com/walkout";

function CartWeightModalRenderer() {
  const {
    pendingWeightedProduct,
    setPendingWeightedProduct,
    confirmWeight,
    caddieSession,
  } = useCart();
  const { isTablet } = useDeviceType();
  const { theme } = useTheme();

  // ── PHONE: replace the live scale modal with a simple redirect message ──
  if (!isTablet && pendingWeightedProduct) {
    return (
      <Modal
        transparent
        visible
        animationType="fade"
        onRequestClose={() => setPendingWeightedProduct(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.6)",
            alignItems: "center",
            justifyContent: "center",
            padding: 32,
          }}
        >
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 28,
              overflow: "hidden",
              width: "100%",
              maxWidth: 400,
              shadowColor: "#000",
              shadowOpacity: 0.25,
              shadowRadius: 20,
              elevation: 16,
            }}
          >
            {/* Branded banner */}
            <View
              style={{
                backgroundColor: theme.brand,
                paddingVertical: 28,
                alignItems: "center",
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 22,
                  backgroundColor: "rgba(255,255,255,0.2)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons
                  name="scale-bathroom"
                  size={38}
                  color="#FFF"
                />
              </View>
              <Text
                style={{
                  color: "#FFF",
                  fontSize: 19,
                  fontWeight: "900",
                  letterSpacing: 0.3,
                  textAlign: "center",
                  paddingHorizontal: 20,
                }}
              >
                Article vendu au poids
              </Text>
            </View>

            {/* Body */}
            <View style={{ padding: 28, gap: 20 }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: 14,
                  alignItems: "flex-start",
                  backgroundColor: theme.brandSoft,
                  borderRadius: 18,
                  padding: 16,
                }}
              >
                <Feather
                  name="info"
                  size={20}
                  color={theme.brand}
                  style={{ marginTop: 2 }}
                />
                <Text
                  style={{
                    flex: 1,
                    color: theme.ink,
                    fontSize: 15,
                    fontWeight: "700",
                    lineHeight: 22,
                  }}
                >
                  Passez à la caisse — le caissier possède un capteur de poids
                  pour peser{" "}
                  <Text style={{ color: theme.brand }}>
                    {pendingWeightedProduct.name}
                  </Text>
                  .
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setPendingWeightedProduct(null)}
                style={{
                  backgroundColor: theme.brand,
                  borderRadius: 16,
                  paddingVertical: 16,
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <Text
                  style={{ color: "#FFF", fontWeight: "900", fontSize: 16 }}
                >
                  Compris
                </Text>
                <Feather name="check" size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ── TABLET: full live weight scale modal ──
  return (
    <WeightScaleModal
      product={pendingWeightedProduct}
      idCaddie="cmoa8urxy000434wjtitwr3mj"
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
    if (!panierId) return;

    // ✅ Load token before creating socket
    loadAuthToken().then((token) => {
      if (!token) {
        console.error("[WS LAYOUT] No auth token available");
        return;
      }

      console.log("[WS LAYOUT] Creating socket with auth token");
      const socket = io(WS_URL, {
        transports: ["websocket", "polling"],
        auth: {
          token, // ✅ ADD THIS
        },
      });

      const subscribeRooms = () => {
        console.log("[WS LAYOUT] Connected:", socket.id);
        const effectiveIdCaddie = caddieSession?.idCaddie ?? "cmoa8urxy000434wjtitwr3mj";
        socket.emit("walkout.subscribe", { idCaddie: effectiveIdCaddie });
        console.log("[WS LAYOUT] Subscribed to walkout room for caddie:", effectiveIdCaddie);
        if (panierId) {
          socket.emit("checkout.subscribe", { idPanier: panierId });
        }
      };

      // "connect" fires on initial connection AND every reconnection in Socket.IO v4
      socket.on("connect", subscribeRooms);

      socket.on("walkout.result", (data) => {
        console.log("[WS] walkout.result:", data);
        if (data.status !== "success") {
          console.warn("[WS] Walkout failed:", data.message);
          return;
        }
        const paidTotal = data.data?.total ?? 0;
        const discountPercent = data.data?.discountApplied ?? 0;
        const savings =
          discountPercent > 0
            ? (paidTotal * discountPercent) / (100 - discountPercent)
            : 0;
        router.replace({
          pathname: "/(cart)/checkout-success" as any,
          params: {
            idRecu: data.data?.idRecu,
            numRecu: data.data?.numRecu ?? "REC-" + Date.now(),
            total: String(paidTotal),
            savings: String(Math.round(savings)),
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
    });
  }, [panierId, caddieSession?.idCaddie]);

  return null;
}

export default function CartLayout() {
  return (
    <View style={{ flex: 1 }}>
      <WalkoutNavigator />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen
          name="profile"
          options={{ presentation: "transparentModal" }}
        />
        <Stack.Screen
          name="edit-profile"
          options={{ presentation: "transparentModal" }}
        />
        <Stack.Screen
          name="coupons"
          options={{ presentation: "transparentModal" }}
        />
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
        <Stack.Screen name="receipt/[id]" options={{ presentation: "modal" }} />
      </Stack>
      <CartWeightModalRenderer />
    </View>
  );
}