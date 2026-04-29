import { recommandationsApi } from "@/src/api/recommandations";
import Header from "@/src/components/Header";
import HeroCard from "@/src/components/HeroCard";
import OffersBanner from "@/src/components/OffersBanner";
import { SkeletonCarousel, SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { usePurchaseHistory } from "@/src/hooks/usePurchaseHistory";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

// Corner bracket decoration for QR code frame
function QRCornerBrackets({ size, color }: { size: number; color: string }) {
  const arm = 20;
  const thickness = 3;
  const style = { position: "absolute" as const, width: arm, height: arm };
  return (
    <>
      <View
        style={{
          ...style,
          top: 0,
          left: 0,
          borderTopWidth: thickness,
          borderLeftWidth: thickness,
          borderColor: color,
          borderTopLeftRadius: 4,
        }}
      />
      <View
        style={{
          ...style,
          top: 0,
          right: 0,
          borderTopWidth: thickness,
          borderRightWidth: thickness,
          borderColor: color,
          borderTopRightRadius: 4,
        }}
      />
      <View
        style={{
          ...style,
          bottom: 0,
          left: 0,
          borderBottomWidth: thickness,
          borderLeftWidth: thickness,
          borderColor: color,
          borderBottomLeftRadius: 4,
        }}
      />
      <View
        style={{
          ...style,
          bottom: 0,
          right: 0,
          borderBottomWidth: thickness,
          borderRightWidth: thickness,
          borderColor: color,
          borderBottomRightRadius: 4,
        }}
      />
    </>
  );
}

// ── Recommendation product card ──────────────────────────────────────────────

function RecommendationCard({
  product,
  onPress,
  onAddToCart,
  theme,
}: {
  product: Product;
  onPress: () => void;
  onAddToCart: () => void;
  theme: any;
}) {
  return (
    <TextureOverlay
      style={{
        width: 160,
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 8,
        shadowColor: theme.brand,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.04,
        shadowRadius: 15,
        borderWidth: 1,
        borderColor: theme.border,
        marginRight: 16,
      }}
    >
      <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
        <View
          style={{
            height: 110,
            backgroundColor: theme.brandSoft,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather
            name={
              typeof product.icon === "string" ? (product.icon as any) : "package"
            }
            size={42}
            color={theme.brand}
          />
        </View>
        <View style={{ padding: 10 }}>
          <Text
            style={{ color: theme.ink, fontSize: 12, fontWeight: "700" }}
            numberOfLines={1}
          >
            {product.name}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 6,
            }}
          >
            <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "900" }}>
              {product.price} DA
            </Text>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onAddToCart();
              }}
              style={{
                backgroundColor: theme.brand,
                width: 26,
                height: 26,
                borderRadius: 8,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="plus" size={14} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </TextureOverlay>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { client, isAuthenticated, points: displayPoints } = useAuth();
  const { addToCart } = useCart();
  const { theme, isDark } = useTheme();
  const { purchases, isLoading: historyLoading } = usePurchaseHistory();

  const displayUser = client;
  const iconBg = theme.brandSoft;

  // QR payload with rotating timestamp for security
  const [qrTimestamp, setQrTimestamp] = useState(() => Date.now());
  const qrPayload = client?.idUtilisateur
    ? JSON.stringify({
      userId: client.idUtilisateur,
      type: "7anouti-auth",
      ts: qrTimestamp,
    })
    : "";

  const refreshQr = useCallback(() => {
    setQrTimestamp(Date.now());
  }, []);

  // Frequently bought together
  const [recProducts, setRecProducts] = useState<Product[]>([]);
  const [recLoading, setRecLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setRecLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const recs = await recommandationsApi.getMine();
        const recsArray = Array.isArray(recs) ? recs : [];
        if (recsArray.length === 0) {
          setRecLoading(false);
          return;
        }

        // Fetch products for the first recommendation
        const products = await recommandationsApi.listProducts(
          recsArray[0].idRecommandation ?? recsArray[0].id,
        );
        if (!cancelled) {
          const mapped = (Array.isArray(products) ? products : []).map(
            (p: any) => mapBackendProduct(p.produit ?? p),
          );
          setRecProducts(mapped);

          // Mark as consulted
          const recId = recsArray[0].idRecommandation ?? recsArray[0].id;
          if (recId) recommandationsApi.markConsulted(recId).catch(() => { });
        }
      } catch {
        // Recommendations are optional -- graceful degradation
      } finally {
        if (!cancelled) setRecLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // ── Recent purchases from real API ──────────────────────────────────────
  const recentPurchases = purchases.slice(0, 3);

  const handleBarcodeScanned = async (barcode: string) => {
    setShowScanner(false);
    try {
      const res = await productsApi.getByBarcode(barcode);
      if (res) {
        const p = mapBackendProduct(res);
        router.push(`/(cart)/product/${p.id}` as any);
      } else {
        showToast("Produit non trouvé", barcode);
      }
    } catch {
      showToast("Erreur", "Impossible de trouver ce produit");
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top"]}
    >
      <StatusBar />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        <Header title="ACCUEIL" />
        <OffersBanner />

        <HeroCard points={displayPoints} />

        {/* ── Recommendations Carousel ── */}
        {(recLoading || recProducts.length > 0) && (
          <View style={{ marginTop: 20 }}>
            <View
              style={{
                marginHorizontal: 16,
                marginBottom: 12,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}
              >
                Recommande pour vous
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: theme.brandSoft,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 10,
                }}
              >
                <Feather name="star" size={10} color={theme.brand} />
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  Pour vous
                </Text>
              </View>
            </View>

            {recLoading ? (
              <SkeletonCarousel count={3} cardWidth={140} />
            ) : (
              <FlatList
                data={recProducts}
                keyExtractor={(item) => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16 }}
                renderItem={({ item }) => (
                  <RecommendationCard
                    product={item}
                    theme={theme}
                    onPress={() =>
                      router.push(`/(cart)/product/${item.id}` as any)
                    }
                    onAddToCart={() => {
                      addToCart(item);
                      showToast("Ajoute au panier", item.name);
                    }}
                  />
                )}
              />
            )}
          </View>
        )}

        {/* ── QR Code Card ── */}
        <TextureOverlay
          style={{
            backgroundColor: theme.card,
            borderRadius: 32,
            padding: 32,
            shadowColor: theme.brand,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.05,
            shadowRadius: 25,
            borderWidth: 1,
            borderColor: theme.border,
            alignItems: "center",
            marginHorizontal: 16,
            marginTop: 24,
          }}
        >
          <Text
            style={{
              color: theme.ink,
              fontSize: 15,
              fontWeight: "800",
              marginBottom: 4,
            }}
          >
            Connexion Rapide
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: 12,
              textAlign: "center",
              lineHeight: 18,
              paddingHorizontal: 16,
              marginBottom: 8,
            }}
          >
            Scannez ce code sur le caddie pour se connecter automatiquement.
          </Text>

          {/* QR code with corner bracket frame */}
          <View style={{ position: "relative", padding: 16 }}>
            <QRCornerBrackets size={175 + 24} color={theme.brand} />
            <View
              style={{
                padding: 12,
                backgroundColor: "#FFFFFF",
                borderRadius: 14,
              }}
            >
              {isAuthenticated && qrPayload ? (
                <QRCode
                  value={qrPayload}
                  size={175}
                  backgroundColor="white"
                  color="#0A0A0A"
                />
              ) : (
                <View
                  style={{
                    width: 175,
                    height: 175,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#F3F4F6",
                    borderRadius: 8,
                  }}
                >
                  <Feather name="lock" size={32} color={theme.muted} />
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 11,
                      marginTop: 8,
                      textAlign: "center",
                    }}
                  >
                    Connectez-vous pour{"\n"}afficher le QR
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* client ID badge + refresh button */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginTop: 4,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: iconBg,
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 20,
              }}
            >
              <Feather name="hash" size={12} color={theme.brand} />
              <Text
                style={{
                  color: theme.brand,
                  fontSize: 11,
                  fontFamily:
                    Platform.OS === "ios" ? "Courier New" : "monospace",
                  letterSpacing: 0.5,
                }}
              >
                {displayUser?.idUtilisateur ?? "---"}
              </Text>
            </View>

            {isAuthenticated && (
              <TouchableOpacity
                onPress={refreshQr}
                activeOpacity={0.7}
                style={{
                  backgroundColor: iconBg,
                  borderRadius: 20,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Feather name="refresh-cw" size={12} color={theme.brand} />
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  Rafraichir
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </TextureOverlay>

        {/* ── Dernieres courses ── */}
        <View
          style={{
            marginHorizontal: 16,
            marginTop: 20,
            marginBottom: 10,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}>
            Dernieres courses
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/historique" as any)}
          >
            <Text
              style={{ color: theme.brand, fontSize: 14, fontWeight: "700" }}
            >
              Voir tout
            </Text>
          </TouchableOpacity>
        </View>

        {historyLoading ? (
          <View style={{ paddingHorizontal: 16 }}>
            {[1, 2].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </View>
        ) : recentPurchases.length === 0 ? (
          <View
            style={{
              marginHorizontal: 16,
              backgroundColor: theme.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: theme.border,
              padding: 24,
              alignItems: "center",
            }}
          >
            <Feather name="shopping-bag" size={32} color={theme.muted} />
            <Text
              style={{
                color: theme.muted,
                fontSize: 13,
                marginTop: 8,
                textAlign: "center",
              }}
            >
              Aucun achat recent.{"\n"}Scannez des produits pour commencer !
            </Text>
          </View>
        ) : (
          recentPurchases.map((h) => (
            <View
              key={h.idPanier}
              style={{
                marginHorizontal: 16,
                marginBottom: 10,
                backgroundColor: theme.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    backgroundColor: iconBg,
                    borderRadius: 10,
                    padding: 8,
                  }}
                >
                  <Feather name="shopping-bag" size={18} color={theme.brand} />
                </View>
                <View>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 13,
                      fontWeight: "700",
                    }}
                  >
                    {h.numRecu.slice(-8).toUpperCase()}
                  </Text>
                  <Text
                    style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}
                  >
                    {h.date.toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {h.itemCount} article{h.itemCount > 1 ? "s" : ""}
                  </Text>
                </View>
              </View>
              <Text
                style={{ color: theme.brand, fontSize: 14, fontWeight: "900" }}
              >
                {Math.round(h.total).toLocaleString("fr-FR")} DA
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={showScanner}
        animationType="slide"
        onRequestClose={() => setShowScanner(false)}
      >
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          <BarcodeScanner
            isActive={showScanner}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <TouchableOpacity
            onPress={() => setShowScanner(false)}
            style={{
              position: "absolute",
              top: 50,
              right: 20,
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(0,0,0,0.5)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="x" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
      </Modal>
    </SafeAreaView>
  );
}