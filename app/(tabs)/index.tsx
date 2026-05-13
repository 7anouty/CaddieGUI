import { offresApi } from "@/src/api/offres";
import { Product, mapBackendProduct, productsApi } from "@/src/api/products";
import { recommandationsApi } from "@/src/api/recommandations";
import Header from "@/src/components/Header";
import HeroCard from "@/src/components/HeroCard";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import { SkeletonCarousel, SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { usePurchaseHistory } from "@/src/hooks/usePurchaseHistory";
import { useShoppingLists } from "@/src/hooks/useShoppingLists";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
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
          {product.image ? (
            <Image
              source={{ uri: product.image }}
              style={{ width: "80%", height: "80%" }}
              resizeMode="contain"
            />
          ) : (
            <Feather
              name={
                typeof product.icon === "string" ? (product.icon as any) : "package"
              }
              size={42}
              color={theme.brand}
            />
          )}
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

  // ── Search ──────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    productsApi.getAll().then((data) => {
      const mapped = (Array.isArray(data) ? data : []).map((p: any) => mapBackendProduct(p));
      setAllProducts(mapped);
    }).catch(() => { });
  }, []);

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    return allProducts.filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase())
    ).slice(0, 8);
  }, [search, allProducts]);

  // ── Offres ──────────────────────────────────────────────────────────────
  const [offres, setOffres] = useState<any[]>([]);
  useEffect(() => {
    offresApi.getAll().then((res: any) => {
      setOffres(Array.isArray(res) ? res.slice(0, 3) : (res?.data ?? []).slice(0, 3));
    }).catch(() => { });
  }, []);

  // ── Shopping Lists ───────────────────────────────────────────────────────
  const { lists, createList } = useShoppingLists();
  const [showNewList, setShowNewList] = useState(false);
  const [newListName, setNewListName] = useState("");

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
        <HeroCard points={displayPoints} />

        {/* ── Search Bar ── */}
        <View style={{ marginHorizontal: 16, marginTop: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: Platform.OS === "ios" ? 14 : 8, borderWidth: 1, borderColor: theme.border, gap: 10 }}>
            <Feather name="search" size={18} color={theme.muted} />
            <TextInput
              placeholder="Chercher un produit..."
              placeholderTextColor={theme.muted}
              value={search}
              onChangeText={setSearch}
              style={{ flex: 1, color: theme.ink, fontSize: 15, fontWeight: "600" }}
              returnKeyType="search"
              onSubmitEditing={Keyboard.dismiss}
            />
            {search.length > 0 ? (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Feather name="x-circle" size={18} color={theme.muted} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setShowScanner(true)} style={{ backgroundColor: theme.brandSoft, padding: 6, borderRadius: 10 }}>
                <Feather name="maximize" size={16} color={theme.brand} />
              </TouchableOpacity>
            )}
          </View>

          {/* Search results dropdown */}
          {searchResults.length > 0 && (
            <View style={{ backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, marginTop: 4, overflow: "hidden" }}>
              {searchResults.map((p, idx) => (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => { setSearch(""); router.push(`/(cart)/product/${p.id}` as any); }}
                  style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: idx < searchResults.length - 1 ? 1 : 0, borderBottomColor: theme.border, gap: 12 }}
                >
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
                    <Feather name="package" size={16} color={theme.brand} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>{p.unit}</Text>
                  </View>
                  <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "900" }}>{p.price} DA</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* ── Offres du moment ── */}
        {offres.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={{ marginHorizontal: 16, marginBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Feather name="tag" size={14} color={theme.brand} />
                <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}>Offres du moment</Text>
              </View>
              <TouchableOpacity onPress={() => router.push("/(tabs)/offre" as any)}>
                <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "700" }}>Voir tout</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {offres.map((offre) => (
                <TouchableOpacity
                  key={offre.idOffre ?? offre.id}
                  onPress={() => router.push("/(tabs)/offre" as any)}
                  activeOpacity={0.85}
                  style={{ backgroundColor: theme.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: theme.border, width: 200, gap: 8 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <View style={{ backgroundColor: theme.brandSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                      <Text style={{ color: theme.brand, fontSize: 12, fontWeight: "900" }}>-{offre.pourcentageReduction}%</Text>
                    </View>
                    <Feather name="tag" size={14} color={theme.muted} />
                  </View>
                  <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }} numberOfLines={1}>{offre.titre}</Text>
                  {offre.description && (
                    <Text style={{ color: theme.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={2}>{offre.description}</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Mes Listes ── */}
        <View style={{ marginHorizontal: 16, marginTop: 24 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Feather name="clipboard" size={14} color={theme.brand} />
              <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}>Mes listes</Text>
            </View>
            <TouchableOpacity onPress={() => router.push("/(tabs)/listes" as any)}>
              <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "700" }}>Gérer</Text>
            </TouchableOpacity>
          </View>

          {lists.length === 0 ? (
            <TouchableOpacity
              onPress={() => setShowNewList(true)}
              style={{ backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, borderStyle: "dashed", padding: 20, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 10 }}
              activeOpacity={0.8}
            >
              <Feather name="plus" size={18} color={theme.brand} />
              <Text style={{ color: theme.brand, fontSize: 14, fontWeight: "800" }}>Créer une liste de courses</Text>
            </TouchableOpacity>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
              {/* Create new list chip */}
              <TouchableOpacity
                onPress={() => setShowNewList(true)}
                style={{ backgroundColor: theme.brandSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: theme.brand + "40", flexDirection: "row", alignItems: "center", gap: 6, marginRight: 10 }}
              >
                <Feather name="plus" size={14} color={theme.brand} />
                <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "800" }}>Nouvelle</Text>
              </TouchableOpacity>

              {lists.slice(0, 5).map((l) => {
                const checkedCount = l.items.filter((i: any) => i.checked).length;
                return (
                  <TouchableOpacity
                    key={l.idList}
                    onPress={() => router.push("/(tabs)/listes" as any)}
                    style={{ backgroundColor: theme.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: theme.border, marginRight: 10, minWidth: 130 }}
                  >
                    <Text style={{ color: theme.ink, fontSize: 13, fontWeight: "800" }} numberOfLines={1}>{l.name}</Text>
                    <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>
                      {l.items.length} article{l.items.length !== 1 ? "s" : ""}
                      {l.items.length > 0 ? ` · ${checkedCount}/${l.items.length}` : ""}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* New list quick-create modal */}
        <Modal visible={showNewList} transparent animationType="fade" onRequestClose={() => setShowNewList(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 24 }}>
            <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 24, gap: 16 }}>
              <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}>Nouvelle liste</Text>
              <TextInput
                value={newListName}
                onChangeText={setNewListName}
                placeholder="Ex: Courses du weekend..."
                placeholderTextColor={theme.muted}
                autoFocus
                style={{ backgroundColor: theme.screen, borderRadius: 14, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 16, paddingVertical: 12, color: theme.ink, fontSize: 15, fontWeight: "600" }}
              />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={() => { setShowNewList(false); setNewListName(""); }} style={{ flex: 1, borderRadius: 14, borderWidth: 1, borderColor: theme.border, paddingVertical: 14, alignItems: "center" }}>
                  <Text style={{ color: theme.muted, fontWeight: "700" }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={async () => {
                    if (!newListName.trim()) return;
                    try {
                      await createList(newListName.trim());
                      showToast("Liste créée", newListName.trim());
                    } catch { Alert.alert("Erreur", "Impossible de créer la liste."); }
                    setShowNewList(false);
                    setNewListName("");
                  }}
                  disabled={!newListName.trim()}
                  style={{ flex: 1, borderRadius: 14, backgroundColor: newListName.trim() ? theme.brand : theme.border, paddingVertical: 14, alignItems: "center" }}
                >
                  <Text style={{ color: "#FFF", fontWeight: "800" }}>Créer</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/recommandations" as any)}
              >
                <Text
                  style={{ color: theme.brand, fontSize: 14, fontWeight: "700" }}
                >
                  Voir tout
                </Text>
              </TouchableOpacity>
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