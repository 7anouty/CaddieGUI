import { offresApi } from "@/src/api/offres";
import { Product, mapBackendProduct, productsApi } from "@/src/api/products";
import Header from "@/src/components/Header";
import HeroCard from "@/src/components/HeroCard";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import { Skeleton, SkeletonCarousel, SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { usePurchaseHistory } from "@/src/hooks/usePurchaseHistory";
import { useShoppingLists } from "@/src/hooks/useShoppingLists";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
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

// ── Full-screen skeleton for (tabs)/index while auth restores ────────────────
function HomeSkeletonScreen() {
  const { theme } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Skeleton width={110} height={22} borderRadius={8} />
          <Skeleton width={40} height={40} borderRadius={20} />
        </View>

        {/* Hero card */}
        <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
          <Skeleton width="100%" height={150} borderRadius={28} />
        </View>

        {/* Section title */}
        <View style={{ paddingHorizontal: 20, marginBottom: 14 }}>
          <Skeleton width={180} height={18} borderRadius={8} />
        </View>

        {/* Carousel */}
        <View style={{ paddingLeft: 20, flexDirection: "row", gap: 14, marginBottom: 28 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ gap: 10 }}>
              <Skeleton width={140} height={110} borderRadius={20} />
              <Skeleton width={100} height={12} borderRadius={6} />
              <Skeleton width={60} height={12} borderRadius={6} />
              <Skeleton width={80} height={28} borderRadius={10} />
            </View>
          ))}
        </View>

        {/* Section title */}
        <View style={{ paddingHorizontal: 20, marginBottom: 14 }}>
          <Skeleton width={150} height={18} borderRadius={8} />
        </View>

        {/* List rows */}
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 18, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
              <Skeleton width={52} height={52} borderRadius={14} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="65%" height={13} borderRadius={6} />
                <Skeleton width="40%" height={11} borderRadius={5} />
              </View>
              <Skeleton width={64} height={18} borderRadius={8} />
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { client, isAuthenticated, isLoading: authLoading, points: displayPoints } = useAuth();
  const { addToCart, isInitializing: cartLoading } = useCart();
  const { theme, isDark } = useTheme();
  const { purchases, isLoading: historyLoading } = usePurchaseHistory();

  const displayUser = client;
  const iconBg = theme.brandSoft;

  // Search moved to dedicated search tab
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    productsApi.getAll().then((data) => {
      const mapped = (Array.isArray(data) ? data : []).map((p: any) => mapBackendProduct(p));
      setAllProducts(mapped);
    }).catch(() => { });
  }, []);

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

  // ── Smart mock recommendation strip ─────────────────────────────────────
  //
  // Algorithm:
  //   1. Fetch all products from DB.
  //   2. Build a category-affinity map from the user's real purchase history
  //      (how many units bought per category across all past orders).
  //   3. Score every product:
  //        +40  → top purchased category match
  //        +20  → second purchased category match
  //        +rating × 8  → quality signal (highly-rated floats up)
  //        -999 → items bought in the user's *last* order (avoid repeats)
  //        -999 → out-of-stock products (RUPTURE)
  //        +tiny jitter → rotates strip slightly each session
  //   4. Sort descending, take exactly 5.
  //   5. Pick a contextual subtitle that names the dominant category.
  //
  // For new users with no purchase history the engine falls back to the
  // top-rated in-stock products from the full catalogue.

  const [recProducts, setRecProducts] = useState<Product[]>([]);
  const [recReason, setRecReason] = useState<string>("Populaire cette semaine");
  const [recLoading, setRecLoading] = useState(true);

  useEffect(() => {
    // Wait until purchase history has finished loading before running,
    // so category-affinity scores are built from complete data.
    if (historyLoading) return;

    let cancelled = false;
    (async () => {
      try {
        const all = await productsApi.getAll();
        if (cancelled) return;

        const mapped = (Array.isArray(all) ? all : []).map((p: any) =>
          mapBackendProduct(p),
        );

        // ── Step 1: Build category affinity from real purchase history ─────
        const categoryScore: Record<string, number> = {};

        for (const purchase of purchases) {
          for (const item of purchase.items) {
            const cat = item.categorie ?? "EPICERIE";
            categoryScore[cat] = (categoryScore[cat] ?? 0) + item.qte;
          }
        }

        const sortedCategories = Object.entries(categoryScore)
          .sort((a, b) => b[1] - a[1])
          .map(([cat]) => cat);

        const topCat = sortedCategories[0] ?? null;
        const secondCat = sortedCategories[1] ?? null;

        // IDs bought in the most recent purchase — avoid showing those again
        const lastPurchaseIds = new Set(
          purchases[0]?.items.map((i) => i.idProduit) ?? [],
        );

        // ── Step 2: Score every product ────────────────────────────────────
        // Tiny deterministic jitter so the strip rotates each session
        const jitterSeed = Date.now() & 0xffff;
        let jitterState = jitterSeed;
        const nextJitter = () => {
          jitterState = (jitterState * 1664525 + 1013904223) & 0xffffffff;
          return (Math.abs(jitterState) % 100) / 1000; // 0.000–0.099
        };

        const scored = mapped.map((p) => {
          let score = 0;

          // Category affinity boost
          if (topCat && p.category === topCat) score += 40;
          else if (secondCat && p.category === secondCat) score += 20;

          // Rating quality signal
          score += (p.rating ?? 0) * 8;

          // Penalise items from the last order (promote variety)
          if (lastPurchaseIds.has(p.id)) score -= 999;

          // Penalise out-of-stock
          if (p.inStock === "RUPTURE") score -= 999;

          // Session jitter — strip feels fresh every time
          score += nextJitter();

          return { product: p, score };
        });

        scored.sort((a, b) => b.score - a.score);

        // Always exactly 5 products
        const picked = scored.slice(0, 5).map((s) => s.product);

        // ── Step 3: Dynamic contextual subtitle ───────────────────────────
        const categoryLabels: Record<string, string> = {
          FRUITS_LEGUMES: "Basé sur vos achats frais",
          LAITIER: "Vos produits laitiers favoris",
          EPICERIE: "Épicerie recommandée pour vous",
          BOISSON: "Boissons que vous aimez",
          BOULANGERIE: "Sélection boulangerie du moment",
          VIANDE: "Viandes et charcuterie",
          SURGELE: "Surgelés recommandés",
          SNACK: "Snacks populaires près de chez vous",
        };

        let reason: string;
        if (topCat && purchases.length > 0) {
          reason = categoryLabels[topCat] ?? "Sélection personnalisée";
        } else {
          reason = "Découvrez nos meilleures ventes";
        }

        if (!cancelled) {
          setRecProducts(picked);
          setRecReason(reason);
        }
      } catch {
        // Recommendations are non-critical — fail silently
      } finally {
        if (!cancelled) setRecLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // Re-run only when purchase history finishes loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyLoading]);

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
        console.log("Produit non trouvé", barcode);
      }
    } catch {
      console.log("Erreur", "Impossible de trouver ce produit");
    }
  };

  if (authLoading || cartLoading) return <HomeSkeletonScreen />;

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
                  style={{ backgroundColor: theme.card, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: theme.border, width: 200, gap: 0 }}
                >
                  {/* Offre banner image */}
                  <View style={{ height: 100, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
                    {offre.offreImg ? (
                      <Image source={{ uri: offre.offreImg }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                    ) : (
                      <Feather name="tag" size={36} color={theme.brand} />
                    )}
                    {offre.tauxReduction > 0 && (
                      <View style={{ position: "absolute", top: 8, left: 8, backgroundColor: theme.danger, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "900" }}>-{offre.tauxReduction}%</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ padding: 12, gap: 4 }}>
                    <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }} numberOfLines={1}>{offre.titreOffre}</Text>
                  </View>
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
                      console.log("Liste créée", newListName.trim());
                      setShowNewList(false);
                      setNewListName("");
                    } catch (err: any) {
                      Alert.alert("Erreur", err.message || "Impossible de créer la liste.");
                    }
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

        {/* ── Recommandé pour vous ── */}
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
              {/* Left: title + AI badge + subtitle */}
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Feather name="zap" size={13} color={theme.brand} />
                  <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}>
                    Recommandé pour vous
                  </Text>
                  {/* AI badge */}

                </View>
                {/* Dynamic contextual subtitle */}

              </View>

              <TouchableOpacity
                onPress={() => router.push("/(tabs)/recommandations" as any)}
              >
                <Text style={{ color: theme.brand, fontSize: 14, fontWeight: "700" }}>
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
                      console.log("Ajouté au panier", item.name);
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

          {/* client ID badge */}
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

        {/* ── Dernières courses ── */}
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
            Dernières courses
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
              Aucun achat récent.{"\n"}Scannez des produits pour commencer !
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