import { productsApi } from "@/src/api/products";
import Header from "@/src/components/Header";
import { SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
import { Product, StockStatus, mapBackendProduct } from "../../src/data/products";

const { width } = Dimensions.get("window");

// ── Mock recommendation buckets ───────────────────────────────────────────────
// These are stable category-based "personas" used to slice the product catalog
// into named recommendation sets. Products are fetched live from the backend;
// the grouping is simulated on the client.

const MOCK_BUCKETS: { id: string; titre: string; icon: string; categories: string[] }[] = [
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
            name={typeof product.icon === "string" ? (product.icon as any) : "package"}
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 }}>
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

export default function RecommendationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { addToCart } = useCart();
  const { theme } = useTheme();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBucketId, setSelectedBucketId] = useState(MOCK_BUCKETS[0].id);

  // Stable seed per session (changes on each app open, stays fixed while browsing)
  const [seed] = useState(() => Date.now() & 0xffff);

  useEffect(() => {
    productsApi
      .getAll()
      .then((raw) => {
        const mapped = (Array.isArray(raw) ? raw : []).map((p: any) =>
          mapBackendProduct(p)
        );
        setAllProducts(mapped);
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  // Build bucket → product map. Memoised so shuffle is stable across re-renders.
  const bucketProducts = useMemo<Record<string, Product[]>>(() => {
    const shuffled = seededShuffle(allProducts, seed);
    const result: Record<string, Product[]> = {};

    for (const bucket of MOCK_BUCKETS) {
      if (bucket.categories.length === 0) {
        // "Bons plans": products with a discount, or last-resort random slice
        const discounted = shuffled.filter((p) => (p.discount ?? 0) > 0);
        result[bucket.id] = discounted.length >= 4
          ? discounted.slice(0, 12)
          : shuffled.slice(0, 12);
        continue;
      }

      const catSet = new Set(bucket.categories);
      const matching = shuffled.filter((p) => catSet.has(p.category));
      // If the category has fewer than 4 products, pad with random others
      result[bucket.id] = matching.length >= 4
        ? matching.slice(0, 12)
        : [...matching, ...shuffled.filter((p) => !catSet.has(p.category))].slice(0, 12);
    }

    return result;
  }, [allProducts, seed]);

  const products = bucketProducts[selectedBucketId] ?? [];
  const selectedBucket = MOCK_BUCKETS.find((b) => b.id === selectedBucketId)!;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar />
      <Header title={t("home.recommended").toUpperCase()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Banner */}
        <LinearGradient
          colors={[theme.brand, theme.brandDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            marginHorizontal: 16,
            marginTop: 16,
            borderRadius: 32,
            padding: 24,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            overflow: "hidden",
          }}
        >
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ color: "#FFF", fontSize: 22, fontWeight: "900" }}>
              Rien que pour vous
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 13, lineHeight: 18 }}>
              Une sélection de produits choisie pour vous aujourd'hui.
            </Text>
          </View>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: "rgba(255,255,255,0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name={selectedBucket.icon as any} size={32} color="#FFF" />
          </View>
        </LinearGradient>

        {/* Bucket tabs */}
        <View style={{ marginTop: 24 }}>
          <FlatList
            data={MOCK_BUCKETS}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const active = selectedBucketId === item.id;
              return (
                <TouchableOpacity
                  onPress={() => setSelectedBucketId(item.id)}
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
              <Text style={{ color: theme.muted, fontSize: 16, fontWeight: "700" }}>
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
                  showToast("Ajouté au panier", p.name);
                }}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}