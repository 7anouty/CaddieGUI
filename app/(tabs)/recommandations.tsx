import {
  productsApi,
  Product,
  StockStatus,
  mapBackendProduct,
} from "@/src/api/products";
import { recommandationsApi } from "@/src/api/recommandations";
import Header from "@/src/components/Header";
import { SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { checkProductAllergens } from "@/src/utils/allergens";

const { width } = Dimensions.get("window");

// ── Mock recommendation buckets ───────────────────────────────────────────────
// These are stable category-based "personas" used to slice the product catalog
// into named recommendation sets. Products are fetched live from the backend;
// the grouping is simulated on the client.

const MOCK_BUCKETS: {
  id: string;
  titre: string;
  icon: string;
  categories: string[];
}[] = [
  {
    id: "coup_de_coeur",
    titre: "Coups de cœur",
    icon: "heart",
    categories: ["EPICERIE", "BOISSON", "PRODUIT_LAITIER"],
  },
  {
    id: "fraicheur",
    titre: "Fraîcheur du jour",
    icon: "sun",
    categories: ["VIANDE", "POISSON", "LEGUME", "FRUIT"],
  },
  {
    id: "bien_etre",
    titre: "Bien-être",
    icon: "activity",
    categories: ["BIO", "SANTE", "DIETETIQUE"],
  },
  {
    id: "bons_plans",
    titre: "Bons plans",
    icon: "tag",
    categories: [], // fallback: everything with a discount
  },
];

/** Seeded shuffle — same order per session, different across users */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    const j = Math.abs(s) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Product card ──────────────────────────────────────────────────────────────

function RecProductCard({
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
  const { client } = useAuth();
  const { t } = useTranslation();
  const userAllergies = client?.allergies || [];
  const allergenResult = checkProductAllergens(product, userAllergies);
  const hasAllergenWarning = allergenResult.status === "warning";

  const outOfStock = product.inStock === StockStatus.RUPTURE;
  const lowStock = product.inStock === StockStatus.STOCK_FAIBLE;

  return (
    <TextureOverlay
      style={{
        backgroundColor: theme.card,
        borderRadius: 28,
        padding: 12,
        marginBottom: 16,
        shadowColor: theme.brand,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        opacity: outOfStock ? 0.55 : 1,
      }}
    >
      {/* Product image */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        style={{
          width: 90,
          height: 90,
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
              typeof product.icon === "string"
                ? (product.icon as any)
                : "package"
            }
            size={36}
            color={theme.brand}
          />
        )}
      </TouchableOpacity>

      <View style={{ flex: 1 }}>
        <Text
          style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}
          numberOfLines={1}
        >
          {product.name}
        </Text>

        {/* Category + stock badge */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginTop: 3,
          }}
        >
          <Text style={{ color: theme.muted, fontSize: 13 }}>
            {product.category || "Épicerie"}
          </Text>
          {(outOfStock || lowStock) && (
            <View
              style={{
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 8,
                backgroundColor: outOfStock ? theme.danger + "22" : "#F59E0B22",
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "800",
                  color: outOfStock ? theme.danger : "#D97706",
                }}
              >
                {outOfStock ? "Rupture" : "Stock faible"}
              </Text>
            </View>
          )}
        </View>

        {/* Placement Info */}
        {product.location && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              marginTop: 4,
            }}
          >
            <Feather name="map-pin" size={12} color={theme.muted} />
            <Text
              style={{
                fontSize: 11,
                color: theme.muted,
                fontWeight: "700",
              }}
            >
              {t("product.placement")}: {product.location}
            </Text>
          </View>
        )}

        {/* Allergen Alert */}
        {hasAllergenWarning && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: theme.dangerSoft,
              borderRadius: 6,
              paddingHorizontal: 6,
              paddingVertical: 3,
              gap: 4,
              marginTop: 6,
              alignSelf: "flex-start",
              maxWidth: "100%",
            }}
          >
            <Feather name="alert-triangle" size={11} color={theme.danger} />
            <Text
              style={{
                fontSize: 10,
                color: theme.danger,
                fontWeight: "800",
              }}
              numberOfLines={1}
            >
              {t("scanner.alert")}:{" "}
              {allergenResult.matchingIngredients
                .map((key) =>
                  t(`ingredients.${key.toUpperCase()}`, { defaultValue: key }),
                )
                .join(", ")}
            </Text>
          </View>
        )}

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 10,
          }}
        >
          <Text style={{ color: theme.brand, fontSize: 18, fontWeight: "900" }}>
            {product.price} DA
          </Text>
          <TouchableOpacity
            onPress={onAddToCart}
            disabled={outOfStock}
            style={{
              backgroundColor: outOfStock ? theme.muted : theme.brand,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Feather name="shopping-cart" size={14} color="#FFF" />
            <Text style={{ color: "#FFF", fontSize: 12, fontWeight: "800" }}>
              {outOfStock ? "Indispo" : "Ajouter"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TextureOverlay>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

// ── Shape of a backend recommendation record ─────────────────────────────────
interface BackendRec {
  idRec: string;
  titre?: string;
  estConsulte?: boolean;
}

export default function RecommendationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { addToCart, panierId } = useCart();
  const { theme } = useTheme();

  // ── Backend recommendations ───────────────────────────────────────────────
  // We fetch the authenticated client's personalised recommendations from
  // GET /recommandations/me, then load the products for each one.
  // If the backend returns nothing we fall back to the mock-bucket logic so
  // the screen is never empty for new users.

  const [backendRecs, setBackendRecs] = useState<BackendRec[]>([]);
  const [recProducts, setRecProducts] = useState<Record<string, Product[]>>({});
  const [selectedBucketId, setSelectedBucketId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  // Stable seed for the client-side fallback shuffle
  const [seed] = useState(() => Date.now() & 0xffff);
  const [allProducts, setAllProducts] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        // ── Try real backend recs ──────────────────────────────────────────
        if(!panierId)
        return null;
        const trigger: any =
          await recommandationsApi.triggerOnLogin(panierId);

        const detailIds =
          trigger?.detailProductIds || trigger?.data?.detailProductIds || [];

        if (!cancelled && detailIds.length > 0) {
          setUsingFallback(false);

          const allProductsRaw = await productsApi.getAll();

          const allProductsMapped = (
            Array.isArray(allProductsRaw) ? allProductsRaw : []
          ).map((p: any) => mapBackendProduct(p));

          const recommendedProducts = detailIds
            .map((id: string) =>
              allProductsMapped.find((p: Product) => p.id === id),
            )
            .filter(Boolean);

          setRecProducts({
            live: recommendedProducts as Product[],
          });

          setSelectedBucketId("live");

          setBackendRecs([
            {
              idRec: "live",
              titre: "Pour vous",
            },
          ]);

          const map: Record<string, Product[]> = {};
          recommendedProducts.forEach((r: any) => {
            if (r.status === "fulfilled") map[r.value.id] = r.value.products;
          });
          if (!cancelled) setRecProducts(map);
        } else {
          // ── Fallback: mock buckets from full catalog ───────────────────
          if (!cancelled) setUsingFallback(true);
          const raw = await productsApi.getAll();
          if (!cancelled) {
            const mapped = (Array.isArray(raw) ? raw : []).map((p: any) =>
              mapBackendProduct(p),
            );
            setAllProducts(mapped);
            setSelectedBucketId(MOCK_BUCKETS[0].id);
          }
        }
      } catch {
        if (!cancelled) {
          setUsingFallback(true);
          setSelectedBucketId(MOCK_BUCKETS[0].id);
          // Best-effort catalog load for fallback
          productsApi
            .getAll()
            .then((raw) => {
              if (!cancelled) {
                setAllProducts(
                  (Array.isArray(raw) ? raw : []).map((p: any) =>
                    mapBackendProduct(p),
                  ),
                );
              }
            })
            .catch(() => {});
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fallback bucket products (same mock logic as before)
  const fallbackBucketProducts = useMemo<Record<string, Product[]>>(() => {
    if (!usingFallback) return {};
    const shuffled = seededShuffle(allProducts, seed);
    const result: Record<string, Product[]> = {};
    for (const bucket of MOCK_BUCKETS) {
      if (bucket.categories.length === 0) {
        const discounted = shuffled.filter((p) => (p.discount ?? 0) > 0);
        result[bucket.id] =
          discounted.length >= 4
            ? discounted.slice(0, 12)
            : shuffled.slice(0, 12);
        continue;
      }
      const catSet = new Set(bucket.categories);
      const matching = shuffled.filter((p) => catSet.has(p.category));
      result[bucket.id] =
        matching.length >= 4
          ? matching.slice(0, 12)
          : [
              ...matching,
              ...shuffled.filter((p) => !catSet.has(p.category)),
            ].slice(0, 12);
    }
    return result;
  }, [usingFallback, allProducts, seed]);

  // Active bucket tabs and products
  const tabs = usingFallback
    ? MOCK_BUCKETS.map((b) => ({ id: b.id, titre: b.titre, icon: b.icon }))
    : backendRecs.map((r) => ({
        id: r.idRec,
        titre: r.titre ?? "Recommandé",
        icon: "zap" as const,
      }));

  const products = usingFallback
    ? (fallbackBucketProducts[selectedBucketId] ?? [])
    : (recProducts[selectedBucketId] ?? []);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top"]}
    >
      <StatusBar />
      <Header title={t("home.recommended").toUpperCase()} showBack={true} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Banner */}

        {/* Bucket tabs */}
        <View style={{ marginTop: 24 }}>
          <FlatList
            data={tabs}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const active = selectedBucketId === item.id;
              return (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedBucketId(item.id);
                    // Mark backend rec consulted when user switches to it
                    if (!usingFallback) {
                      recommandationsApi.markConsulted(item.id).catch(() => {});
                    }
                  }}
                  style={{
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    borderRadius: 16,
                    backgroundColor: active ? theme.brand : theme.card,
                    borderWidth: 1,
                    borderColor: active ? theme.brand : theme.border,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Feather
                    name={item.icon as any}
                    size={14}
                    color={active ? "#FFF" : theme.muted}
                  />
                  <Text
                    style={{
                      color: active ? "#FFF" : theme.ink,
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    {item.titre}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* Products */}
        <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
          {loading ? (
            <View style={{ gap: 16 }}>
              {[1, 2, 3, 4].map((i) => (
                <SkeletonRow key={i} />
              ))}
            </View>
          ) : products.length === 0 ? (
            <View style={{ alignItems: "center", marginTop: 60, gap: 16 }}>
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="search" size={32} color={theme.brand} />
              </View>
              <Text
                style={{ color: theme.muted, fontSize: 16, fontWeight: "700" }}
              >
                Aucun produit disponible
              </Text>
            </View>
          ) : (
            products.map((p) => (
              <RecProductCard
                key={p.id}
                product={p}
                theme={theme}
                onPress={() => router.push(`/(cart)/product/${p.id}` as any)}
                onAddToCart={() => {
                  addToCart(p);
                }}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
